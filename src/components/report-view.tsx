"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  buildTrendAnalytics,
  formatSeconds,
  getLastStoredReportId,
  getStoredReportById,
  loadStoredReports,
  sampleReport,
  type SessionReport,
} from "@/lib/report";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SiteNav } from "@/components/site-nav";

type StoredReport = {
  report: SessionReport;
  source: "saved" | "sample";
};

function barWidth(value: number, max: number) {
  return `${Math.max(10, Math.min(100, (value / max) * 100))}%`;
}

export function ReportView({ reportId }: { reportId: string }) {
  const [stored, setStored] = useState<StoredReport>({ report: sampleReport, source: "sample" });
  const [archive, setArchive] = useState<SessionReport[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const resolvedId = reportId && reportId !== "latest" ? reportId : getLastStoredReportId();
        const parsed = resolvedId ? getStoredReportById(resolvedId) : null;
        if (parsed) {
          setStored({ report: parsed, source: "saved" });
        }
      } catch {
        // Continue to API fallback below.
      }

      void (async () => {
        try {
          const resolvedId = reportId && reportId !== "latest" ? reportId : getLastStoredReportId() ?? "latest";
          const [listResponse, itemResponse] = await Promise.all([
            fetch("/api/reports"),
            fetch(`/api/reports/${resolvedId}`),
          ]);

          if (listResponse.ok) {
            const listPayload = (await listResponse.json()) as { reports: SessionReport[] };
            setArchive(listPayload.reports);
          } else {
            setArchive(loadStoredReports());
          }

          if (!itemResponse.ok) {
            setStored({ report: sampleReport, source: "sample" });
            return;
          }

          const payload = (await itemResponse.json()) as { report: SessionReport };
          setStored({ report: payload.report, source: "saved" });
        } catch {
          setArchive(loadStoredReports());
          setStored({ report: sampleReport, source: "sample" });
        }
      })();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [reportId]);

  const summary = useMemo(() => {
    const report = stored.report;
    return [
      { label: "Score", value: report.score, width: barWidth(report.score, 100) },
      { label: "Reps", value: report.reps, width: barWidth(report.reps, 20) },
      { label: "Frames", value: report.frames, width: barWidth(report.frames, 600) },
      { label: "Duration", value: formatSeconds(report.durationSeconds), width: barWidth(report.durationSeconds, 240) },
    ];
  }, [stored.report]);

  const trend = useMemo(() => buildTrendAnalytics(archive), [archive]);

  const chartData = useMemo(() => {
    const source = archive.length ? archive : [stored.report];
    return source
      .slice()
      .reverse()
      .map((item, index) => ({
        session: `${index + 1}`,
        exercise: item.exercise,
        score: item.score,
        duration: item.durationSeconds,
        reps: item.reps,
      }));
  }, [archive, stored.report]);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#05080d] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(115,241,198,0.18),transparent_26%),radial-gradient(circle_at_80%_10%,rgba(92,124,250,0.16),transparent_24%),linear-gradient(180deg,#06111c_0%,#05080d_100%)]" />
      <section className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <SiteNav />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Shareable report</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">{stored.report.exercise}</h1>
          </div>
          <Link
            href="/"
            className="rounded-full border border-white/12 bg-white/6 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Back to coach
          </Link>
        </div>

        {stored.source === "sample" && (
          <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/8 px-4 py-3 text-sm text-emerald-100">
            No saved report was found for this browser. Showing a sample recruiter-style report instead.
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-4">
          {summary.map((item) => (
            <div key={item.label} className="rounded-[1.5rem] border border-white/10 bg-white/6 p-5">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{item.label}</p>
              <p className="mt-2 text-3xl font-semibold text-white">{item.value}</p>
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--accent),var(--accent-2))]" style={{ width: item.width }} />
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6">
            <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Trend chart</p>
            <div className="mt-5 h-80 rounded-3xl border border-white/10 bg-slate-950/45 p-3">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="4 6" />
                  <XAxis dataKey="session" stroke="rgba(226,232,240,0.55)" tickLine={false} axisLine={false} />
                  <YAxis stroke="rgba(226,232,240,0.55)" tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "rgba(8,17,27,0.96)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "16px",
                      color: "#fff",
                    }}
                    labelFormatter={(_, payload) => payload?.[0]?.payload.exercise ?? "Session"}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="score" name="Score" stroke="#73f1c6" strokeWidth={3} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6">
            <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Trend analytics</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Average score</p>
                <p className="mt-2 text-3xl font-semibold text-white">{trend.averageScore}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Best score</p>
                <p className="mt-2 text-3xl font-semibold text-white">{trend.bestScore}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Average duration</p>
                <p className="mt-2 text-3xl font-semibold text-white">{formatSeconds(trend.averageDuration)}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Score change</p>
                <p className="mt-2 text-3xl font-semibold text-white">
                  {trend.scoreDelta >= 0 ? "+" : ""}
                  {trend.scoreDelta}
                </p>
              </div>
            </div>
            <div className="mt-5 h-56 rounded-3xl border border-white/10 bg-slate-950/45 p-3">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" strokeDasharray="4 6" />
                  <XAxis dataKey="session" stroke="rgba(226,232,240,0.55)" tickLine={false} axisLine={false} />
                  <YAxis stroke="rgba(226,232,240,0.55)" tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: "rgba(8,17,27,0.96)",
                      border: "1px solid rgba(255,255,255,0.12)",
                      borderRadius: "16px",
                      color: "#fff",
                    }}
                  />
                  <Bar dataKey="duration" name="Duration" fill="#5c7cfa" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6">
            <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Highlights</p>
            <div className="mt-4 space-y-3">
              {stored.report.highlights.map((highlight) => (
                <div
                  key={highlight}
                  className="rounded-2xl border border-white/10 bg-slate-950/45 px-4 py-3 text-sm text-slate-200"
                >
                  {highlight}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-white/6 p-6">
            <p className="text-xs uppercase tracking-[0.28em] text-slate-400">Session metadata</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Started</p>
                <p className="mt-2 text-sm text-white">{new Date(stored.report.startedAt).toLocaleString()}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Finished</p>
                <p className="mt-2 text-sm text-white">{new Date(stored.report.finishedAt).toLocaleString()}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Report ID</p>
                <p className="mt-2 break-all text-sm text-white">{stored.report.id}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/45 p-4">
                <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Source</p>
                <p className="mt-2 text-sm text-white">
                  {stored.source === "saved" ? "Saved browser report" : "Sample report"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
