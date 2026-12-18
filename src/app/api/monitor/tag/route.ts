import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  isMonitorCookieValid,
  isMonitorEnabled,
  MONITOR_COOKIE_NAME,
} from "@/lib/monitor-auth";
import { setAdminVisitMark } from "@/lib/monitor-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!isMonitorEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(MONITOR_COOKIE_NAME)?.value;
  if (!isMonitorCookieValid(token)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { visitId?: unknown; admin?: unknown };
  try {
    body = (await request.json()) as { visitId?: unknown; admin?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const visitId =
    typeof body.visitId === "string" ? body.visitId.trim().slice(0, 64) : "";
  if (!visitId || typeof body.admin !== "boolean") {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const marked = setAdminVisitMark(visitId, body.admin);
  return NextResponse.json({ ok: true, visitId, admin: marked });
}
