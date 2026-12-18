import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import {
  isMonitorCookieValid,
  isMonitorEnabled,
  MONITOR_COOKIE_NAME,
} from "@/lib/monitor-auth";
import { getVisitorDetail } from "@/lib/monitor-store";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "访客详情 | Monitor",
  robots: { index: false, follow: false },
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
  const d = new Date(ts + 8 * 3600 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  return `${y}-${m}-${day} ${hh}:${mm}:${ss}`;
}

export default async function VisitorDetailPage({
  params,
}: {
  params: Promise<{ ip: string }>;
}) {
  if (!isMonitorEnabled()) {
    notFound();
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(MONITOR_COOKIE_NAME)?.value;
  if (!isMonitorCookieValid(token)) {
    redirect("/monitor");
  }

  const { ip: rawIp } = await params;
  const ip = decodeURIComponent(rawIp);
  const detail = getVisitorDetail(ip);

  return (
    <main className="monitor-page" lang="zh-CN">
      <div className="monitor-detail-top">
        <Link href="/monitor" className="monitor-back-link">
          ← 返回监控总览
        </Link>
      </div>

      <header className="monitor-header">
        <div>
          <h1 className="monitor-mono">{detail.ip}</h1>
          {detail.summary && (
            <p className="monitor-subtitle">
              {detail.summary.device} · {detail.summary.browser}
              {detail.summary.referrer ? ` · 来源 ${detail.summary.referrer}` : ""}
            </p>
          )}
        </div>
      </header>

      {!detail.summary ? (
        <div className="monitor-row-card">
          <p className="monitor-empty">未找到该 IP 的访问记录。</p>
        </div>
      ) : (
        <>
          <section className="monitor-kpis" aria-label="访客概览">
            <div className="monitor-card">
              <span className="monitor-card-label">页面访问</span>
              <strong className="monitor-card-value">
                {detail.summary.pageViews}
              </strong>
              <span className="monitor-card-meta">
                总停留 {formatDuration(detail.summary.totalDurationSec)}
              </span>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">最深滚动阅读</span>
              <strong className="monitor-card-value">
                {detail.summary.maxScrollPct}%
              </strong>
              <span className="monitor-card-meta">
                访问页面：{detail.summary.pages.join(", ") || "-"}
              </span>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">视频点播</span>
              <strong className="monitor-card-value">
                {detail.summary.videoWatches}
              </strong>
              <span className="monitor-card-meta">
                累计观看 {formatDuration(detail.summary.totalWatchedSec)}
              </span>
            </div>
            <div className="monitor-card">
              <span className="monitor-card-label">最近活跃</span>
              <strong className="monitor-card-value monitor-card-value-sm">
                {formatTime(detail.summary.lastSeen).slice(5, 16)}
              </strong>
              <span className="monitor-card-meta">
                首次 {formatTime(detail.summary.firstSeen).slice(5, 16)}
              </span>
            </div>
          </section>

          <section className="monitor-section">
            <h2>视频观看记录 ({detail.watches.length})</h2>
            {detail.watches.length === 0 ? (
              <div className="monitor-row-card">
                <p className="monitor-empty">该访客暂未播放过演示视频。</p>
              </div>
            ) : (
              <div className="monitor-list">
                {detail.watches.map((w) => (
                  <div key={w.watchId} className="monitor-row-card">
                    <div className="monitor-row-head">
                      <strong>{w.videoTitle}</strong>
                      <span className="monitor-mono monitor-muted">
                        {formatTime(w.ts)}
                      </span>
                    </div>
                    <div className="monitor-row-sub">
                      实际观看 {formatDuration(w.watchedSec)} · 最高看到{" "}
                      {formatDuration(w.maxTimeSec)}（{w.maxPct}%）
                    </div>
                    <div className="monitor-progress-track" aria-hidden="true">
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

          <section className="monitor-section">
            <h2>页面访问记录 ({detail.visits.length})</h2>
            {detail.visits.length === 0 ? (
              <div className="monitor-row-card">
                <p className="monitor-empty">暂无页面访问记录。</p>
              </div>
            ) : (
              <div className="monitor-list">
                {detail.visits.map((r) => (
                  <div key={r.visitId} className="monitor-row-card">
                    <div className="monitor-row-head">
                      <strong className="monitor-mono">{r.path}</strong>
                      <span className="monitor-mono monitor-muted">
                        {formatTime(r.ts)}
                      </span>
                    </div>
                    <div className="monitor-row-sub">
                      停留 {formatDuration(r.durationSec)} · 滚动阅读{" "}
                      {r.maxScrollPct}%
                      {r.referrer ? ` · 来源 ${r.referrer}` : ""}
                    </div>
                    <div className="monitor-progress-track" aria-hidden="true">
                      <div
                        className="monitor-progress-fill"
                        style={{ width: `${Math.min(100, r.maxScrollPct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
