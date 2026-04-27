export type SessionReport = {
  id: string;
  exercise: string;
  score: number;
  reps: number;
  frames: number;
  durationSeconds: number;
  startedAt: string;
  finishedAt: string;
  highlights: string[];
};

export type ReportBundle = {
  generatedAt: string;
  currentSession: {
    exercise: string;
    score: number;
    reps: number;
    frames: number;
    activeSeconds: number;
    status: "idle" | "loading" | "running" | "error";
  };
  history: SessionReport[];
};

const HISTORY_KEY = "posture-report:history";
const LAST_REPORT_KEY = "posture-report:last";
export const DEMO_SYNC_TOKEN = "coach-demo";

export function formatSeconds(seconds: number) {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60)
    .toString()
    .padStart(2, "0");
  const remainder = (safeSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainder}`;
}

export function safeParseReports(raw: string | null) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(Boolean) as SessionReport[];
  } catch {
    return [];
  }
}

export function loadStoredReports() {
  if (typeof window === "undefined") return [];
  return safeParseReports(window.localStorage.getItem(HISTORY_KEY));
}

export function saveStoredReports(history: SessionReport[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
}

export function saveStoredReport(report: SessionReport) {
  if (typeof window === "undefined") return;
  const history = loadStoredReports();
  const nextHistory = [report, ...history.filter((item) => item.id !== report.id)].slice(0, 12);
  saveStoredReports(nextHistory);
  window.localStorage.setItem(`posture-report:${report.id}`, JSON.stringify(report));
  window.localStorage.setItem(LAST_REPORT_KEY, report.id);
}

export function getLastStoredReportId() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(LAST_REPORT_KEY);
}

export function getStoredReportById(reportId: string) {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(`posture-report:${reportId}`);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionReport;
  } catch {
    return null;
  }
}

export function buildReportCsv(report: ReportBundle) {
  const rows = [
    ["scope", "exercise", "score", "reps", "frames", "activeSeconds", "status", "generatedAt"],
    [
      "current",
      report.currentSession.exercise,
      String(report.currentSession.score),
      String(report.currentSession.reps),
      String(report.currentSession.frames),
      String(report.currentSession.activeSeconds),
      report.currentSession.status,
      report.generatedAt,
    ],
    ...report.history.map((item) => [
      "history",
      item.exercise,
      String(item.score),
      String(item.reps),
      String(item.frames),
      String(item.durationSeconds),
      "completed",
      item.finishedAt,
    ]),
  ];

  return rows
    .map((row) =>
      row
        .map((value) => {
          const text = String(value).replaceAll('"', '""');
          return `"${text}"`;
        })
        .join(","),
    )
    .join("\n");
}

export function buildTrendAnalytics(history: SessionReport[]) {
  if (!history.length) {
    return {
      averageScore: 0,
      bestScore: 0,
      latestScore: 0,
      scoreDelta: 0,
      averageDuration: 0,
      totalSessions: 0,
    };
  }

  const scores = history.map((item) => item.score);
  const durations = history.map((item) => item.durationSeconds);
  const bestScore = Math.max(...scores);
  const latestScore = scores[0] ?? 0;
  const earliestScore = scores[scores.length - 1] ?? latestScore;
  const averageScore = Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length);
  const averageDuration = Math.round(durations.reduce((sum, value) => sum + value, 0) / durations.length);

  return {
    averageScore,
    bestScore,
    latestScore,
    scoreDelta: latestScore - earliestScore,
    averageDuration,
    totalSessions: history.length,
  };
}

export const sampleReport: SessionReport = {
  id: "sample-2026-04-27",
  exercise: "Squat rehab",
  score: 88,
  reps: 12,
  frames: 482,
  durationSeconds: 146,
  startedAt: "2026-04-27T08:00:00.000Z",
  finishedAt: "2026-04-27T08:02:26.000Z",
  highlights: ["Depth stayed controlled", "Knee symmetry remained stable", "Great tempo control"],
};
