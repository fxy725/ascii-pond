import fs from "node:fs";
import path from "node:path";

export type MonitorTag = "bot" | "admin" | "sample" | "junk";

export type PageTrackRecord = {
  type: "page";
  visitId: string;
  ts: number;
  ip: string;
  device: string;
  browser: string;
  isBot: boolean;
  isSample?: boolean;
  path: string;
  referrer: string;
  durationSec: number;
  maxScrollPct: number;
};

export type VideoSegment = [number, number];

export type VideoTrackRecord = {
  type: "video";
  watchId: string;
  ts: number;
  ip: string;
  device: string;
  browser: string;
  isBot: boolean;
  isSample?: boolean;
  videoId: string;
  videoTitle: string;
  watchedSec: number;
  maxTimeSec: number;
  durationSec: number;
  maxPct: number;
  chapters: string[];
  segments?: VideoSegment[];
};

export type MonitorEventRecord = PageTrackRecord | VideoTrackRecord;

export type VisitRecordItem = {
  visitId: string;
  ts: number;
  ip: string;
  device: string;
  browser: string;
  path: string;
  referrer: string;
  durationSec: number;
  maxScrollPct: number;
  tags: MonitorTag[];
  watches: VideoTrackRecord[];
};

export type DailyTrendPoint = {
  date: string;
  pageViews: number;
  uniqueIps: number;
  videoWatches: number;
};

export type MonitorStatsPayload = {
  generatedAt: number;
  rangeDays: number;
  visits: VisitRecordItem[];
  watches: VideoTrackRecord[];
  dailyDates: string[];
};

type AdminMarksFile = {
  ips?: string[];
  visitIds?: string[];
};

function getDataDir(): string {
  return (
    process.env.MONITOR_DATA_DIR ||
    path.join(process.cwd(), ".local", "analytics")
  );
}

function getDataFile(): string {
  return path.join(getDataDir(), "events.jsonl");
}

function getAdminMarksFile(): string {
  return path.join(getDataDir(), "admin-marks.json");
}

function normalizeIp(ip: string): string {
  const trimmed = ip.trim();
  return trimmed.startsWith("::ffff:") ? trimmed.slice(7) : trimmed;
}

export function extractClientIp(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return normalizeIp(realIp || forwarded || "127.0.0.1");
}

export function parseUserAgent(ua: string): {
  device: string;
  browser: string;
  isBot: boolean;
} {
  const lower = ua.toLowerCase();
  const isBot =
    !ua ||
    /bot|spider|crawl|slurp|curl|wget|python|go-http|headless|lighthouse|pingdom|uptime|monitor|scan|zgrab|censys|shodan/i.test(
      lower,
    );

  let device = "Desktop";
  if (isBot) device = "Bot";
  else if (/ipad|tablet|playbook|silk/i.test(lower)) device = "Tablet";
  else if (
    /mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(lower)
  )
    device = "Mobile";

  let browser = "Other";
  if (isBot) browser = "Bot";
  else if (/edg\//i.test(lower)) browser = "Edge";
  else if (/opr\/|opera/i.test(lower)) browser = "Opera";
  else if (/micromessenger/i.test(lower)) browser = "WeChat";
  else if (/chrome|crios/i.test(lower)) browser = "Chrome";
  else if (/firefox|fxios/i.test(lower)) browser = "Firefox";
  else if (/safari/i.test(lower)) browser = "Safari";

  return { device, browser, isBot };
}

export function appendMonitorEvent(record: MonitorEventRecord): void {
  const filePath = getDataFile();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.appendFileSync(filePath, `${JSON.stringify(record)}\n`, "utf8");
}

function resolveIpsFromVisitIds(visitIds: string[]): Set<string> {
  const resolved = new Set<string>();
  if (visitIds.length === 0) return resolved;
  const targetIds = new Set(visitIds);
  const filePath = getDataFile();
  if (!fs.existsSync(filePath)) return resolved;
  try {
    const lines = fs.readFileSync(filePath, "utf8").split("\n");
    for (const line of lines) {
      if (!line.trim()) continue;
      let rec: MonitorEventRecord;
      try {
        rec = JSON.parse(line) as MonitorEventRecord;
      } catch {
        continue;
      }
      if (rec.type === "page" && targetIds.has(rec.visitId) && rec.ip) {
        resolved.add(normalizeIp(rec.ip));
      }
    }
  } catch {
    // Ignore read errors during legacy migration.
  }
  return resolved;
}

export function readAdminIps(): Set<string> {
  const filePath = getAdminMarksFile();
  if (!fs.existsSync(filePath)) return new Set();
  try {
    const parsed = JSON.parse(
      fs.readFileSync(filePath, "utf8"),
    ) as Partial<AdminMarksFile>;
    if (Array.isArray(parsed.ips)) {
      return new Set(
        parsed.ips
          .filter((ip): ip is string => typeof ip === "string" && ip.trim().length > 0)
          .map(normalizeIp),
      );
    }
    if (Array.isArray(parsed.visitIds) && parsed.visitIds.length > 0) {
      const legacyIds = parsed.visitIds.filter(
        (id): id is string => typeof id === "string" && id.trim().length > 0,
      );
      return resolveIpsFromVisitIds(legacyIds);
    }
  } catch {
    // Ignore malformed marks file.
  }
  return new Set();
}

export function setAdminIpMark(ip: string, marked: boolean): boolean {
  const normalized = normalizeIp(ip);
  if (!normalized) return false;
  const set = readAdminIps();
  if (marked) set.add(normalized);
  else set.delete(normalized);
  const filePath = getAdminMarksFile();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(
    filePath,
    JSON.stringify({ ips: Array.from(set) }, null, 2),
    "utf8",
  );
  return set.has(normalized);
}

export function formatLocalDay(ts: number): string {
  const d = new Date(ts + 8 * 3600 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function mergeVideoSegments(
  segments: VideoSegment[],
  gapTolerance = 2,
): VideoSegment[] {
  const valid = segments
    .filter(
      (s): s is VideoSegment =>
        Array.isArray(s) &&
        s.length === 2 &&
        Number.isFinite(s[0]) &&
        Number.isFinite(s[1]) &&
        s[1] >= s[0],
    )
    .map(([a, b]): VideoSegment => [Math.max(0, Math.round(a)), Math.max(0, Math.round(b))])
    .sort((a, b) => a[0] - b[0]);

  if (valid.length === 0) return [];
  const merged: VideoSegment[] = [valid[0]];
  for (let i = 1; i < valid.length; i += 1) {
    const [start, end] = valid[i];
    const last = merged[merged.length - 1];
    if (start <= last[1] + gapTolerance) {
      if (end > last[1]) last[1] = end;
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}

export function getMonitorStats(options: {
  rangeDays: number;
}): MonitorStatsPayload {
  const { rangeDays } = options;
  const filePath = getDataFile();
  const now = Date.now();
  const cutoff = rangeDays > 0 ? now - rangeDays * 24 * 3600 * 1000 : 0;
  const adminIps = readAdminIps();

  const visitsById = new Map<string, PageTrackRecord>();
  const watchesById = new Map<string, VideoTrackRecord>();

  if (fs.existsSync(filePath)) {
    const raw = fs.readFileSync(filePath, "utf8");
    const lines = raw.split("\n");
    for (const line of lines) {
      if (!line.trim()) continue;
      let rec: MonitorEventRecord;
      try {
        rec = JSON.parse(line) as MonitorEventRecord;
      } catch {
        continue;
      }

      if (rec.type === "page") {
        const prev = visitsById.get(rec.visitId);
        if (!prev) {
          visitsById.set(rec.visitId, { ...rec });
        } else {
          prev.ts = Math.max(prev.ts, rec.ts);
          prev.durationSec = Math.max(prev.durationSec, rec.durationSec);
          prev.maxScrollPct = Math.max(prev.maxScrollPct, rec.maxScrollPct);
          if (!prev.referrer && rec.referrer) prev.referrer = rec.referrer;
          if (rec.isSample) prev.isSample = true;
        }
      } else if (rec.type === "video") {
        const incomingSegs = Array.isArray(rec.segments)
          ? mergeVideoSegments(rec.segments)
          : [];
        const prev = watchesById.get(rec.watchId);
        if (!prev) {
          watchesById.set(rec.watchId, {
            ...rec,
            chapters: Array.isArray(rec.chapters) ? [...rec.chapters] : [],
            segments: incomingSegs,
          });
        } else {
          prev.ts = Math.max(prev.ts, rec.ts);
          prev.watchedSec = Math.max(prev.watchedSec, rec.watchedSec);
          prev.maxTimeSec = Math.max(prev.maxTimeSec, rec.maxTimeSec);
          prev.durationSec = Math.max(prev.durationSec, rec.durationSec);
          prev.maxPct = Math.max(prev.maxPct, rec.maxPct);
          if (rec.isSample) prev.isSample = true;
          if (Array.isArray(rec.chapters)) {
            const set = new Set([...prev.chapters, ...rec.chapters]);
            prev.chapters = Array.from(set);
          }
          if (incomingSegs.length > 0) {
            prev.segments = mergeVideoSegments([
              ...(prev.segments ?? []),
              ...incomingSegs,
            ]);
          }
        }
      }
    }
  }

  const rawVisits = Array.from(visitsById.values())
    .filter((v) => v.ts >= cutoff)
    .sort((a, b) => b.ts - a.ts);
  const rawWatches = Array.from(watchesById.values())
    .filter((w) => w.ts >= cutoff)
    .sort((a, b) => b.ts - a.ts);

  // Associate each video watch with the closest matching visit from the same IP (prefer /demo within 30 min).
  const watchesByVisitId = new Map<string, VideoTrackRecord[]>();
  for (const w of rawWatches) {
    let bestVisit: PageTrackRecord | null = null;
    let bestScore = Infinity;
    for (const v of rawVisits) {
      if (v.ip !== w.ip) continue;
      if (Boolean(v.isSample) !== Boolean(w.isSample)) continue;
      const diff = Math.abs(v.ts - w.ts);
      if (diff > 30 * 60 * 1000) continue;
      const score = diff + (v.path === "/demo" ? 0 : 10 * 60 * 1000);
      if (score < bestScore) {
        bestScore = score;
        bestVisit = v;
      }
    }
    if (bestVisit) {
      const list = watchesByVisitId.get(bestVisit.visitId) ?? [];
      list.push(w);
      watchesByVisitId.set(bestVisit.visitId, list);
    }
  }

  const visits: VisitRecordItem[] = rawVisits.slice(0, 400).map((v) => {
    const watches = watchesByVisitId.get(v.visitId) ?? [];
    const durationSec = Math.round(v.durationSec);
    const tags: MonitorTag[] = [];
    if (v.isSample) tags.push("sample");
    if (v.isBot) tags.push("bot");
    if (adminIps.has(normalizeIp(v.ip))) tags.push("admin");
    if (durationSec <= 0 && watches.length === 0) tags.push("junk");
    return {
      visitId: v.visitId,
      ts: v.ts,
      ip: v.ip,
      device: v.device,
      browser: v.browser,
      path: v.path,
      referrer: v.referrer,
      durationSec,
      maxScrollPct: Math.round(v.maxScrollPct),
      tags,
      watches,
    };
  });

  const dailyDates: string[] = [];
  for (let i = 13; i >= 0; i -= 1) {
    dailyDates.push(formatLocalDay(now - i * 24 * 3600 * 1000));
  }

  return {
    generatedAt: now,
    rangeDays,
    visits,
    watches: rawWatches.slice(0, 400),
    dailyDates,
  };
}
