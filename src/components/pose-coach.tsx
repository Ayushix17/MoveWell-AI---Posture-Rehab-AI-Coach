"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  FilesetResolver,
  type NormalizedLandmark,
  PoseLandmarker,
  type PoseLandmarkerResult,
} from "@mediapipe/tasks-vision";
import { analyzePose, exerciseCatalog, type ExerciseId, type CoachSignal } from "@/lib/posture";
import {
  buildReportCsv,
  buildTrendAnalytics,
  DEMO_SYNC_TOKEN,
  formatSeconds,
  loadStoredReports,
  saveStoredReport,
  type ReportBundle,
  type SessionReport,
} from "@/lib/report";

const MODEL_PATH =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
const WASM_PATH = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.34/wasm";

type SessionStats = {
  reps: number;
  frames: number;
  activeSeconds: number;
  score: number;
  lastUpdated: string;
};

const defaultSignal: CoachSignal = {
  headline: "Camera is ready",
  tone: "info",
  detail: "Start the webcam to begin real-time form coaching.",
  score: 0,
  metrics: [
    { label: "Torso lean", value: "0 deg" },
    { label: "Shoulder tilt", value: "0%" },
    { label: "Neck drift", value: "0%" },
  ],
  cues: ["Open the camera and choose a rehab mode."],
};

const poseConnections = PoseLandmarker.POSE_CONNECTIONS;

function scoreToRing(score: number) {
  const pct = Math.max(0, Math.min(100, score));
  return `conic-gradient(var(--accent) ${pct}%, rgba(255,255,255,0.08) ${pct}% 100%)`;
}

function drawPose(
  result: PoseLandmarkerResult,
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) {
  ctx.clearRect(0, 0, width, height);

  const landmarks = result.landmarks[0];
  if (!landmarks) return;

  ctx.save();
  ctx.lineWidth = Math.max(2, Math.min(width, height) * 0.007);
  ctx.strokeStyle = "rgba(115, 241, 198, 0.92)";
  ctx.fillStyle = "rgba(255,255,255,0.96)";

  const xy = (landmark: NormalizedLandmark) => ({
    x: landmark.x * width,
    y: landmark.y * height,
  });

  ctx.beginPath();
  for (const connection of poseConnections) {
    const start = landmarks[connection.start];
    const end = landmarks[connection.end];
    if (!start || !end || (start.visibility ?? 1) < 0.4 || (end.visibility ?? 1) < 0.4) continue;
    const a = xy(start);
    const b = xy(end);
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();

  for (const landmark of landmarks) {
    if ((landmark.visibility ?? 1) < 0.4) continue;
    const { x, y } = xy(landmark);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(3, Math.min(width, height) * 0.012), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function exerciseLabel(exerciseId: ExerciseId) {
  return exerciseCatalog.find((item) => item.id === exerciseId)?.label ?? "Unknown mode";
}

function downloadFile(filename: string, contents: string, mimeType: string) {
  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function PoseCoach() {
  const [selectedExercise, setSelectedExercise] = useState<ExerciseId>("desk-posture");
  const [status, setStatus] = useState<"idle" | "loading" | "running" | "error">("idle");
  const [signal, setSignal] = useState<CoachSignal>(defaultSignal);
  const [stats, setStats] = useState<SessionStats>({
    reps: 0,
    frames: 0,
    activeSeconds: 0,
    score: 0,
    lastUpdated: "Waiting for camera",
  });
  const [history, setHistory] = useState<SessionReport[]>([]);
  const [activeReport, setActiveReport] = useState<SessionReport | null>(null);
  const [isReportOpen, setIsReportOpen] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const lastFrameRef = useRef(-1);
  const repStateRef = useRef({ inBottom: false, lastCountedAt: 0 });

  const historySummary = useMemo(() => {
    return {
      bestScore: history.length ? Math.max(...history.map((item) => item.score)) : stats.score,
      totalDuration:
        history.reduce((sum, item) => sum + item.durationSeconds, 0) +
        (status === "running" ? stats.activeSeconds : 0),
    };
  }, [history, status, stats.activeSeconds, stats.score]);

  const trendAnalytics = useMemo(() => buildTrendAnalytics(history), [history]);

  const currentReportUrl = activeReport && typeof window !== "undefined"
    ? `${window.location.origin}/report/${activeReport.id}`
    : null;

  const modalBars = activeReport
    ? [
        { label: "Score", value: activeReport.score, width: `${activeReport.score}%` },
        { label: "Reps", value: activeReport.reps, width: `${Math.min(100, activeReport.reps * 8)}%` },
        { label: "Duration", value: activeReport.durationSeconds, width: `${Math.min(100, activeReport.durationSeconds)}%` },
      ]
    : [];

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        setStatus("loading");
        const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
        const landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: MODEL_PATH,
          },
          runningMode: "VIDEO",
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        if (cancelled) {
          landmarker.close();
          return;
        }

        landmarkerRef.current = landmarker;
        setStatus("idle");
        setSignal((current) => ({
          ...current,
          headline: "Pose engine loaded",
          detail: "Grant camera access to begin live posture and rehab feedback.",
        }));
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          setStatus("error");
          setSignal({
            ...defaultSignal,
            headline: "Pose engine unavailable",
            tone: "warn",
            detail: "The browser could not load the MediaPipe model. Check network access and refresh.",
            cues: ["Try again after the page reconnects to the model host."],
          });
        }
      }
    }

    void init();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      landmarkerRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (status !== "running") return;

    const timer = window.setInterval(() => {
      if (startedAtRef.current === null) return;
      const seconds = Math.max(0, (Date.now() - startedAtRef.current) / 1000);
      setStats((current) => ({
        ...current,
        activeSeconds: Math.floor(seconds),
      }));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setHistory(loadStoredReports());
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!history.length) return;
    try {
      window.localStorage.setItem("posture-report:history", JSON.stringify(history));
    } catch {
      // Best effort persistence.
    }
  }, [history]);

  async function startCamera() {
    try {
      const video = videoRef.current;
      if (!video || !landmarkerRef.current) return;

      setStatus("loading");
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });

      setStats({
        reps: 0,
        frames: 0,
        activeSeconds: 0,
        score: 0,
        lastUpdated: "Live session started",
      });
      setSignal(defaultSignal);
      setActiveReport(null);
      setIsReportOpen(false);

      streamRef.current = stream;
      video.srcObject = stream;
      await video.play();
      startedAtRef.current = Date.now();
      setStatus("running");

      const loop = () => {
        const currentVideo = videoRef.current;
        const currentCanvas = canvasRef.current;
        const landmarker = landmarkerRef.current;

        if (!currentVideo || !currentCanvas || !landmarker) return;

        const width = currentCanvas.clientWidth;
        const height = currentCanvas.clientHeight;
        if (!width || !height) {
          rafRef.current = window.requestAnimationFrame(loop);
          return;
        }

        if (currentCanvas.width !== width) currentCanvas.width = width;
        if (currentCanvas.height !== height) currentCanvas.height = height;

        const frameTime = Math.floor(performance.now());
        const context = currentCanvas.getContext("2d");
        context?.clearRect(0, 0, width, height);

        if (
          currentVideo.currentTime !== lastFrameRef.current &&
          currentVideo.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA
        ) {
          lastFrameRef.current = currentVideo.currentTime;
          const result = landmarker.detectForVideo(currentVideo, frameTime);
          const landmarks = result.landmarks[0];

          if (landmarks) {
            const feedback = analyzePose(landmarks, selectedExercise);
            if (selectedExercise === "squat-rehab") {
              const nowMs = Date.now();
              if (feedback.repDetected) {
                repStateRef.current.inBottom = true;
              }
              if (
                repStateRef.current.inBottom &&
                feedback.score > 78 &&
                nowMs - repStateRef.current.lastCountedAt > 900
              ) {
                repStateRef.current.inBottom = false;
                repStateRef.current.lastCountedAt = nowMs;
                setStats((current) => ({ ...current, reps: current.reps + 1 }));
              }
            }

            setSignal(feedback);
            setStats((current) => ({
              ...current,
              frames: current.frames + 1,
              score: feedback.score,
              lastUpdated: feedback.headline,
            }));
            if (context) {
              drawPose(result, context, width, height);
            }
          }
        }

        rafRef.current = window.requestAnimationFrame(loop);
      };

      rafRef.current = window.requestAnimationFrame(loop);
    } catch (error) {
      console.error(error);
      setStatus("error");
      setSignal({
        ...defaultSignal,
        headline: "Camera permission blocked",
        tone: "warn",
        detail: "Allow webcam access in the browser to activate live posture guidance.",
        cues: ["Grant camera access and restart the session."],
      });
    }
  }

  function stopCamera() {
    const startedAt = startedAtRef.current;
    const finishedAt = Date.now();
    const durationSeconds = startedAt ? Math.max(0, Math.floor((finishedAt - startedAt) / 1000)) : 0;

    if (startedAt && (stats.frames > 0 || durationSeconds > 0)) {
      const report: SessionReport = {
        id: `${startedAt}-${finishedAt}`,
        exercise: exerciseLabel(selectedExercise),
        score: stats.score,
        reps: stats.reps,
        frames: stats.frames,
        durationSeconds,
        startedAt: new Date(startedAt).toISOString(),
        finishedAt: new Date(finishedAt).toISOString(),
        highlights: signal.cues.slice(0, 3),
      };

      setHistory((current) => [report, ...current.filter((item) => item.id !== report.id)].slice(0, 12));
      setActiveReport(report);
      setIsReportOpen(true);
      saveStoredReport(report);
      void fetch("/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-demo-auth": DEMO_SYNC_TOKEN,
        },
        body: JSON.stringify(report),
      }).catch(() => undefined);
    }

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    startedAtRef.current = null;
    lastFrameRef.current = -1;
    setStatus("idle");
  }

  function selectExercise(nextExercise: ExerciseId) {
    const chosen = exerciseCatalog.find((item) => item.id === nextExercise);
    repStateRef.current = { inBottom: false, lastCountedAt: 0 };
    setSelectedExercise(nextExercise);
    setStats((current) => ({
      ...current,
      lastUpdated: chosen?.label ?? "Updated",
    }));
    setSignal((current) => ({
      ...current,
      headline: "Mode switched",
      detail: `Ready for ${chosen?.label.toLowerCase() ?? "training"}.`,
      cues: chosen ? [chosen.description] : current.cues,
    }));
  }

  function exportJson() {
    const payload: ReportBundle = {
      generatedAt: new Date().toISOString(),
      currentSession: {
        exercise: exerciseLabel(selectedExercise),
        score: stats.score,
        reps: stats.reps,
        frames: stats.frames,
        activeSeconds: stats.activeSeconds,
        status,
      },
      history,
    };

    downloadFile(
      `posture-rehab-report-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(payload, null, 2),
      "application/json",
    );
  }

  function exportCsv() {
    const payload: ReportBundle = {
      generatedAt: new Date().toISOString(),
      currentSession: {
        exercise: exerciseLabel(selectedExercise),
        score: stats.score,
        reps: stats.reps,
        frames: stats.frames,
        activeSeconds: stats.activeSeconds,
        status,
      },
      history,
    };

    downloadFile(
      `posture-rehab-report-${new Date().toISOString().slice(0, 10)}.csv`,
      buildReportCsv(payload),
      "text/csv",
    );
  }

  async function copyShareLink() {
    if (!activeReport) return;
    const url = `${window.location.origin}/report/${activeReport.id}`;
    try {
      await window.navigator.clipboard.writeText(url);
      setSignal((current) => ({
        ...current,
        headline: "Share link copied",
        detail: "Send the report URL to review the session in a separate tab.",
      }));
    } catch {
      window.prompt("Copy this report link", url);
    }
  }

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-white/6 p-4 shadow-2xl shadow-black/30 backdrop-blur-xl md:p-6">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(115,241,198,0.18),transparent_42%),radial-gradient(circle_at_top_right,rgba(92,124,250,0.18),transparent_30%),linear-gradient(180deg,rgba(255,255,255,0.04),rgba(255,255,255,0.02))]" />

      <div className="relative grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full border border-white/10 bg-white/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-emerald-200">
              Live computer vision
            </span>
            <span className="rounded-full border border-white/10 bg-white/8 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.25em] text-sky-200">
              MediaPipe Pose
            </span>
          </div>

          <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/70 p-3 shadow-[0_24px_70px_rgba(2,8,23,0.55)]">
            <div className="relative aspect-[4/3] overflow-hidden rounded-[1.35rem] bg-[linear-gradient(160deg,rgba(15,23,42,0.98),rgba(7,10,20,0.92))]">
              <video
                ref={videoRef}
                className="absolute inset-0 h-full w-full object-cover opacity-85 [transform:scaleX(-1)]"
                autoPlay
                muted
                playsInline
              />
              <canvas
                ref={canvasRef}
                className="absolute inset-0 h-full w-full [transform:scaleX(-1)]"
              />
              <div className="absolute inset-x-4 top-4 flex items-center justify-between rounded-2xl border border-white/10 bg-slate-950/55 px-4 py-3 text-xs text-slate-200">
                <span className="font-semibold uppercase tracking-[0.24em] text-emerald-200">
                  {status === "running"
                    ? "Tracking live"
                    : status === "loading"
                      ? "Preparing camera"
                      : "Session idle"}
                </span>
                <span>{formatSeconds(stats.activeSeconds)}</span>
              </div>
              <div className="absolute inset-x-4 bottom-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={startCamera}
                  className="rounded-full bg-emerald-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-200"
                >
                  Start webcam
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="rounded-full border border-white/12 bg-white/8 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/12"
                >
                  Stop session
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {signal.metrics.map((metric) => (
              <div key={metric.label} className="rounded-2xl border border-white/10 bg-white/7 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{metric.label}</p>
                <p className="mt-2 text-2xl font-semibold text-white">{metric.value}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-[1.75rem] border border-white/10 bg-slate-950/65 p-5 shadow-[0_24px_70px_rgba(2,8,23,0.55)]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Coach status</p>
                <h3 className="mt-2 text-2xl font-semibold text-white">{signal.headline}</h3>
              </div>
              <div
                className="flex h-20 w-20 items-center justify-center rounded-full border border-white/10"
                style={{ background: scoreToRing(signal.score) }}
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-950 text-lg font-semibold text-white">
                  {signal.score}
                </div>
              </div>
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-300">{signal.detail}</p>

            <div className="mt-5 grid gap-3">
              {signal.cues.map((cue) => (
                <div
                  key={cue}
                  className="flex items-start gap-3 rounded-2xl border border-white/8 bg-white/5 px-4 py-3 text-sm text-slate-200"
                >
                  <span className="mt-1 h-2.5 w-2.5 rounded-full bg-emerald-300" />
                  <span>{cue}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/7 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Frames processed</p>
              <p className="mt-2 text-3xl font-semibold text-white">{stats.frames}</p>
              <p className="mt-1 text-sm text-slate-400">Real-time loop backed by PoseLandmarker.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/7 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Reps tracked</p>
              <p className="mt-2 text-3xl font-semibold text-white">{stats.reps}</p>
              <p className="mt-1 text-sm text-slate-400">Best effort counting for squat-style drills.</p>
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-white/10 bg-white/6 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Progress reports</p>
                <h4 className="mt-2 text-lg font-semibold text-white">Session history and export</h4>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={exportJson}
                  className="rounded-full border border-emerald-300/30 bg-emerald-300/10 px-4 py-2 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-300/15"
                  disabled={!history.length && stats.frames === 0}
                >
                  Export JSON
                </button>
                <button
                  type="button"
                  onClick={exportCsv}
                  className="rounded-full border border-sky-300/30 bg-sky-300/10 px-4 py-2 text-sm font-semibold text-sky-100 transition hover:bg-sky-300/15"
                  disabled={!history.length && stats.frames === 0}
                >
                  Export CSV
                </button>
              </div>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Saved sessions</p>
                <p className="mt-2 text-2xl font-semibold text-white">{history.length}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Best score</p>
                <p className="mt-2 text-2xl font-semibold text-white">{historySummary.bestScore}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Tracked time</p>
                <p className="mt-2 text-2xl font-semibold text-white">{formatSeconds(historySummary.totalDuration)}</p>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              {history.slice(0, 3).map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-white/10 bg-slate-950/40 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-white">{entry.exercise}</p>
                    <p className="text-sm text-slate-300">{entry.score} score</p>
                  </div>
                  <p className="mt-1 text-sm text-slate-400">
                    {entry.durationSeconds}s session, {entry.reps} reps, {entry.frames} frames
                  </p>
                  <p className="mt-2 text-sm text-emerald-200">{entry.highlights.join(" • ")}</p>
                </div>
              ))}
              {!history.length && (
                <div className="rounded-2xl border border-dashed border-white/10 bg-slate-950/30 px-4 py-5 text-sm text-slate-400">
                  Finish a webcam session to capture a report here, then export it as JSON or CSV.
                </div>
              )}
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-white/10 bg-white/6 p-5">
            <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Trend analytics</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Average score</p>
                <p className="mt-2 text-2xl font-semibold text-white">{trendAnalytics.averageScore}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Score delta</p>
                <p className="mt-2 text-2xl font-semibold text-white">
                  {trendAnalytics.scoreDelta >= 0 ? "+" : ""}
                  {trendAnalytics.scoreDelta}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/50 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Sessions</p>
                <p className="mt-2 text-2xl font-semibold text-white">{trendAnalytics.totalSessions}</p>
              </div>
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-white/10 bg-white/6 p-5">
            <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Quick onboarding</p>
            <div className="mt-4 grid gap-3">
              {[
                { step: "1", title: "Open the webcam", text: "Grant access and center your torso in the frame." },
                { step: "2", title: "Choose a mode", text: "Pick desk posture, neck reset, or a rehab drill." },
                { step: "3", title: "Review the report", text: "Stop the session to open the results modal and export data." },
              ].map((item) => (
                <div key={item.step} className="flex gap-4 rounded-2xl border border-white/10 bg-slate-950/40 px-4 py-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-300/15 text-sm font-semibold text-emerald-200">
                    {item.step}
                  </div>
                  <div>
                    <p className="font-semibold text-white">{item.title}</p>
                    <p className="mt-1 text-sm text-slate-400">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[1.75rem] border border-white/10 bg-white/6 p-5">
            <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Training modes</p>
            <div className="mt-4 grid gap-3">
              {exerciseCatalog.map((exercise) => {
                const active = exercise.id === selectedExercise;
                return (
                  <button
                    key={exercise.id}
                    type="button"
                    onClick={() => selectExercise(exercise.id)}
                    className={`rounded-2xl border px-4 py-4 text-left transition ${
                      active
                        ? "border-emerald-300/40 bg-emerald-300/10"
                        : "border-white/8 bg-slate-950/40 hover:border-white/20 hover:bg-slate-950/60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] uppercase tracking-[0.22em] text-slate-400">{exercise.accent}</p>
                        <h4 className="mt-1 text-base font-semibold text-white">{exercise.label}</h4>
                      </div>
                      <span className={`h-2.5 w-2.5 rounded-full ${active ? "bg-emerald-300" : "bg-white/20"}`} />
                    </div>
                    <p className="mt-2 text-sm leading-6 text-slate-300">{exercise.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {isReportOpen && activeReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 px-4 py-8 backdrop-blur-md">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-[2rem] border border-white/10 bg-[#08111b] p-5 shadow-[0_30px_100px_rgba(0,0,0,0.65)]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Results</p>
                <h3 className="mt-2 text-3xl font-semibold text-white">{activeReport.exercise}</h3>
                <p className="mt-2 text-sm text-slate-300">
                  Session {activeReport.id} ended with a score of {activeReport.score}. Here’s the recruiter-ready summary.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={copyShareLink}
                  className="rounded-full border border-white/12 bg-white/8 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/12"
                >
                  Copy share link
                </button>
                <button
                  type="button"
                  onClick={() => setIsReportOpen(false)}
                  className="rounded-full border border-white/12 bg-white/8 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/12"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="mt-6 grid gap-3 md:grid-cols-4">
              {[
                ["Score", `${activeReport.score}`],
                ["Reps", `${activeReport.reps}`],
                ["Frames", `${activeReport.frames}`],
                ["Duration", formatSeconds(activeReport.durationSeconds)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-slate-950/55 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{label}</p>
                  <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_0.9fr]">
              <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Session chart</p>
                <div className="mt-5 space-y-4">
                  {modalBars.map((item) => (
                    <div key={item.label}>
                      <div className="flex items-center justify-between text-sm text-slate-300">
                        <span>{item.label}</span>
                        <span>{item.value}</span>
                      </div>
                      <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-[linear-gradient(90deg,var(--accent),var(--accent-2))]"
                          style={{ width: item.width }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Coach highlights</p>
                <div className="mt-4 space-y-3">
                  {activeReport.highlights.map((highlight) => (
                    <div
                      key={highlight}
                      className="rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-3 text-sm text-slate-200"
                    >
                      {highlight}
                    </div>
                  ))}
                </div>
                {currentReportUrl && (
                  <div className="mt-5 rounded-2xl border border-emerald-300/15 bg-emerald-300/8 px-4 py-3 text-sm text-emerald-100">
                    Shareable URL ready: {currentReportUrl}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
