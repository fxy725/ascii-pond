import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  isMonitorCookieValid,
  isMonitorEnabled,
  MONITOR_COOKIE_NAME,
} from "@/lib/monitor-auth";
import {
  appendMonitorEvent,
  extractClientIp,
  parseUserAgent,
} from "@/lib/monitor-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clampInt(value: unknown, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

export async function POST(request: Request) {
  if (!isMonitorEnabled()) {
    return new NextResponse(null, { status: 204 });
  }

  // Ignore visits from any browser/device authenticated as the site admin (VPN-proof).
  const cookieStore = await cookies();
  if (isMonitorCookieValid(cookieStore.get(MONITOR_COOKIE_NAME)?.value)) {
    return new NextResponse(null, { status: 204 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return new NextResponse(null, { status: 400 });
  }

  const type = body.type;
  const ip = extractClientIp(request.headers);
  const ua = request.headers.get("user-agent") ?? "";
  const { device, browser, isBot } = parseUserAgent(ua);
  const ts = Date.now();

  if (type === "page") {
    const visitId = cleanText(body.visitId, 64);
    const pagePath = cleanText(body.path, 120);
    if (!visitId || !pagePath || pagePath.startsWith("/monitor")) {
      return new NextResponse(null, { status: 204 });
    }
    const referrer = cleanText(body.referrer, 240);
    const durationSec = clampInt(body.durationSec, 0, 86400);
    const maxScrollPct = clampInt(body.maxScrollPct, 0, 100);

    try {
      appendMonitorEvent({
        type: "page",
        visitId,
        ts,
        ip,
        device,
        browser,
        isBot,
        path: pagePath,
        referrer,
        durationSec,
        maxScrollPct,
      });
    } catch {
      // Never break visitor experience if disk write fails.
    }
    return new NextResponse(null, { status: 204 });
  }

  if (type === "video") {
    const watchId = cleanText(body.watchId, 64);
    const videoId = cleanText(body.videoId, 64);
    if (!watchId || !videoId) {
      return new NextResponse(null, { status: 204 });
    }
    const videoTitle = cleanText(body.videoTitle, 120);
    const watchedSec = clampInt(body.watchedSec, 0, 86400);
    const maxTimeSec = clampInt(body.maxTimeSec, 0, 86400);
    const durationSec = clampInt(body.durationSec, 0, 86400);
    const maxPct = clampInt(body.maxPct, 0, 100);
    const chapters = Array.isArray(body.chapters)
      ? body.chapters
          .map((c) => cleanText(c, 80))
          .filter(Boolean)
          .slice(0, 20)
      : [];
    const segments = Array.isArray(body.segments)
      ? body.segments
          .filter(
            (s): s is [number, number] =>
              Array.isArray(s) && s.length === 2,
          )
          .map(([a, b]): [number, number] => [
            clampInt(a, 0, 86400),
            clampInt(b, 0, 86400),
          ])
          .filter(([a, b]) => b >= a)
          .slice(0, 40)
      : [];

    try {
      appendMonitorEvent({
        type: "video",
        watchId,
        ts,
        ip,
        device,
        browser,
        isBot,
        videoId,
        videoTitle,
        watchedSec,
        maxTimeSec,
        durationSec,
        maxPct,
        chapters,
        segments,
      });
    } catch {
      // Never break visitor experience if disk write fails.
    }
    return new NextResponse(null, { status: 204 });
  }

  return new NextResponse(null, { status: 204 });
}
