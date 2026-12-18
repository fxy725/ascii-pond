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
import type { MonitorStatsPayload } from "@/lib/monitor-store";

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
  const [includeBots, setIncludeBots] = useState(false);
  const [stats, setStats] = useState<MonitorStatsPayload | null>(initialStats);
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [selectedIp, setSelectedIp] = useState<string | null>(null);

  const skipInitialFetchRef = useRef(Boolean(initialAuthenticated && initialStats));

  const fetchStats = useCallback(
    async (manual = false) => {
      if (manual) setManualRefreshing(true);
      setLoadError("");
      const startedAt = Date.now();
      try {
        const res = await fetch(
          `/api/monitor/stats?days=${range}&bots=${includeBots ? "1" : "0"}`,
          { cache: "no-store" },
        );
        if (res.status === 401) {
          setAuthed(false);
          setStats(null);
          setSelectedIp(null);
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
          const remain = Math.max(0, 380 - elapsed);
          window.setTimeout(() => setManualRefreshing(false), remain);
        }
      }
    },
    [range, includeBots],
  );

  useEffect(() => {
    if (!authed) return;
    if (skipInitialFetchRef.current) {
      skipInitialFetchRef.current = false;
      return;
    }
    void fetchStats(false);
  }, [authed, fetchStats]);

  // Sync ?ip=... query param & browser back/forward without unmounting or losing scroll.
  useEffect(() => {
    const readFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      setSelectedIp(params.get("ip"));
    };
    readFromUrl();
    window.addEventListener("popstate", readFromUrl);
    return () => window.removeEventListener("popstate", readFromUrl);
  }, []);

  const openVisitor = useCallback((ip: string) => {
    setSelectedIp(ip);
    const url = `/monitor?ip=${encodeURIComponent(ip)}`;
    window.history.pushState({ monitorIp: ip }, "", url);
  }, []);

  const closeVisitor = useCallback(() => {
    setSelectedIp(null);
    if (window.location.search) {
      window.history.replaceState(null, "", "/monitor");
    }
  }, []);

  useEffect(() => {
    if (!selectedIp) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeVisitor();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedIp, closeVisitor]);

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
    setSelectedIp(null);
    setAuthed(false);
    setStats(null);
  };

  const maxDailyPv = useMemo(() => {
    if (!stats) return 1;
    return Math.max(1, ...stats.daily.map((d) => d.pageViews));
  }, [stats]);

  const trendMonthLabel = useMemo(() => {
    if (!stats) return "";
    return formatTrendMonthLabel(stats.daily.map((d) => d.date));
  }, [stats]);

  const activeVisitor = useMemo(() => {
    if (!selectedIp || !stats) return null;
    const summary = stats.visitors.find((v) => v.ip === selectedIp) ?? null;
    const visits = stats.recentVisits.filter((r) => r.ip === selectedIp);
    const watches = stats.recentWatches.filter((w) => w.ip === selectedIp);
    return { ip: selectedIp, summary, visits, watches };
  }, [selectedIp, stats]);

  if (!authed) {
    return (
      <main className="monitor-page monitor-gate-wrap" lang="zh-CN">
        <form className="monitor-gate" onSubmit={(e) => void handleLogin(e)}>
          <h1>站点监控</h1>
          <p>请输入管理员口令以查看访问与视频统计。</p>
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
          <label className="monitor-check">
            <input
              type="checkbox"
              checked={includeBots}
              onChange={(e) => setIncludeBots(e.target.checked)}
            />
            <span>含爬虫</span>
          </label>
          <button
            type="button"
            className="monitor-btn monitor-btn-refresh"
            data-loading={manualRefreshing}
            onClick={() => void fetchStats(true)}
            disabled={manualRefreshing}
            aria-busy={manualRefreshing}
          >
            <svg
              className="monitor-refresh-icon"
              width="13"
              height="13"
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
            <span>刷新</span>
          </button>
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
              <strong className="monitor-card-value">
                {stats.summary.uniqueIps}
              </strong>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">页面访问</span>
              <strong className="monitor-card-value">
                {stats.summary.totalPageViews}
              </strong>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">视频播放</span>
              <strong className="monitor-card-value">
                {stats.summary.totalVideoWatches}
              </strong>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">观看时长</span>
              <strong className="monitor-card-value">
                {formatDuration(stats.summary.totalWatchedSec)}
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
                {stats.daily.map((d, index) => {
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
                      title={`${d.date} · PV ${d.pageViews} · IP ${d.uniqueIps} · 视频 ${d.videoWatches}`}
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

          <div className="monitor-grid-2">
            <section className="monitor-section">
              <h2>页面</h2>
              {stats.pages.length === 0 ? (
                <div className="monitor-row-card">
                  <p className="monitor-empty">暂无访问记录</p>
                </div>
              ) : (
                <div className="monitor-table-wrap">
                  <table className="monitor-table">
                    <thead>
                      <tr>
                        <th>路由</th>
                        <th>访问</th>
                        <th>访客</th>
                        <th>停留</th>
                        <th>阅读</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.pages.map((p) => (
                        <tr key={p.path}>
                          <td className="monitor-mono">{p.path}</td>
                          <td className="monitor-mono">{p.views}</td>
                          <td className="monitor-mono">{p.uniqueIps}</td>
                          <td className="monitor-mono">
                            {formatDuration(p.avgDurationSec)}
                          </td>
                          <td className="monitor-mono">{p.avgScrollPct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="monitor-section">
              <h2>视频</h2>
              {stats.videos.length === 0 ? (
                <div className="monitor-row-card">
                  <p className="monitor-empty">暂无播放记录</p>
                </div>
              ) : (
                <div className="monitor-list">
                  {stats.videos.map((v) => (
                    <div key={v.videoId} className="monitor-row-card">
                      <div className="monitor-row-head">
                        <strong>{v.videoTitle}</strong>
                        <span className="monitor-mono monitor-muted">
                          {v.watches} 次 · {v.uniqueIps} 人
                        </span>
                      </div>
                      <div className="monitor-row-sub">
                        时长 {formatDuration(v.totalWatchedSec)} · 平均进度{" "}
                        {v.avgMaxPct}%
                      </div>
                      <div className="monitor-progress-track" aria-hidden="true">
                        <div
                          className="monitor-progress-fill"
                          style={{ width: `${Math.min(100, v.avgMaxPct)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="monitor-section">
            <h2>访客 ({stats.visitors.length})</h2>
            <div className="monitor-visitor-list">
              {stats.visitors.length === 0 ? (
                <p className="monitor-empty">暂无访客记录</p>
              ) : (
                stats.visitors.map((v) => (
                  <button
                    key={v.ip}
                    type="button"
                    className="monitor-visitor-row"
                    onClick={() => openVisitor(v.ip)}
                  >
                    <div className="monitor-visitor-main">
                      <div className="monitor-visitor-head">
                        <span className="monitor-mono monitor-visitor-ip">
                          {v.ip}
                        </span>
                        <span className="monitor-visitor-device">
                          {v.device} · {v.browser}
                        </span>
                      </div>
                      <div className="monitor-visitor-meta">
                        <span>
                          {v.pageViews} 次访问 · 停留{" "}
                          {formatDuration(v.totalDurationSec)} · 阅读{" "}
                          {v.maxScrollPct}%
                        </span>
                        {v.videoWatches > 0 && (
                          <span>
                            {" "}
                            · 视频 {v.videoWatches} 次（
                            {formatDuration(v.totalWatchedSec)}）
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="monitor-visitor-right">
                      <span className="monitor-mono monitor-muted">
                        {formatTime(v.lastSeen)}
                      </span>
                      <span
                        className="monitor-visitor-chevron"
                        aria-hidden="true"
                      >
                        ›
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </section>
        </>
      )}

      <AnimatePresence>
        {activeVisitor && (
          <motion.div
            key="monitor-drawer-backdrop"
            className="monitor-drawer-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            onClick={closeVisitor}
          >
            <motion.aside
              key={activeVisitor.ip}
              role="dialog"
              aria-modal="true"
              aria-label={`访客详情 ${activeVisitor.ip}`}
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
                <div>
                  <h2 className="monitor-mono">{activeVisitor.ip}</h2>
                  {activeVisitor.summary && (
                    <p className="monitor-drawer-sub">
                      {activeVisitor.summary.device} ·{" "}
                      {activeVisitor.summary.browser}
                      {activeVisitor.summary.referrer
                        ? ` · ${activeVisitor.summary.referrer}`
                        : ""}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  className="monitor-drawer-close"
                  onClick={closeVisitor}
                  aria-label="关闭详情"
                >
                  ×
                </button>
              </div>

              <div className="monitor-drawer-body">
                {activeVisitor.summary ? (
                  <>
                    <div className="monitor-drawer-stats">
                      <div>
                        <span>访问</span>
                        <strong>{activeVisitor.summary.pageViews}</strong>
                      </div>
                      <div>
                        <span>停留</span>
                        <strong>
                          {formatDuration(activeVisitor.summary.totalDurationSec)}
                        </strong>
                      </div>
                      <div>
                        <span>最深阅读</span>
                        <strong>{activeVisitor.summary.maxScrollPct}%</strong>
                      </div>
                      <div>
                        <span>观看视频</span>
                        <strong>
                          {formatDuration(activeVisitor.summary.totalWatchedSec)}
                        </strong>
                      </div>
                    </div>

                    <section className="monitor-drawer-section">
                      <h3>视频观看 ({activeVisitor.watches.length})</h3>
                      {activeVisitor.watches.length === 0 ? (
                        <p className="monitor-drawer-empty">未播放视频</p>
                      ) : (
                        <div className="monitor-list">
                          {activeVisitor.watches.map((w) => (
                            <div key={w.watchId} className="monitor-row-card">
                              <div className="monitor-row-head">
                                <strong>{w.videoTitle}</strong>
                                <span className="monitor-mono monitor-muted">
                                  {formatTime(w.ts)}
                                </span>
                              </div>
                              <div className="monitor-row-sub">
                                观看 {formatDuration(w.watchedSec)} · 最高看到{" "}
                                {formatDuration(w.maxTimeSec)}（{w.maxPct}%）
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
                      )}
                    </section>

                    <section className="monitor-drawer-section">
                      <h3>页面浏览 ({activeVisitor.visits.length})</h3>
                      {activeVisitor.visits.length === 0 ? (
                        <p className="monitor-drawer-empty">暂无记录</p>
                      ) : (
                        <div className="monitor-list">
                          {activeVisitor.visits.map((r) => (
                            <div key={r.visitId} className="monitor-row-card">
                              <div className="monitor-row-head">
                                <strong className="monitor-mono">
                                  {r.path}
                                </strong>
                                <span className="monitor-mono monitor-muted">
                                  {formatTime(r.ts)}
                                </span>
                              </div>
                              <div className="monitor-row-sub">
                                停留 {formatDuration(r.durationSec)} · 滚动阅读{" "}
                                {r.maxScrollPct}%
                              </div>
                              <div
                                className="monitor-progress-track"
                                aria-hidden="true"
                              >
                                <div
                                  className="monitor-progress-fill"
                                  style={{
                                    width: `${Math.min(100, r.maxScrollPct)}%`,
                                  }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </section>
                  </>
                ) : (
                  <p className="monitor-drawer-empty">
                    当前时间范围内无该 IP 记录
                  </p>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
