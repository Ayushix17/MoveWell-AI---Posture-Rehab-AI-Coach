import { NextResponse } from "next/server";
import type { SessionReport } from "@/lib/report";
import { auth } from "@clerk/nextjs/server";
import { listReports, saveReport } from "@/lib/server/report-store";

export async function GET() {
  const { userId } = await auth();
  const ownerId = userId ?? "guest";
  const reports = await listReports(ownerId);
  return NextResponse.json({ reports });
}

export async function POST(request: Request) {
  const { userId } = await auth();
  const ownerId = userId ?? "guest";

  const body = (await request.json()) as SessionReport;
  const report = await saveReport(ownerId, body);
  return NextResponse.json({ report }, { status: 201 });
}
