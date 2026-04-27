import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { getReportById } from "@/lib/server/report-store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const { userId } = await auth();
  const ownerId = userId ?? "guest";
  const report = await getReportById(ownerId, id);

  if (!report) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ report });
}
