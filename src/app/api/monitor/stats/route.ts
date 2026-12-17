import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  isMonitorCookieValid,
  isMonitorEnabled,
  MONITOR_COOKIE_NAME,
} from "@/lib/monitor-auth";
import { getMonitorStats } from "@/lib/monitor-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isMonitorEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(MONITOR_COOKIE_NAME)?.value;
  if (!isMonitorCookieValid(token)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const daysParam = url.searchParams.get("days") ?? "30";
  const rangeDays =
    daysParam === "all" ? 0 : Math.max(1, Math.min(365, Number(daysParam) || 30));
  const includeBots = url.searchParams.get("bots") === "1";

  const stats = getMonitorStats({ rangeDays, includeBots });
  return NextResponse.json(stats, {
    headers: { "Cache-Control": "no-store" },
  });
}
