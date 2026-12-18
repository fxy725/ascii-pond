"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type {
  MonitorStatsPayload,
  MonitorTag,
  VisitRecordItem,
} from "@/lib/monitor-store";

type FilterCategory = "normal" | MonitorTag;

const FILTER_OPTIONS: Array<{ key: FilterCategory; label: string }> = [
  { key: "normal", label: "普通" },
  { key: "bot", label: "机器人" },
  { key: "admin", label: "管理者" },
  { key: "sample", label: "示例" },
];

const TAG_LABELS: Record<MonitorTag, string> = {
  bot: "机器人",
  admin: "管理者",
  sample: "示例",
};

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

function matchesFilter(
  visit: VisitRecordItem,
  enabled: Record<FilterCategory, boolean>,
): boolean {
  if (visit.tags.length === 0) return enabled.normal;
  // Every tag on the visit must be allowed — except when sample is checked alongside normal/bot/admin:
  // A record is shown if ALL of its tags are enabled (e.g. a sample bot requires both sample & bot enabled).
  return visit.tags.every((tag) => enabled[tag]);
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

  const [filters, setFilters] = useState<Record<FilterCategory, boolean>>({
    normal: true,
    bot: false,
    admin: true,
    sample: true,
  });
  const [filterOpen, setFilterOpen] = useState(false);
  const filterWrapRef = useRef<HTMLDivElement | null>(null);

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
      // Optimistic update for instant feedback.
      setStats((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          visits: prev.visits.map((item) => {
            if (item.visitId !== visit.visitId) return item;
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
          body: JSON.stringify({ visitId: visit.visitId, admin: nextAdmin }),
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
                  const heightPct = Math.max(
                    4,
                    Math.round((d.pageViews / maxDailyPv) * 100),
                  );
                  const monthNum = Number(d.date.slice(5, 7));
                  const dayNum = Number(d.date.slice(8, 10));
                  const isMonthBoundary = index > 0 && dayNum === 1;
                  return (
                    <div
                      key={d.date}
                      className="monitor-trend-col"
                      data-month-start={isMonthBoundary ? "true" : "false"}
                      title={`${d.date} · 访问 ${d.pageViews} · 访客 ${d.uniqueIps}`}
                    >
                      <span className="monitor-trend-num">
                        {d.pageViews > 0 ? d.pageViews : ""}
                      </span>
                      <div className="monitor-trend-bar-wrap">
                        <div
                          className="monitor-trend-bar"
                          style={{ height: `${heightPct}%` }}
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
                    {FILTER_OPTIONS.map((opt) => (
                      <label key={opt.key} className="monitor-filter-item">
                        <span className="monitor-filter-item-left">
                          <input
                            type="checkbox"
                            checked={filters[opt.key]}
                            onChange={(e) =>
                              setFilters((prev) => ({
                                ...prev,
                                [opt.key]: e.target.checked,
                              }))
                            }
                          />
                          <span>{opt.label}</span>
                        </span>
                        <span className="monitor-mono monitor-muted">
                          {categoryCounts[opt.key]}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="monitor-visitor-list monitor-visit-panel">
              {filteredVisits.length === 0 ? (
                <p className="monitor-empty">当前过滤条件下暂无访问记录</p>
              ) : (
                filteredVisits.map((v) => {
                  const totalVideoSec = v.watches.reduce(
                    (acc, w) => acc + w.watchedSec,
                    0,
                  );
                  return (
                    <button
                      key={v.visitId}
                      type="button"
                      className="monitor-visitor-row"
                      onClick={() => openVisit(v.visitId)}
                    >
                      <div className="monitor-visitor-main">
                        <div className="monitor-visitor-head">
                          <span className="monitor-mono monitor-visitor-path">
                            {v.path}
                          </span>
                          <span className="monitor-mono monitor-visitor-ip">
                            {v.ip}
                          </span>
                          {v.tags.map((tag) => (
                            <span
                              key={tag}
                              className="monitor-badge"
                              data-tag={tag}
                            >
                              {TAG_LABELS[tag]}
                            </span>
                          ))}
                        </div>
                        <div className="monitor-visitor-meta">
                          <span>
                            {v.device} · {v.browser} · 停留{" "}
                            {formatDuration(v.durationSec)} · 阅读{" "}
                            {v.maxScrollPct}%
                          </span>
                          {v.watches.length > 0 && (
                            <span>
                              {" "}
                              · 观看视频 {v.watches.length} 次（
                              {formatDuration(totalVideoSec)}）
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="monitor-visitor-right">
                        <span className="monitor-mono monitor-muted">
                          {formatTime(v.ts)}
                        </span>
                        <span
                          className="monitor-visitor-chevron"
                          aria-hidden="true"
                        >
                          ›
                        </span>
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
        title="刷新"
        style={{
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
        }}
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
                    <h2 className="monitor-mono">{activeVisit.path}</h2>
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
                  <p className="monitor-drawer-sub monitor-mono">
                    {activeVisit.ip} · {formatTime(activeVisit.ts)}
                  </p>
                </div>
                <button
                  type="button"
                  className="monitor-drawer-close"
                  onClick={closeVisit}
                  aria-label="关闭详情"
                >
                  ×
                </button>
              </div>

              <div className="monitor-drawer-body" ref={drawerBodyRef}>
                <div className="monitor-drawer-meta-bar">
                  <span className="monitor-drawer-device">
                    {activeVisit.device} · {activeVisit.browser}
                    {activeVisit.referrer ? ` · ${activeVisit.referrer}` : ""}
                  </span>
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

                <div className="monitor-drawer-stats monitor-drawer-stats-3">
                  <div>
                    <span>停留时长</span>
                    <strong>{formatDuration(activeVisit.durationSec)}</strong>
                  </div>
                  <div>
                    <span>滚动阅读</span>
                    <strong>{activeVisit.maxScrollPct}%</strong>
                  </div>
                  <div>
                    <span>视频观看</span>
                    <strong>
                      {activeVisit.watches.length > 0
                        ? formatDuration(
                            activeVisit.watches.reduce(
                              (sum, w) => sum + w.watchedSec,
                              0,
                            ),
                          )
                        : "0s"}
                    </strong>
                  </div>
                </div>

                {activeVisit.watches.length > 0 && (
                  <section className="monitor-drawer-section">
                    <h3>本次视频观看</h3>
                    <div className="monitor-list">
                      {activeVisit.watches.map((w) => (
                        <div key={w.watchId} className="monitor-row-card">
                          <div className="monitor-row-head">
                            <strong>{w.videoTitle}</strong>
                            <span className="monitor-mono monitor-muted">
                              {w.maxPct}%
                            </span>
                          </div>
                          <div className="monitor-row-sub">
                            实际观看 {formatDuration(w.watchedSec)} · 最高看到{" "}
                            {formatDuration(w.maxTimeSec)}
                          </div>
                          <div
                            className="monitor-progress-track"
                            aria-hidden="true"
                          >
                            <div
                              className="monitor-progress-fill"
                              style={{ width: `${Math.min(100, w.maxPct)}%` }}
                            />
                          </div>
                          {w.chapters.length > 0 && (
                            <div className="monitor-tags">
                              {w.chapters.map((ch) => (
                                <span key={ch} className="monitor-tag">
                                  {ch}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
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
                          onClick={() => openVisit(other.visitId, true)}
                        >
                          <div className="monitor-sibling-main">
                            <div className="monitor-visitor-head">
                              <span className="monitor-mono">
                                {other.path}
                              </span>
                              {other.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="monitor-badge"
                                  data-tag={tag}
                                >
                                  {TAG_LABELS[tag]}
                                </span>
                              ))}
                            </div>
                            <span className="monitor-sibling-sub">
                              停留 {formatDuration(other.durationSec)} · 阅读{" "}
                              {other.maxScrollPct}%
                              {other.watches.length > 0
                                ? ` · 视频 ${other.watches.length} 次`
                                : ""}
                            </span>
                          </div>
                          <div className="monitor-visitor-right">
                            <span className="monitor-mono monitor-muted">
                              {formatTime(other.ts)}
                            </span>
                            <span
                              className="monitor-visitor-chevron"
                              aria-hidden="true"
                            >
                              ›
                            </span>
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
