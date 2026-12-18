"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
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

export default function MonitorDashboard({
  initialAuthenticated,
}: {
  initialAuthenticated: boolean;
}) {
  const [authed, setAuthed] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [range, setRange] = useState<"7" | "30" | "all">("30");
  const [includeBots, setIncludeBots] = useState(false);
  const [stats, setStats] = useState<MonitorStatsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [ipQuery, setIpQuery] = useState("");
  const [logTab, setLogTab] = useState<"visitors" | "watches" | "visits">(
    "visitors",
  );

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await fetch(
        `/api/monitor/stats?days=${range}&bots=${includeBots ? "1" : "0"}`,
        { cache: "no-store" },
      );
      if (res.status === 401) {
        setAuthed(false);
        setStats(null);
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
      setLoading(false);
    }
  }, [range, includeBots]);

  useEffect(() => {
    if (authed) {
      void fetchStats();
    }
  }, [authed, fetchStats]);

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
    setAuthed(false);
    setStats(null);
  };

  const filteredVisitors = useMemo(() => {
    if (!stats) return [];
    const q = ipQuery.trim().toLowerCase();
    if (!q) return stats.visitors;
    return stats.visitors.filter(
      (v) =>
        v.ip.toLowerCase().includes(q) ||
        v.pages.some((p) => p.toLowerCase().includes(q)) ||
        v.videos.some((vid) => vid.videoTitle.toLowerCase().includes(q)),
    );
  }, [stats, ipQuery]);

  const filteredWatches = useMemo(() => {
    if (!stats) return [];
    const q = ipQuery.trim().toLowerCase();
    if (!q) return stats.recentWatches;
    return stats.recentWatches.filter(
      (w) =>
        w.ip.toLowerCase().includes(q) ||
        w.videoTitle.toLowerCase().includes(q) ||
        w.chapters.some((c) => c.toLowerCase().includes(q)),
    );
  }, [stats, ipQuery]);

  const filteredVisits = useMemo(() => {
    if (!stats) return [];
    const q = ipQuery.trim().toLowerCase();
    if (!q) return stats.recentVisits;
    return stats.recentVisits.filter(
      (r) =>
        r.ip.toLowerCase().includes(q) ||
        r.path.toLowerCase().includes(q) ||
        r.referrer.toLowerCase().includes(q),
    );
  }, [stats, ipQuery]);

  const maxDailyPv = useMemo(() => {
    if (!stats) return 1;
    return Math.max(1, ...stats.daily.map((d) => d.pageViews));
  }, [stats]);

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
            {stats
              ? `更新于 ${formatTime(stats.generatedAt)} · 当前设备已自动排除统计`
              : "正在加载数据…"}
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
            data-loading={loading}
            onClick={() => void fetchStats()}
            disabled={loading}
            aria-busy={loading}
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
              <span className="monitor-card-label">独立访客 IP</span>
              <strong className="monitor-card-value">
                {stats.summary.uniqueIps}
              </strong>
              <span className="monitor-card-meta">
                视频观看 IP：{stats.summary.uniqueVideoIps}
              </span>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">页面访问 (PV)</span>
              <strong className="monitor-card-value">
                {stats.summary.totalPageViews}
              </strong>
              <span className="monitor-card-meta">
                平均停留 {formatDuration(stats.summary.avgDurationSec)} · 平均阅读{" "}
                {stats.summary.avgScrollPct}%
              </span>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">视频点播次数</span>
              <strong className="monitor-card-value">
                {stats.summary.totalVideoWatches}
              </strong>
              <span className="monitor-card-meta">
                覆盖 {stats.videos.length} 部演示视频
              </span>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">累计视频观看时长</span>
              <strong className="monitor-card-value">
                {formatDuration(stats.summary.totalWatchedSec)}
              </strong>
              <span className="monitor-card-meta">真实播放累计秒数</span>
            </div>
          </section>

          <section className="monitor-section">
            <h2>近 14 天访问趋势</h2>
            <div className="monitor-trend">
              {stats.daily.map((d) => {
                const heightPct = Math.max(
                  4,
                  Math.round((d.pageViews / maxDailyPv) * 100),
                );
                return (
                  <div
                    key={d.date}
                    className="monitor-trend-col"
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
                    <span className="monitor-trend-day">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="monitor-grid-2">
            <section className="monitor-section">
              <h2>视频观看统计</h2>
              {stats.videos.length === 0 ? (
                <p className="monitor-empty">暂无视频观看记录。</p>
              ) : (
                <div className="monitor-list">
                  {stats.videos.map((v) => (
                    <div key={v.videoId} className="monitor-row-card">
                      <div className="monitor-row-head">
                        <strong>{v.videoTitle}</strong>
                        <span className="monitor-mono">
                          {v.watches} 次 · {v.uniqueIps} IP
                        </span>
                      </div>
                      <div className="monitor-row-sub">
                        累计观看 {formatDuration(v.totalWatchedSec)} · 平均看到{" "}
                        {v.avgMaxPct}%
                      </div>
                      {v.topChapters.length > 0 && (
                        <div className="monitor-tags">
                          {v.topChapters.map((ch) => (
                            <span key={ch.title} className="monitor-tag">
                              {ch.title} ({ch.count})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="monitor-section">
              <h2>页面阅读统计</h2>
              {stats.pages.length === 0 ? (
                <p className="monitor-empty">暂无页面访问记录。</p>
              ) : (
                <div className="monitor-table-wrap">
                  <table className="monitor-table">
                    <thead>
                      <tr>
                        <th>页面</th>
                        <th>PV</th>
                        <th>IP</th>
                        <th>平均停留</th>
                        <th>平均阅读</th>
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
          </div>

          <section className="monitor-section">
            <div className="monitor-section-bar">
              <div className="monitor-seg" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={logTab === "visitors"}
                  className="monitor-seg-btn"
                  data-active={logTab === "visitors"}
                  onClick={() => setLogTab("visitors")}
                >
                  访客 IP 汇总 ({stats.visitors.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={logTab === "watches"}
                  className="monitor-seg-btn"
                  data-active={logTab === "watches"}
                  onClick={() => setLogTab("watches")}
                >
                  视频观看明细 ({stats.recentWatches.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={logTab === "visits"}
                  className="monitor-seg-btn"
                  data-active={logTab === "visits"}
                  onClick={() => setLogTab("visits")}
                >
                  页面访问明细 ({stats.recentVisits.length})
                </button>
              </div>
              <input
                type="search"
                value={ipQuery}
                onChange={(e) => setIpQuery(e.target.value)}
                placeholder="筛选 IP / 页面 / 视频…"
                className="monitor-search"
              />
            </div>

            <div className="monitor-table-wrap monitor-tab-panel">
              {logTab === "visitors" &&
                (filteredVisitors.length === 0 ? (
                  <p className="monitor-empty">暂无匹配的访客 IP。</p>
                ) : (
                  <table className="monitor-table">
                    <thead>
                      <tr>
                        <th>IP</th>
                        <th>最近访问</th>
                        <th>设备</th>
                        <th>访问页面 / 停留 / 阅读</th>
                        <th>观看过的视频</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredVisitors.map((v) => (
                        <tr key={v.ip}>
                          <td className="monitor-mono">{v.ip}</td>
                          <td className="monitor-mono">
                            {formatTime(v.lastSeen)}
                          </td>
                          <td>
                            {v.device} · {v.browser}
                          </td>
                          <td>
                            <div className="monitor-cell-main">
                              {v.pages.join(", ") || "-"}
                            </div>
                            <div className="monitor-cell-sub">
                              {v.pageViews} 次 · 停留{" "}
                              {formatDuration(v.totalDurationSec)} · 最深阅读{" "}
                              {v.maxScrollPct}%
                            </div>
                          </td>
                          <td>
                            {v.videos.length === 0 ? (
                              <span className="monitor-muted">未观看</span>
                            ) : (
                              v.videos.map((vid) => (
                                <div
                                  key={vid.videoId}
                                  className="monitor-cell-sub"
                                >
                                  <strong>{vid.videoTitle}</strong>：看{" "}
                                  {formatDuration(vid.watchedSec)}（最高{" "}
                                  {vid.maxPct}%）
                                </div>
                              ))
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}

              {logTab === "watches" &&
                (filteredWatches.length === 0 ? (
                  <p className="monitor-empty">暂无视频观看记录。</p>
                ) : (
                  <table className="monitor-table">
                    <thead>
                      <tr>
                        <th>时间</th>
                        <th>IP</th>
                        <th>视频</th>
                        <th>观看时长</th>
                        <th>最高进度</th>
                        <th>浏览章节</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredWatches.map((w) => (
                        <tr key={w.watchId}>
                          <td className="monitor-mono">{formatTime(w.ts)}</td>
                          <td className="monitor-mono">{w.ip}</td>
                          <td>{w.videoTitle}</td>
                          <td className="monitor-mono">
                            {formatDuration(w.watchedSec)}
                          </td>
                          <td className="monitor-mono">
                            {formatDuration(w.maxTimeSec)} ({w.maxPct}%)
                          </td>
                          <td>
                            {w.chapters.length > 0
                              ? w.chapters.join(" / ")
                              : "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}

              {logTab === "visits" &&
                (filteredVisits.length === 0 ? (
                  <p className="monitor-empty">暂无页面访问记录。</p>
                ) : (
                  <table className="monitor-table">
                    <thead>
                      <tr>
                        <th>时间</th>
                        <th>IP</th>
                        <th>页面</th>
                        <th>停留时长</th>
                        <th>阅读深度</th>
                        <th>设备 / 来源</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredVisits.map((r) => (
                        <tr key={r.visitId}>
                          <td className="monitor-mono">{formatTime(r.ts)}</td>
                          <td className="monitor-mono">{r.ip}</td>
                          <td className="monitor-mono">{r.path}</td>
                          <td className="monitor-mono">
                            {formatDuration(r.durationSec)}
                          </td>
                          <td className="monitor-mono">{r.maxScrollPct}%</td>
                          <td>
                            {r.device} · {r.browser}
                            {r.referrer ? ` · ${r.referrer}` : ""}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
