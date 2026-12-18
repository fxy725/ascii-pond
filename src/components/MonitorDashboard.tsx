"use client";

import Link from "next/link";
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

function formatTrendMonthLabel(dates: string[]): string {
  if (dates.length === 0) return "";
  const first = dates[0];
  const last = dates[dates.length - 1];
  const [y1, m1] = first.split("-");
  const [y2, m2] = last.split("-");
  const n1 = Number(m1);
  const n2 = Number(m2);
  if (y1 === y2 && n1 === n2) return `${y1}年${n1}月`;
  if (y1 === y2) return `${y1}年${n1}月–${n2}月`;
  return `${y1}年${n1}月–${y2}年${n2}月`;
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
  const [manualRefreshing, setManualRefreshing] = useState(false);
  const [loadError, setLoadError] = useState("");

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
    if (authed) {
      void fetchStats(false);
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

  const maxDailyPv = useMemo(() => {
    if (!stats) return 1;
    return Math.max(1, ...stats.daily.map((d) => d.pageViews));
  }, [stats]);

  const trendMonthLabel = useMemo(() => {
    if (!stats) return "";
    return formatTrendMonthLabel(stats.daily.map((d) => d.date));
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
            {stats ? `更新于 ${formatTime(stats.generatedAt)}` : "正在加载数据…"}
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
            <div className="monitor-trend-card">
              <div className="monitor-trend-meta">
                <span>{trendMonthLabel}</span>
                <span className="monitor-muted">单位：日</span>
              </div>
              <div className="monitor-trend">
                {stats.daily.map((d) => {
                  const heightPct = Math.max(
                    4,
                    Math.round((d.pageViews / maxDailyPv) * 100),
                  );
                  const dayNum = Number(d.date.slice(8));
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
                      <span className="monitor-trend-day">{dayNum}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <div className="monitor-grid-2">
            <section className="monitor-section">
              <h2>视频观看统计</h2>
              {stats.videos.length === 0 ? (
                <div className="monitor-row-card">
                  <p className="monitor-empty">暂无视频观看记录。</p>
                </div>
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
                <div className="monitor-row-card">
                  <p className="monitor-empty">暂无页面访问记录。</p>
                </div>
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
            <h2>访问列表 ({stats.visitors.length})</h2>
            <div className="monitor-visitor-list">
              {stats.visitors.length === 0 ? (
                <p className="monitor-empty">暂无访客记录。</p>
              ) : (
                stats.visitors.map((v) => (
                  <Link
                    key={v.ip}
                    href={`/monitor/${encodeURIComponent(v.ip)}`}
                    className="monitor-visitor-row"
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
                          访问 {v.pageViews} 次 · 停留{" "}
                          {formatDuration(v.totalDurationSec)} · 滚动{" "}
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
                      <span className="monitor-visitor-chevron" aria-hidden="true">
                        ›
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
