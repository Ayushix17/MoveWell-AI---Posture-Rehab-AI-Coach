import { get, put } from "@vercel/blob";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { SessionReport } from "@/lib/report";

const LOCAL_ROOT = join(process.cwd(), ".data", "reports");

function hasBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function ownerPath(ownerId: string) {
  return `reports/${ownerId}/index.json`;
}

async function ensureLocalStore(ownerId: string) {
  await mkdir(join(LOCAL_ROOT, ownerId), { recursive: true });
}

async function readLocalReports(ownerId: string): Promise<SessionReport[]> {
  try {
    const raw = await readFile(join(LOCAL_ROOT, ownerId, "index.json"), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed.filter(Boolean) as SessionReport[]) : [];
  } catch {
    return [];
  }
}

async function writeLocalReports(ownerId: string, reports: SessionReport[]) {
  await ensureLocalStore(ownerId);
  await writeFile(join(LOCAL_ROOT, ownerId, "index.json"), JSON.stringify(reports, null, 2), "utf8");
  await Promise.all(
    reports.map((report) =>
      writeFile(
        join(LOCAL_ROOT, ownerId, `${report.id}.json`),
        JSON.stringify(report, null, 2),
        "utf8",
      ),
    ),
  );
}

async function readBlobJson<T>(pathname: string): Promise<T | null> {
  if (!hasBlobStorage()) return null;
  const result = await get(pathname, {
    access: "private",
    useCache: false,
  });
  if (!result || result.statusCode !== 200) return null;
  const text = await new Response(result.stream).text();
  return JSON.parse(text) as T;
}

async function writeBlobJson(pathname: string, value: unknown) {
  if (!hasBlobStorage()) return;
  await put(pathname, JSON.stringify(value, null, 2), {
    access: "private",
    contentType: "application/json",
    allowOverwrite: true,
  });
}

export async function listReports(ownerId: string) {
  if (hasBlobStorage()) {
    return (await readBlobJson<SessionReport[]>(ownerPath(ownerId))) ?? [];
  }
  return readLocalReports(ownerId);
}

export async function getReportById(ownerId: string, reportId: string) {
  const reports = await listReports(ownerId);
  return reports.find((item) => item.id === reportId) ?? null;
}

export async function saveReport(ownerId: string, report: SessionReport) {
  const reports = await listReports(ownerId);
  const next = [report, ...reports.filter((item) => item.id !== report.id)].slice(0, 100);

  if (hasBlobStorage()) {
    await writeBlobJson(ownerPath(ownerId), next);
    await writeBlobJson(`reports/${ownerId}/${report.id}.json`, report);
  } else {
    await writeLocalReports(ownerId, next);
  }

  return report;
}
