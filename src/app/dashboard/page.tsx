import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { buildTrendAnalytics, formatSeconds, sampleReport, type SessionReport } from "@/lib/report";
import { listReports } from "@/lib/server/report-store";
import { SiteNav } from "@/components/site-nav";
import { DashboardTrendChart } from "@/components/dashboard-trend-chart";

export const metadata = {
  title: "Dashboard | Posture & Rehab AI Coach",
  description: "Cloud-hosted dashboard for saved posture and rehab coaching reports.",
};

function statCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint: string;
}) {
  return (
    <div className="rounded-[1.5rem] border border-white/10 bg-white/6 p-5">
      <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-white">{value}</p>
      <p className="mt-2 text-sm leading-6 text-slate-300">{hint}</p>
    </div>
  );
}

function ReportRow({ report }: { report: SessionReport }) {
  return (
    <Link
      href={`/report/${report.id}`}
      className="group rounded-[1.5rem] border border-white/10 bg-slate-950/55 p-5 transition hover:border-emerald-300/30 hover:bg-slate-950/75"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-emerald-200">{report.exercise}</p>
          <h3 className="mt-2 text-xl font-semibold text-white">Score {report.score}</h3>
        </div>
        <div className="rounded-full border border-white/10 bg-white/6 px-3 py-1 text-xs text-slate-300">
          {new Date(report.finishedAt).toLocaleDateString()}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Reps</p>
          <p className="mt-1 text-lg font-semibold text-white">{report.reps}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Duration</p>
          <p className="mt-1 text-lg font-semibold text-white">{formatSeconds(report.durationSeconds)}</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
          <p className="text-xs uppercase tracking-[0.22em] text-slate-400">Frames</p>
          <p className="mt-1 text-lg font-semibold text-white">{report.frames}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {report.highlights.slice(0, 2).map((item) => (
          <span
            key={item}
            className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200"
          >
            {item}
          </span>
        ))}
      </div>

      <div className="mt-5 text-sm font-semibold text-emerald-200 transition group-hover:text-emerald-100">
        Open report {"->"}
      </div>
    </Link>
  );
}

export default async function DashboardPage() {
  const { userId } = await auth();
  const ownerId = userId ?? "guest";
  const reports = await listReports(ownerId);
  const visibleReports = reports.length ? reports : [sampleReport];
  const trend = buildTrendAnalytics(visibleReports);
  const latest = visibleReports[0];
  const chartData = visibleReports
    .slice(0, 6)
    .slice()
    .reverse()
    .map((report, index) => ({
      session: `${index + 1}`,
      score: report.score,
      reps: report.reps,
    }));

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#05080d] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(115,241,198,0.18),transparent_26%),radial-gradient(circle_at_80%_10%,rgba(92,124,250,0.16),transparent_24%),linear-gradient(180deg,#06111c_0%,#05080d_100%)]" />

      <section className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <header>
          <SiteNav />
        </header>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Cloud dashboard</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">Saved coaching reports</h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-300">
              Track posture and rehab sessions across time, review the latest score trend, and open any report page
              with one click.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/"
              className="rounded-full border border-white/12 bg-white/6 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Back to coach
            </Link>
            <Link
              href="/report/latest"
              className="rounded-full bg-emerald-300 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-200"
            >
              Latest report
            </Link>
          </div>
        </div>

        <div className="rounded-[2rem] border border-white/10 bg-white/6 p-5">
          <div className="grid gap-4 md:grid-cols-4">
            {statCard({
              label: "Owner",
              value: userId ? "Signed in" : "Guest mode",
              hint: userId ? "Reports sync to your Clerk account." : "Sign in to persist reports across devices.",
            })}
            {statCard({
              label: "Sessions",
              value: reports.length,
              hint: "Completed coaching sessions stored for this owner.",
            })}
            {statCard({
              label: "Average score",
              value: trend.averageScore,
              hint: "Your mean coaching score across saved sessions.",
            })}
            {statCard({
              label: "Best score",
              value: trend.bestScore,
              hint: latest ? `${latest.exercise} was the strongest session.` : "No sessions yet.",
            })}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Session archive</p>
                <h2 className="mt-2 text-2xl font-semibold text-white">Recent saved reports</h2>
              </div>
              <div className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
                {reports.length ? `${reports.length} synced` : "No synced reports"}
              </div>
            </div>

            <div className="mt-5 grid gap-4">
              {visibleReports.map((report) => (
                <ReportRow key={report.id} report={report} />
              ))}
            </div>
          </div>

          <div className="space-y-5">
            <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6">
              <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Trend snapshot</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Latest score</p>
                  <p className="mt-2 text-3xl font-semibold text-white">{trend.latestScore}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Score delta</p>
                  <p className="mt-2 text-3xl font-semibold text-white">
                    {trend.scoreDelta >= 0 ? "+" : ""}
                    {trend.scoreDelta}
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Average duration</p>
                  <p className="mt-2 text-3xl font-semibold text-white">{formatSeconds(trend.averageDuration)}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Status</p>
                  <p className="mt-2 text-3xl font-semibold text-white">{userId ? "Cloud" : "Local"}</p>
                </div>
              </div>
            </div>

            <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6">
              <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Compact chart</p>
              <div className="mt-4 h-48 rounded-3xl border border-white/10 bg-slate-950/45 p-3">
                <DashboardTrendChart data={chartData} />
              </div>
            </div>

            <div className="rounded-[2rem] border border-emerald-300/20 bg-emerald-300/8 p-6">
              <p className="text-xs uppercase tracking-[0.28em] text-emerald-100">Recruiter angle</p>
              <h2 className="mt-2 text-2xl font-semibold text-white">A product story, not just a model demo</h2>
              <p className="mt-3 text-sm leading-7 text-emerald-50/85">
                The dashboard shows persistence, report sharing, and trend history on top of the real-time webcam
                coach. It helps frame the project as an end-to-end product with storage, auth, analytics, and export
                paths.
              </p>
            </div>

            <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6">
              <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Quick actions</p>
              <div className="mt-4 grid gap-3">
                <Link
                  href="/"
                  className="rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-950/70"
                >
                  Start a new coaching session
                </Link>
                <Link
                  href={`/report/${latest.id}`}
                  className="rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-950/70"
                >
                  Open the latest report
                </Link>
                <Link
                  href="/sign-in"
                  className="rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-950/70"
                >
                  {userId ? "Manage account" : "Sign in for cloud sync"}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
