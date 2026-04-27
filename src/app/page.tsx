import type { Metadata } from "next";
import { PoseCoach } from "@/components/pose-coach";
import { SiteNav } from "@/components/site-nav";

export const metadata: Metadata = {
  title: "Posture & Rehab AI Coach",
  description: "A webcam-first computer vision coach that tracks posture, guides rehab exercises, and corrects movement in real time.",
};

const highlights = [
  {
    title: "Webcam-first coaching",
    body: "Runs entirely in the browser with MediaPipe Pose, so feedback feels immediate and privacy-preserving.",
  },
  {
    title: "Rehab-aware analysis",
    body: "Switch between desk posture, neck reset, shoulder rehab, squat rehab, and bridge flow modes.",
  },
  {
    title: "Recruiter-friendly depth",
    body: "Includes a live demo surface, scoring logic, exercise modes, and an explainable coaching panel.",
  },
];

const architecture = [
  "Next.js App Router frontend",
  "MediaPipe Pose Landmarker in the browser",
  "Canvas overlay for skeleton visualization",
  "Rule-based posture scoring and rep tracking",
];

const onboarding = [
  {
    step: "01",
    title: "Open the webcam",
    body: "Center your body in the frame and grant camera access for live pose tracking.",
  },
  {
    step: "02",
    title: "Pick a rehab mode",
    body: "Switch between desk posture, neck reset, shoulder rehab, squat rehab, and bridge flow.",
  },
  {
    step: "03",
    title: "Review the report",
    body: "Stop the session to open a results modal, export JSON or CSV, and share the report page.",
  },
];

export default function Home() {
  return (
    <main className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(115,241,198,0.22),transparent_28%),radial-gradient(circle_at_80%_10%,rgba(92,124,250,0.18),transparent_25%),linear-gradient(180deg,#06111c_0%,#07131f_42%,#05080d_100%)]" />

      <section className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-14 px-4 py-8 sm:px-6 lg:px-8">
        <header>
          <SiteNav />
        </header>

        <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10">
          <div className="space-y-6">
            <div className="inline-flex rounded-full border border-white/10 bg-white/6 px-4 py-2 text-xs font-semibold uppercase tracking-[0.28em] text-emerald-200">
              Posture & Rehab AI Coach
            </div>

            <div className="space-y-4">
              <h1 className="max-w-3xl text-5xl font-semibold tracking-tight text-white sm:text-6xl lg:text-7xl">
                Real-time computer vision coach for posture, rehab, and movement quality.
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-slate-300 sm:text-xl">
                This project uses your webcam, MediaPipe Pose, and live rule-based feedback to flag posture drift,
                guide physiotherapy exercises, and explain exactly what to fix frame by frame.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href="#demo"
                className="rounded-full bg-emerald-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-200"
              >
                Open live demo
              </a>
              <a
                href="/demo/posture-rehab-ai-coach-demo.mp4"
                download
                className="rounded-full border border-emerald-300/25 bg-emerald-300/10 px-5 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-300/15"
              >
                Download demo video
              </a>
              <a
                href="#architecture"
                className="rounded-full border border-white/12 bg-white/6 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                View architecture
              </a>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ["Pose landmarks", "33 body points"],
                ["Feedback speed", "< 1 frame loop"],
                ["Deployment", "Browser-only"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-white/6 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{label}</p>
                  <p className="mt-2 text-lg font-semibold text-white">{value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/5 p-5 shadow-[0_30px_80px_rgba(0,0,0,0.38)] backdrop-blur-xl">
            <div className="grid gap-3 sm:grid-cols-2">
              {highlights.map((item) => (
                <article key={item.title} className="rounded-3xl border border-white/10 bg-slate-950/55 p-5">
                  <p className="text-xs uppercase tracking-[0.24em] text-emerald-200">Why it stands out</p>
                  <h2 className="mt-3 text-xl font-semibold text-white">{item.title}</h2>
                  <p className="mt-3 text-sm leading-6 text-slate-300">{item.body}</p>
                </article>
              ))}
            </div>
            <div className="mt-4 rounded-3xl border border-white/10 bg-[linear-gradient(180deg,rgba(115,241,198,0.13),rgba(92,124,250,0.08))] p-5">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-300">Designed for interviews</p>
              <p className="mt-2 text-sm leading-6 text-slate-200">
                A recruiter can see product thinking, browser ML integration, real-time UX, and practical rehab logic in
                one walkthrough.
              </p>
            </div>
          </div>
        </div>

        <section id="demo" className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Live demo</p>
              <h2 className="mt-2 text-3xl font-semibold text-white">Move, track, and correct in real time</h2>
            </div>
          </div>
          <PoseCoach />
        </section>

        <section id="workflow" className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Onboarding flow</p>
              <h2 className="mt-2 text-3xl font-semibold text-white">A product flow recruiters can understand instantly</h2>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {onboarding.map((item) => (
              <article key={item.step} className="rounded-[1.75rem] border border-white/10 bg-white/6 p-5">
                <p className="text-xs uppercase tracking-[0.28em] text-emerald-200">{item.step}</p>
                <h3 className="mt-3 text-xl font-semibold text-white">{item.title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-300">{item.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="architecture" className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-[1.75rem] border border-white/10 bg-white/5 p-6">
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">System design</p>
            <h2 className="mt-2 text-3xl font-semibold text-white">A simple stack with a strong story</h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300">
              The app keeps the inference logic local to the browser, which makes the experience fast, private, and easy
              to demo. The scoring layer is rule-based, so the output is explainable instead of opaque.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {architecture.map((item) => (
              <div key={item} className="rounded-[1.5rem] border border-white/10 bg-slate-950/50 p-5 text-sm font-medium text-slate-200">
                {item}
              </div>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
