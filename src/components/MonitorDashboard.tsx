"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { demoVideos } from "@/content/demo";
import type {
  MonitorStatsPayload,
  MonitorTag,
  VideoSegment,
  VideoTrackRecord,
  VisitRecordItem,
} from "@/lib/monitor-store";

type FilterCategory = "normal" | MonitorTag;

const FILTER_STORAGE_KEY = "kakaa:monitor:filters:v1";

const DEFAULT_FILTERS: Record<FilterCategory, boolean> = {
  normal: true,
  bot: false,
  junk: false,
  admin: true,
  sample: true,
};

const FILTER_OPTIONS: Array<{ key: FilterCategory; label: string }> = [
  { key: "normal", label: "普通" },
  { key: "bot", label: "机器人" },
  { key: "junk", label: "垃圾" },
  { key: "admin", label: "管理者" },
  { key: "sample", label: "示例" },
];

const TAG_LABELS: Record<MonitorTag, string> = {
  bot: "机器人",
  junk: "垃圾",
  admin: "管理者",
  sample: "示例",
};

const PAGE_LABELS: Record<string, string> = {
  "/": "池塘页",
  "/about": "关于页",
  "/demo": "演示页",
};

const DEVICE_LABELS: Record<string, string> = {
  Desktop: "桌面端",
  Mobile: "移动端",
  Tablet: "平板",
  Bot: "爬虫",
};

const FALLBACK_DURATIONS: Record<string, number> = {
  "mine-planet": 243,
  "farm-story": 260,
};

function formatPageName(pathname: string): string {
  return PAGE_LABELS[pathname] ?? pathname;
}

function formatDeviceName(device: string): string {
  return DEVICE_LABELS[device] ?? device;
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  if (safe < 60) return `${safe}s`;
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  if (m < 60) return s > 0 ? `${m}m ${s}s` : `${m}m`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h}h ${remM}m`;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${m}-${day} ${hh}:${mm}:${ss}`;
}

function formatLocalDay(ts: number): string {
  const d = new Date(ts + 8 * 3600 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatTrendMonthLabel(dates: string[]): string {
  if (dates.length === 0) return "";
  const first = dates[0];
  const last = dates[dates.length - 1];
  const [y1, m1] = first.split("-");
  const [y2, m2] = last.split("-");
  const n1 = Number(m1);
  const n2 = Number(m2);
  if (y1 === y2 && n1 === n2) return `${y1}年${n1}月`;
  if (y1 === y2) return `${y1}年${n1}月 – ${n2}月`;
  return `${y1}年${n1}月 – ${y2}年${n2}月`;
}

const IP_GROUP_COLORS = [
  "#6e9fb8",
  "#c48d4b",
  "#7da684",
  "#9e82bd",
  "#c4726a",
];

type IpGroupPosition = "none" | "start" | "mid" | "end";

function computeIpGroups(visits: VisitRecordItem[]): Array<{
  pos: IpGroupPosition;
  color: string;
}> {
  const result: Array<{ pos: IpGroupPosition; color: string }> = visits.map(
    () => ({ pos: "none", color: "" }),
  );
  let colorIndex = 0;
  let i = 0;
  while (i < visits.length) {
    let j = i + 1;
    while (j < visits.length && visits[j].ip === visits[i].ip) {
      j += 1;
    }
    const len = j - i;
    if (len >= 2) {
      const color = IP_GROUP_COLORS[colorIndex % IP_GROUP_COLORS.length];
      colorIndex += 1;
      for (let k = i; k < j; k += 1) {
        result[k] = {
          pos: k === i ? "start" : k === j - 1 ? "end" : "mid",
          color,
        };
      }
    }
    i = j;
  }
  return result;
}

function getPrimaryTag(tags: MonitorTag[]): MonitorTag | "normal" {
  if (tags.includes("admin")) return "admin";
  if (tags.includes("bot")) return "bot";
  if (tags.includes("junk")) return "junk";
  if (tags.includes("sample")) return "sample";
  return "normal";
}

function matchesFilter(
  visit: VisitRecordItem,
  enabled: Record<FilterCategory, boolean>,
): boolean {
  if (visit.tags.length === 0) return enabled.normal;
  return visit.tags.every((tag) => enabled[tag]);
}

function VideoWatchTimeline({ watch }: { watch: VideoTrackRecord }) {
  const videoMeta = demoVideos.find((v) => v.id === watch.videoId);
  const totalSec = Math.max(
    1,
    watch.durationSec || FALLBACK_DURATIONS[watch.videoId] || watch.maxTimeSec || 240,
  );

  const chapterTicks = useMemo(() => {
    if (!videoMeta) return [];
    return videoMeta.chapters
      .filter((ch) => ch.seconds > 0 && ch.seconds < totalSec)
      .map((ch) => ({
        seconds: ch.seconds,
        pct: Math.min(99, Math.max(1, (ch.seconds / totalSec) * 100)),
      }));
  }, [videoMeta, totalSec]);

  const segments: VideoSegment[] = useMemo(() => {
    if (watch.segments && watch.segments.length > 0) {
      return watch.segments.map(([a, b]): VideoSegment => [
        Math.max(0, Math.min(totalSec, a)),
        Math.max(0, Math.min(totalSec, b)),
      ]);
    }
    const end = Math.min(totalSec, Math.max(watch.maxTimeSec, watch.watchedSec));
    return end > 0 ? [[0, end]] : [];
  }, [watch.segments, watch.maxTimeSec, watch.watchedSec, totalSec]);

  // Build non-overlapping endpoint time ticks for all watched solid segments.
  const endpointMarks = useMemo(() => {
    const raw: Array<{ sec: number; pct: number }> = [];
    for (const [start, end] of segments) {
      raw.push({ sec: start, pct: (start / totalSec) * 100 });
      if (end > start) {
        raw.push({ sec: end, pct: (end / totalSec) * 100 });
      }
    }
    raw.sort((a, b) => a.pct - b.pct);

    const placed: Array<{
      sec: number;
      pct: number;
      row: 0 | 1;
      align: "left" | "center" | "right";
    }> = [];
    let lastRow0Pct = -100;
    let lastRow1Pct = -100;

    for (const item of raw) {
      // Skip duplicate timestamps within 1 second.
      if (placed.length > 0 && Math.abs(placed[placed.length - 1].sec - item.sec) <= 1) {
        continue;
      }
      const align: "left" | "center" | "right" =
        item.pct < 8 ? "left" : item.pct > 92 ? "right" : "center";

      let row: 0 | 1 = 0;
      if (item.pct - lastRow0Pct < 11) {
        if (item.pct - lastRow1Pct >= 11) {
          row = 1;
          lastRow1Pct = item.pct;
        } else {
          continue;
        }
      } else {
        lastRow0Pct = item.pct;
      }
      placed.push({ ...item, row, align });
    }
    return placed;
  }, [segments, totalSec]);

  const hasSecondRow = endpointMarks.some((m) => m.row === 1);

  return (
    <div className="monitor-video-card">
      <div className="monitor-video-head">
        <strong>{watch.videoTitle}</strong>
        <span className="monitor-mono monitor-muted">
          {formatClock(totalSec)}
        </span>
      </div>

      <div className="monitor-timeline">
        <div className="monitor-timeline-rail">
          <div className="monitor-timeline-dashed" />
          {chapterTicks.map((tick) => (
            <span
              key={tick.seconds}
              className="monitor-timeline-chapter-tick"
              style={{ left: `${tick.pct}%` }}
            />
          ))}
          {segments.map(([start, end], idx) => {
            const leftPct = (start / totalSec) * 100;
            const widthPct = Math.max(1.2, ((end - start) / totalSec) * 100);
            return (
              <span
                key={`${start}-${end}-${idx}`}
                className="monitor-timeline-solid"
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              >
                <i className="monitor-timeline-dot monitor-timeline-dot-start" />
                <i className="monitor-timeline-dot monitor-timeline-dot-end" />
              </span>
            );
          })}
        </div>

        <div
          className={
            hasSecondRow
              ? "monitor-timeline-labels monitor-timeline-labels-two"
              : "monitor-timeline-labels"
          }
        >
          {endpointMarks.map((mark) => (
            <span
              key={`${mark.sec}-${mark.row}`}
              className="monitor-timeline-time monitor-mono"
              data-row={mark.row}
              data-align={mark.align}
              style={{ left: `${mark.pct}%` }}
            >
              {formatClock(mark.sec)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function MonitorDashboard({
  initialAuthenticated,
  initialStats,
}: {
  initialAuthenticated: boolean;
  initialStats: MonitorStatsPayload | null;
}) {
  const reduceMotion = useReducedMotion();
  const [authed, setAuthed] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [range, setRange] = useState<"7" | "30" | "all">("30");
  const [stats, setStats] = useState<MonitorStatsPayload | null>(initialStats);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [filters, setFilters] =
    useState<Record<FilterCategory, boolean>>(DEFAULT_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);
  const filterWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FILTER_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<Record<FilterCategory, unknown>>;
      if (!parsed || typeof parsed !== "object") return;
      setFilters((prev) => ({
        normal: typeof parsed.normal === "boolean" ? parsed.normal : prev.normal,
        bot: typeof parsed.bot === "boolean" ? parsed.bot : prev.bot,
        junk: typeof parsed.junk === "boolean" ? parsed.junk : prev.junk,
        admin: typeof parsed.admin === "boolean" ? parsed.admin : prev.admin,
        sample: typeof parsed.sample === "boolean" ? parsed.sample : prev.sample,
      }));
    } catch {
      // Ignore malformed or unavailable localStorage.
    }
  }, []);

  const updateFilter = useCallback((key: FilterCategory, checked: boolean) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: checked };
      try {
        window.localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors in restricted contexts.
      }
      return next;
    });
  }, []);

  const [selectedVisitId, setSelectedVisitId] = useState<string | null>(null);
  const [markingAdmin, setMarkingAdmin] = useState(false);
  const drawerBodyRef = useRef<HTMLDivElement | null>(null);

  const skipInitialFetchRef = useRef(
    Boolean(initialAuthenticated && initialStats),
  );

  const fetchStats = useCallback(
    async (manual = false) => {
      if (manual) setManualRefreshing(true);
      setLoadError("");
      const startedAt = Date.now();
      try {
        const res = await fetch(`/api/monitor/stats?days=${range}`, {
          cache: "no-store",
        });
        if (res.status === 401) {
          setAuthed(false);
          setStats(null);
          setSelectedVisitId(null);
          return;
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as MonitorStatsPayload;
        setStats(data);
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : "加载监控数据失败，请重试",
        );
      } finally {
        if (manual) {
          const elapsed = Date.now() - startedAt;
          const remain = Math.max(0, 420 - elapsed);
          window.setTimeout(() => setManualRefreshing(false), remain);
        }
      }
    },
    [range],
  );

  useEffect(() => {
    if (!authed) return;
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
    void fetchStats(false);
  }, [authed, fetchStats]);

  // Close filter dropdown on outside click or Escape.
  useEffect(() => {
    if (!filterOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (
        filterWrapRef.current &&
        !filterWrapRef.current.contains(event.target as Node)
      ) {
        setFilterOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFilterOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [filterOpen]);

  // Sync ?visit=... query param & browser back/forward without unmounting or losing scroll.
  useEffect(() => {
    const readFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      setSelectedVisitId(params.get("visit"));
    };
    readFromUrl();
    window.addEventListener("popstate", readFromUrl);
    return () => window.removeEventListener("popstate", readFromUrl);
  }, []);

  // Lock background page scroll cleanly (zero horizontal shift, wheel-proof) while drawer is open.
  useEffect(() => {
    if (!selectedVisitId) return;
    const html = document.documentElement;
    const body = document.body;
    const sbWidth = window.innerWidth - html.clientWidth;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPadding = body.style.paddingRight;

    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    if (sbWidth > 0) {
      body.style.paddingRight = `${sbWidth}px`;
    }

    const blockOutsideWheel = (event: WheelEvent) => {
      const scrollHost = drawerBodyRef.current;
      if (!scrollHost || !scrollHost.contains(event.target as Node)) {
        event.preventDefault();
        return;
      }
      const { scrollTop, scrollHeight, clientHeight } = scrollHost;
      const atTop = scrollTop <= 0 && event.deltaY < 0;
      const atBottom =
        scrollTop + clientHeight >= scrollHeight - 1 && event.deltaY > 0;
      if (scrollHeight <= clientHeight || atTop || atBottom) {
        event.preventDefault();
      }
    };

    window.addEventListener("wheel", blockOutsideWheel, { passive: false });

    return () => {
      window.removeEventListener("wheel", blockOutsideWheel);
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      body.style.paddingRight = prevBodyPadding;
    };
  }, [selectedVisitId]);

  const openVisit = useCallback((visitId: string, replace = false) => {
    setSelectedVisitId(visitId);
    const url = `/monitor?visit=${encodeURIComponent(visitId)}`;
    if (replace) {
      window.history.replaceState({ monitorVisit: visitId }, "", url);
    } else {
      window.history.pushState({ monitorVisit: visitId }, "", url);
    }
    if (drawerBodyRef.current) {
      drawerBodyRef.current.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const closeVisit = useCallback(() => {
    setSelectedVisitId(null);
    if (window.location.search) {
      window.history.replaceState(null, "", "/monitor");
    }
  }, []);

  useEffect(() => {
    if (!selectedVisitId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeVisit();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedVisitId, closeVisit]);

  const handleToggleAdminTag = useCallback(
    async (visit: VisitRecordItem) => {
      if (markingAdmin) return;
      const nextAdmin = !visit.tags.includes("admin");
      setMarkingAdmin(true);
      setStats((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          visits: prev.visits.map((item) => {
            if (item.ip !== visit.ip) return item;
            const nextTags = nextAdmin
              ? Array.from(new Set<MonitorTag>([...item.tags, "admin"]))
              : item.tags.filter((t) => t !== "admin");
            return { ...item, tags: nextTags };
          }),
        };
      });
      try {
        const res = await fetch("/api/monitor/tag", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ip: visit.ip, admin: nextAdmin }),
        });
        if (!res.ok) {
          void fetchStats(false);
        }
      } catch {
        void fetchStats(false);
      } finally {
        setMarkingAdmin(false);
      }
    },
    [markingAdmin, fetchStats],
  );

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault();
    if (!password.trim() || submitting) return;
    setSubmitting(true);
    setAuthError("");
    try {
      const res = await fetch("/api/monitor/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setAuthError(body.error || "口令不正确");
        return;
      }
      setPassword("");
      setAuthed(true);
    } catch {
      setAuthError("网络异常，请重试");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/monitor/auth", { method: "DELETE" });
    setSelectedVisitId(null);
    setAuthed(false);
    setStats(null);
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<FilterCategory, number> = {
      normal: 0,
      bot: 0,
      junk: 0,
      admin: 0,
      sample: 0,
    };
    if (!stats) return counts;
    for (const v of stats.visits) {
      if (v.tags.length === 0) counts.normal += 1;
      for (const tag of v.tags) counts[tag] += 1;
    }
    return counts;
  }, [stats]);

  const filteredVisits = useMemo(() => {
    if (!stats) return [];
    return stats.visits.filter((v) => matchesFilter(v, filters));
  }, [stats, filters]);

  const ipGroups = useMemo(
    () => computeIpGroups(filteredVisits),
    [filteredVisits],
  );

  const summary = useMemo(() => {
    const ips = new Set<string>();
    let videoWatches = 0;
    let watchedSec = 0;
    for (const v of filteredVisits) {
      ips.add(v.ip);
      videoWatches += v.watches.length;
      for (const w of v.watches) {
        watchedSec += w.watchedSec;
      }
    }
    return {
      uniqueIps: ips.size,
      totalPageViews: filteredVisits.length,
      totalVideoWatches: videoWatches,
      totalWatchedSec: Math.round(watchedSec),
    };
  }, [filteredVisits]);

  const daily = useMemo(() => {
    if (!stats) return [];
    const map = new Map<string, { pageViews: number; ips: Set<string> }>();
    for (const date of stats.dailyDates) {
      map.set(date, { pageViews: 0, ips: new Set() });
    }
    for (const v of filteredVisits) {
      const day = formatLocalDay(v.ts);
      const bucket = map.get(day);
      if (bucket) {
        bucket.pageViews += 1;
        bucket.ips.add(v.ip);
      }
    }
    return stats.dailyDates.map((date) => {
      const b = map.get(date)!;
      return { date, pageViews: b.pageViews, uniqueIps: b.ips.size };
    });
  }, [stats, filteredVisits]);

  const maxDailyPv = useMemo(() => {
    return Math.max(1, ...daily.map((d) => d.pageViews));
  }, [daily]);

  const trendMonthLabel = useMemo(() => {
    return formatTrendMonthLabel(daily.map((d) => d.date));
  }, [daily]);

  const activeVisit = useMemo(() => {
    if (!selectedVisitId || !stats) return null;
    return stats.visits.find((v) => v.visitId === selectedVisitId) ?? null;
  }, [selectedVisitId, stats]);

  const siblingVisits = useMemo(() => {
    if (!activeVisit || !stats) return [];
    return stats.visits.filter(
      (v) => v.ip === activeVisit.ip && v.visitId !== activeVisit.visitId,
    );
  }, [activeVisit, stats]);

  const activeFilterCount = useMemo(() => {
    return FILTER_OPTIONS.filter((opt) => filters[opt.key]).length;
  }, [filters]);

  if (!authed) {
    return (
      <main className="monitor-page monitor-gate-wrap" lang="zh-CN">
        <form className="monitor-gate" onSubmit={(e) => void handleLogin(e)}>
          <h1>站点监控</h1>
          <p>请输入管理员口令以查看访问记录。</p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="输入访问口令"
            autoFocus
            autoComplete="current-password"
            className="monitor-input"
          />
          {authError && (
            <p className="monitor-error" role="alert">
              {authError}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting || !password.trim()}
            className="monitor-btn monitor-btn-primary"
          >
            {submitting ? "验证中…" : "进入监控页"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="monitor-page" lang="zh-CN">
      <header className="monitor-header">
        <div>
          <h1>站点监控</h1>
          <p className="monitor-subtitle">
            {stats ? `更新于 ${formatTime(stats.generatedAt)}` : "正在加载…"}
          </p>
        </div>
        <div className="monitor-toolbar">
          <div className="monitor-seg" role="group" aria-label="时间范围">
            {(
              [
                ["7", "近 7 天"],
                ["30", "近 30 天"],
                ["all", "全部"],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className="monitor-seg-btn"
                data-active={range === val}
                onClick={() => setRange(val)}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="monitor-btn"
            onClick={() => void handleLogout()}
          >
            退出
          </button>
        </div>
      </header>

      {loadError && (
        <p className="monitor-error" role="alert">
          {loadError}
        </p>
      )}

      {stats && (
        <>
          <section className="monitor-kpis" aria-label="核心指标">
            <div className="monitor-card">
              <span className="monitor-card-label">独立访客</span>
              <strong className="monitor-card-value">{summary.uniqueIps}</strong>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">页面访问</span>
              <strong className="monitor-card-value">
                {summary.totalPageViews}
              </strong>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">视频播放</span>
              <strong className="monitor-card-value">
                {summary.totalVideoWatches}
              </strong>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">观看时长</span>
              <strong className="monitor-card-value">
                {formatDuration(summary.totalWatchedSec)}
              </strong>
            </div>
          </section>

          <section className="monitor-section">
            <h2>近 14 天趋势</h2>
            <div className="monitor-trend-card">
              <div className="monitor-trend-meta" aria-hidden="true">
                <span>{trendMonthLabel}</span>
              </div>
              <div className="monitor-trend">
                {daily.map((d, index) => {
                  const barPx =
                    d.pageViews > 0
                      ? Math.max(8, Math.round((d.pageViews / maxDailyPv) * 76))
                      : 3;
                  const monthNum = Number(d.date.slice(5, 7));
                  const dayNum = Number(d.date.slice(8, 10));
                  const isMonthBoundary = index > 0 && dayNum === 1;
                  return (
                    <div
                      key={d.date}
                      className="monitor-trend-col"
                      data-month-start={isMonthBoundary ? "true" : "false"}
                    >
                      <div className="monitor-trend-bar-wrap">
                        {d.pageViews > 0 && (
                          <span className="monitor-trend-num">
                            {d.pageViews}
                          </span>
                        )}
                        <div
                          className="monitor-trend-bar"
                          data-empty={d.pageViews === 0}
                          style={{ height: `${barPx}px` }}
                        />
                      </div>
                      <span className="monitor-trend-day monitor-trend-day-full">
                        {d.date.slice(5)}
                      </span>
                      <span
                        className={
                          isMonthBoundary
                            ? "monitor-trend-day monitor-trend-day-short monitor-trend-day-month"
                            : "monitor-trend-day monitor-trend-day-short"
                        }
                      >
                        {isMonthBoundary ? `${monthNum}月` : dayNum}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="monitor-section">
            <div className="monitor-list-head">
              <h2 className="monitor-list-title">
                <span>访问记录</span>
                <span className="monitor-list-count">
                  {filteredVisits.length}
                </span>
              </h2>
              <div className="monitor-filter-wrap" ref={filterWrapRef}>
                <button
                  type="button"
                  className="monitor-btn monitor-filter-btn"
                  aria-expanded={filterOpen}
                  aria-haspopup="menu"
                  data-active={activeFilterCount < FILTER_OPTIONS.length}
                  onClick={() => setFilterOpen((open) => !open)}
                >
                  <span>过滤</span>
                  <svg
                    className="monitor-filter-caret"
                    data-open={filterOpen}
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
                {filterOpen && (
                  <div className="monitor-filter-menu" role="menu">
                    {FILTER_OPTIONS.map((opt) => {
                      const checked = filters[opt.key];
                      return (
                        <label
                          key={opt.key}
                          className="monitor-filter-item"
                          data-checked={checked}
                        >
                          <span className="monitor-filter-item-left">
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={checked}
                              onChange={(e) =>
                                updateFilter(opt.key, e.target.checked)
                              }
                            />
                            <span
                              className="monitor-checkbox-box"
                              data-checked={checked}
                              aria-hidden="true"
                            >
                              {checked && (
                                <svg
                                  width="10"
                                  height="10"
                                  viewBox="0 0 16 16"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.4"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M3.2 8.4 6.5 11.6 12.8 4.6" />
                                </svg>
                              )}
                            </span>
                            <span>{opt.label}</span>
                            {opt.key !== "normal" && (
                              <span
                                className="monitor-filter-swatch"
                                data-tag={opt.key}
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          <span className="monitor-mono monitor-muted">
                            {categoryCounts[opt.key]}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="monitor-visitor-list monitor-visit-panel">
              {filteredVisits.length === 0 ? (
                <p className="monitor-empty">当前过滤条件下暂无访问记录</p>
              ) : (
                filteredVisits.map((v, idx) => {
                  const group = ipGroups[idx];
                  const primaryTag = getPrimaryTag(v.tags);
                  return (
                    <button
                      key={v.visitId}
                      type="button"
                      className="monitor-visit-row"
                      data-tag-tint={primaryTag}
                      data-ip-group={group.pos}
                      style={
                        group.color
                          ? ({ "--ip-group-color": group.color } as CSSProperties)
                          : undefined
                      }
                      onClick={() => openVisit(v.visitId)}
                    >
                      <div className="monitor-visit-col-ip">
                        <span className="monitor-mono monitor-visit-ip">
                          {v.ip}
                        </span>
                      </div>

                      <div className="monitor-visit-col-device">
                        <span className="monitor-pill">
                          {formatDeviceName(v.device)}
                        </span>
                        <span className="monitor-pill">{v.browser}</span>
                      </div>

                      <div className="monitor-visit-col-page">
                        <span className="monitor-visit-page-name">
                          {formatPageName(v.path)}
                        </span>
                      </div>

                      <div className="monitor-visit-col-metrics">
                        <span className="monitor-metric-pair">
                          <span className="monitor-metric-k">停留</span>
                          <span className="monitor-mono">
                            {formatDuration(v.durationSec)}
                          </span>
                        </span>
                        <span className="monitor-metric-pair">
                          <span className="monitor-metric-k">阅读</span>
                          <span className="monitor-mono">{v.maxScrollPct}%</span>
                        </span>
                        {v.watches.length > 0 && (
                          <span className="monitor-metric-pair">
                            <span className="monitor-metric-k">视频</span>
                            <span className="monitor-mono">
                              {v.watches.length}
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="monitor-visit-col-time">
                        <span className="monitor-mono monitor-muted">
                          {formatTime(v.ts)}
                        </span>
                        <svg
                          className="monitor-row-chevron"
                          width="14"
                          height="14"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="m9 6 6 6-6 6" />
                        </svg>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        </>
      )}

      <button
        type="button"
        className="monitor-fab-refresh"
        data-loading={manualRefreshing}
        onClick={() => void fetchStats(true)}
        disabled={manualRefreshing}
        aria-label="刷新监控数据"
      >
        <svg
          className="monitor-refresh-icon"
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <path d="M21 3v6h-6" />
        </svg>
      </button>

      <AnimatePresence>
        {activeVisit && (
          <motion.div
            key="monitor-drawer-backdrop"
            className="monitor-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            onClick={closeVisit}
          >
            <motion.aside
              key="monitor-drawer-panel"
              role="dialog"
              aria-modal="true"
              aria-label={`访问详情 ${activeVisit.ip}`}
              className="monitor-drawer"
              initial={reduceMotion ? { opacity: 0 } : { x: "100%" }}
              animate={reduceMotion ? { opacity: 1 } : { x: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { x: "100%" }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
              }
              onClick={(event) => event.stopPropagation()}
            >
              <div className="monitor-drawer-head">
                <div className="monitor-drawer-title-group">
                  <div className="monitor-visitor-head">
                    <h2>{formatPageName(activeVisit.path)}</h2>
                    {activeVisit.tags.map((tag) => (
                      <span
                        key={tag}
                        className="monitor-badge"
                        data-tag={tag}
                      >
                        {TAG_LABELS[tag]}
                      </span>
                    ))}
                  </div>
                  <div className="monitor-drawer-sub-row">
                    <span className="monitor-mono monitor-selectable">
                      {activeVisit.ip}
                    </span>
                    <span className="monitor-mono monitor-muted">
                      {formatTime(activeVisit.ts)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="monitor-drawer-close"
                  onClick={closeVisit}
                  aria-label="关闭详情"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              </div>

              <div className="monitor-drawer-body" ref={drawerBodyRef}>
                <div className="monitor-drawer-meta-bar">
                  <div className="monitor-drawer-pills">
                    <span className="monitor-pill">
                      {formatDeviceName(activeVisit.device)}
                    </span>
                    <span className="monitor-pill">{activeVisit.browser}</span>
                    {activeVisit.referrer && (
                      <span className="monitor-pill monitor-pill-ref monitor-selectable">
                        {activeVisit.referrer}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="monitor-btn monitor-admin-toggle"
                    data-marked={activeVisit.tags.includes("admin")}
                    disabled={markingAdmin}
                    onClick={() => void handleToggleAdminTag(activeVisit)}
                  >
                    {activeVisit.tags.includes("admin")
                      ? "取消管理者"
                      : "标记管理者"}
                  </button>
                </div>

                <div className="monitor-drawer-stats monitor-drawer-stats-2">
                  <div>
                    <span>停留时长</span>
                    <strong>{formatDuration(activeVisit.durationSec)}</strong>
                  </div>
                  <div>
                    <span>滚动阅读</span>
                    <strong>{activeVisit.maxScrollPct}%</strong>
                  </div>
                </div>

                {activeVisit.watches.length > 0 && (
                  <section className="monitor-drawer-section">
                    <h3>视频观看</h3>
                    <div className="monitor-list">
                      {activeVisit.watches.map((w) => (
                        <VideoWatchTimeline key={w.watchId} watch={w} />
                      ))}
                    </div>
                  </section>
                )}

                <section className="monitor-drawer-section">
                  <h3>
                    <span>该访客其他访问记录</span>
                    <span className="monitor-drawer-count">
                      {siblingVisits.length}
                    </span>
                  </h3>
                  {siblingVisits.length === 0 ? (
                    <p className="monitor-drawer-empty">暂无其他时段的访问记录</p>
                  ) : (
                    <div className="monitor-sibling-list">
                      {siblingVisits.map((other) => (
                        <button
                          key={other.visitId}
                          type="button"
                          className="monitor-sibling-row"
                          data-tag-tint={getPrimaryTag(other.tags)}
                          onClick={() => openVisit(other.visitId, true)}
                        >
                          <div className="monitor-sibling-left">
                            <span className="monitor-visit-page-name">
                              {formatPageName(other.path)}
                            </span>
                            <div className="monitor-sibling-metrics">
                              <span>停留 {formatDuration(other.durationSec)}</span>
                              <span>阅读 {other.maxScrollPct}%</span>
                              {other.watches.length > 0 && (
                                <span>视频 {other.watches.length}</span>
                              )}
                            </div>
                          </div>
                          <div className="monitor-visit-col-time">
                            <span className="monitor-mono monitor-muted">
                              {formatTime(other.ts)}
                            </span>
                            <svg
                              className="monitor-row-chevron"
                              width="14"
                              height="14"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="m9 6 6 6-6 6" />
                            </svg>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
