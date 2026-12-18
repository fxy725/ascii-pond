import fs from "node:fs";
import path from "node:path";

export type PageTrackRecord = {
  type: "page";
  visitId: string;
  ts: number;
  ip: string;
  device: string;
  browser: string;
  isBot: boolean;
  path: string;
  referrer: string;
  durationSec: number;
  maxScrollPct: number;
};

export type VideoTrackRecord = {
  type: "video";
  watchId: string;
  ts: number;
  ip: string;
  device: string;
  browser: string;
  isBot: boolean;
  videoId: string;
  videoTitle: string;
  watchedSec: number;
  maxTimeSec: number;
  durationSec: number;
  maxPct: number;
  chapters: string[];
};

export type MonitorEventRecord = PageTrackRecord | VideoTrackRecord;

function getDataFile(): string {
  const dir =
    process.env.MONITOR_DATA_DIR ||
    path.join(process.cwd(), ".local", "analytics");
  return path.join(dir, "events.jsonl");
}

export function extractClientIp(headers: Headers): string {
  const realIp = headers.get("x-real-ip")?.trim();
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const raw = realIp || forwarded || "127.0.0.1";
  return raw.startsWith("::ffff:") ? raw.slice(7) : raw;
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
  else if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(lower))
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

export type VisitorVideoSummary = {
  videoId: string;
  videoTitle: string;
  watches: number;
  watchedSec: number;
  maxPct: number;
};

export type VisitorSummary = {
  ip: string;
  firstSeen: number;
  lastSeen: number;
  pageViews: number;
  pages: string[];
  totalDurationSec: number;
  maxScrollPct: number;
  videoWatches: number;
  totalWatchedSec: number;
  videos: VisitorVideoSummary[];
  device: string;
  browser: string;
  referrer: string;
  isBot: boolean;
};

export type PageSummary = {
  path: string;
  views: number;
  uniqueIps: number;
  avgDurationSec: number;
  avgScrollPct: number;
};

export type VideoSummary = {
  videoId: string;
  videoTitle: string;
  watches: number;
  uniqueIps: number;
  totalWatchedSec: number;
  avgMaxPct: number;
  topChapters: Array<{ title: string; count: number }>;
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
  includeBots: boolean;
  summary: {
    totalPageViews: number;
    uniqueIps: number;
    avgDurationSec: number;
    avgScrollPct: number;
    totalVideoWatches: number;
    uniqueVideoIps: number;
    totalWatchedSec: number;
  };
  pages: PageSummary[];
  videos: VideoSummary[];
  visitors: VisitorSummary[];
  recentVisits: PageTrackRecord[];
  recentWatches: VideoTrackRecord[];
  daily: DailyTrendPoint[];
};

function formatLocalDay(ts: number): string {
  const d = new Date(ts + 8 * 3600 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function getMonitorStats(options: {
  rangeDays: number;
  includeBots: boolean;
}): MonitorStatsPayload {
  const { rangeDays, includeBots } = options;
  const filePath = getDataFile();
  const now = Date.now();
  const cutoff = rangeDays > 0 ? now - rangeDays * 24 * 3600 * 1000 : 0;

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
      if (!includeBots && rec.isBot) continue;

      if (rec.type === "page") {
        const prev = visitsById.get(rec.visitId);
        if (!prev) {
          visitsById.set(rec.visitId, { ...rec });
        } else {
          prev.ts = Math.max(prev.ts, rec.ts);
          prev.durationSec = Math.max(prev.durationSec, rec.durationSec);
          prev.maxScrollPct = Math.max(prev.maxScrollPct, rec.maxScrollPct);
          if (!prev.referrer && rec.referrer) prev.referrer = rec.referrer;
        }
      } else if (rec.type === "video") {
        const prev = watchesById.get(rec.watchId);
        if (!prev) {
          watchesById.set(rec.watchId, {
            ...rec,
            chapters: Array.isArray(rec.chapters) ? [...rec.chapters] : [],
          });
        } else {
          prev.ts = Math.max(prev.ts, rec.ts);
          prev.watchedSec = Math.max(prev.watchedSec, rec.watchedSec);
          prev.maxTimeSec = Math.max(prev.maxTimeSec, rec.maxTimeSec);
          prev.durationSec = Math.max(prev.durationSec, rec.durationSec);
          prev.maxPct = Math.max(prev.maxPct, rec.maxPct);
          if (Array.isArray(rec.chapters)) {
            const set = new Set([...prev.chapters, ...rec.chapters]);
            prev.chapters = Array.from(set);
          }
        }
      }
    }
  }

  const visits = Array.from(visitsById.values())
    .filter((v) => v.ts >= cutoff)
    .sort((a, b) => b.ts - a.ts);
  const watches = Array.from(watchesById.values())
    .filter((w) => w.ts >= cutoff)
    .sort((a, b) => b.ts - a.ts);

  // Summary
  const allIps = new Set<string>();
  let sumDuration = 0;
  let sumScroll = 0;
  for (const v of visits) {
    allIps.add(v.ip);
    sumDuration += v.durationSec;
    sumScroll += v.maxScrollPct;
  }
  const videoIps = new Set<string>();
  let totalWatchedSec = 0;
  for (const w of watches) {
    allIps.add(w.ip);
    videoIps.add(w.ip);
    totalWatchedSec += w.watchedSec;
  }

  // By page
  const pageMap = new Map<
    string,
    { views: number; ips: Set<string>; duration: number; scroll: number }
  >();
  for (const v of visits) {
    const entry = pageMap.get(v.path) ?? {
      views: 0,
      ips: new Set<string>(),
      duration: 0,
      scroll: 0,
    };
    entry.views += 1;
    entry.ips.add(v.ip);
    entry.duration += v.durationSec;
    entry.scroll += v.maxScrollPct;
    pageMap.set(v.path, entry);
  }
  const pages: PageSummary[] = Array.from(pageMap.entries())
    .map(([p, e]) => ({
      path: p,
      views: e.views,
      uniqueIps: e.ips.size,
      avgDurationSec: e.views ? Math.round(e.duration / e.views) : 0,
      avgScrollPct: e.views ? Math.round(e.scroll / e.views) : 0,
    }))
    .sort((a, b) => b.views - a.views);

  // By video
  const videoMap = new Map<
    string,
    {
      videoTitle: string;
      watches: number;
      ips: Set<string>;
      watchedSec: number;
      sumMaxPct: number;
      chapters: Map<string, number>;
    }
  >();
  for (const w of watches) {
    const entry = videoMap.get(w.videoId) ?? {
      videoTitle: w.videoTitle || w.videoId,
      watches: 0,
      ips: new Set<string>(),
      watchedSec: 0,
      sumMaxPct: 0,
      chapters: new Map<string, number>(),
    };
    entry.watches += 1;
    entry.ips.add(w.ip);
    entry.watchedSec += w.watchedSec;
    entry.sumMaxPct += w.maxPct;
    for (const ch of w.chapters) {
      entry.chapters.set(ch, (entry.chapters.get(ch) ?? 0) + 1);
    }
    videoMap.set(w.videoId, entry);
  }
  const videos: VideoSummary[] = Array.from(videoMap.entries())
    .map(([videoId, e]) => ({
      videoId,
      videoTitle: e.videoTitle,
      watches: e.watches,
      uniqueIps: e.ips.size,
      totalWatchedSec: Math.round(e.watchedSec),
      avgMaxPct: e.watches ? Math.round(e.sumMaxPct / e.watches) : 0,
      topChapters: Array.from(e.chapters.entries())
        .map(([title, count]) => ({ title, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 7),
    }))
    .sort((a, b) => b.watches - a.watches);

  // By IP
  const visitorMap = new Map<
    string,
    {
      firstSeen: number;
      lastSeen: number;
      pageViews: number;
      pages: Set<string>;
      totalDurationSec: number;
      maxScrollPct: number;
      videoWatches: number;
      totalWatchedSec: number;
      videos: Map<string, VisitorVideoSummary>;
      device: string;
      browser: string;
      referrer: string;
      isBot: boolean;
    }
  >();

  const ensureVisitor = (
    ip: string,
    ts: number,
    device: string,
    browser: string,
    isBot: boolean,
  ) => {
    let v = visitorMap.get(ip);
    if (!v) {
      v = {
        firstSeen: ts,
        lastSeen: ts,
        pageViews: 0,
        pages: new Set<string>(),
        totalDurationSec: 0,
        maxScrollPct: 0,
        videoWatches: 0,
        totalWatchedSec: 0,
        videos: new Map(),
        device,
        browser,
        referrer: "",
        isBot,
      };
      visitorMap.set(ip, v);
    } else {
      v.firstSeen = Math.min(v.firstSeen, ts);
      if (ts >= v.lastSeen) {
        v.lastSeen = ts;
        v.device = device;
        v.browser = browser;
      }
    }
    return v;
  };

  for (const r of visits) {
    const v = ensureVisitor(r.ip, r.ts, r.device, r.browser, r.isBot);
    v.pageViews += 1;
    v.pages.add(r.path);
    v.totalDurationSec += r.durationSec;
    v.maxScrollPct = Math.max(v.maxScrollPct, r.maxScrollPct);
    if (r.referrer && !v.referrer) v.referrer = r.referrer;
  }

  for (const w of watches) {
    const v = ensureVisitor(w.ip, w.ts, w.device, w.browser, w.isBot);
    v.videoWatches += 1;
    v.totalWatchedSec += w.watchedSec;
    const prevVid = v.videos.get(w.videoId);
    if (!prevVid) {
      v.videos.set(w.videoId, {
        videoId: w.videoId,
        videoTitle: w.videoTitle || w.videoId,
        watches: 1,
        watchedSec: Math.round(w.watchedSec),
        maxPct: Math.round(w.maxPct),
      });
    } else {
      prevVid.watches += 1;
      prevVid.watchedSec += Math.round(w.watchedSec);
      prevVid.maxPct = Math.max(prevVid.maxPct, Math.round(w.maxPct));
    }
  }

  const visitors: VisitorSummary[] = Array.from(visitorMap.entries())
    .map(([ip, v]) => ({
      ip,
      firstSeen: v.firstSeen,
      lastSeen: v.lastSeen,
      pageViews: v.pageViews,
      pages: Array.from(v.pages),
      totalDurationSec: Math.round(v.totalDurationSec),
      maxScrollPct: Math.round(v.maxScrollPct),
      videoWatches: v.videoWatches,
      totalWatchedSec: Math.round(v.totalWatchedSec),
      videos: Array.from(v.videos.values()),
      device: v.device,
      browser: v.browser,
      referrer: v.referrer,
      isBot: v.isBot,
    }))
    .sort((a, b) => b.lastSeen - a.lastSeen);

  // Daily trend (last 14 days)
  const dailyMap = new Map<
    string,
    { pageViews: number; ips: Set<string>; videoWatches: number }
  >();
  for (let i = 13; i >= 0; i -= 1) {
    const day = formatLocalDay(now - i * 24 * 3600 * 1000);
    dailyMap.set(day, { pageViews: 0, ips: new Set(), videoWatches: 0 });
  }
  for (const v of visits) {
    const day = formatLocalDay(v.ts);
    const bucket = dailyMap.get(day);
    if (bucket) {
      bucket.pageViews += 1;
      bucket.ips.add(v.ip);
    }
  }
  for (const w of watches) {
    const day = formatLocalDay(w.ts);
    const bucket = dailyMap.get(day);
    if (bucket) {
      bucket.videoWatches += 1;
      bucket.ips.add(w.ip);
    }
  }
  const daily: DailyTrendPoint[] = Array.from(dailyMap.entries()).map(
    ([date, b]) => ({
      date,
      pageViews: b.pageViews,
      uniqueIps: b.ips.size,
      videoWatches: b.videoWatches,
    }),
  );

  return {
    generatedAt: now,
    rangeDays,
    includeBots,
    summary: {
      totalPageViews: visits.length,
      uniqueIps: allIps.size,
      avgDurationSec: visits.length ? Math.round(sumDuration / visits.length) : 0,
      avgScrollPct: visits.length ? Math.round(sumScroll / visits.length) : 0,
      totalVideoWatches: watches.length,
      uniqueVideoIps: videoIps.size,
      totalWatchedSec: Math.round(totalWatchedSec),
    },
    pages,
    videos,
    visitors: visitors.slice(0, 200),
    recentVisits: visits.slice(0, 100),
    recentWatches: watches.slice(0, 100),
    daily,
  };
}

export type VisitorDetailPayload = {
  ip: string;
  summary: VisitorSummary | null;
  visits: PageTrackRecord[];
  watches: VideoTrackRecord[];
};

export function getVisitorDetail(
  ip: string,
  options: { rangeDays?: number; includeBots?: boolean } = {},
): VisitorDetailPayload {
  const stats = getMonitorStats({
    rangeDays: options.rangeDays ?? 0,
    includeBots: options.includeBots ?? true,
  });
  const summary = stats.visitors.find((v) => v.ip === ip) ?? null;
  const visits = stats.recentVisits.filter((r) => r.ip === ip);
  const watches = stats.recentWatches.filter((w) => w.ip === ip);
  return { ip, summary, visits, watches };
}
