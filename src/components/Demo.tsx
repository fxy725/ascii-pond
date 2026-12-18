"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "./LanguageProvider";
import { sendTrackEvent } from "./AnalyticsTracker";
import { demoVideos, type DemoChapter, type DemoVideo } from "@/content/demo";

type DogeTimelinePreview = {
  chapters?: Array<{ seconds: number; title: string }>;
  highlight?: Array<{ time: number; text: string }>;
};

type DogePlayerInstance = {
  play?: () => boolean;
  pause?: () => boolean;
  seek?: (seconds: number) => boolean;
  destroy?: () => void;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  setTimelinePreview?: (preview: DogeTimelinePreview) => boolean;
  readonly video?: HTMLVideoElement | null;
};

type DogePlayerOptions = {
  container: HTMLElement;
  userId: number;
  vcode: string;
  autoPlay?: boolean;
  pic?: string;
  hasCover?: boolean;
  coverBlur?: boolean;
  highlight?: Array<{ time: number; text: string }>;
  lang?: string;
};

type DogePlayerConstructor = new (options: DogePlayerOptions) => DogePlayerInstance;

declare global {
  interface Window {
    DogePlayer?: DogePlayerConstructor;
  }
}

const DOGE_PLAYER_SCRIPT_URL = "https://player.dogecloud.com/js/loader";
let dogeSdkPromise: Promise<DogePlayerConstructor> | null = null;

function loadDogePlayerSdk(): Promise<DogePlayerConstructor> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("DogePlayer requires a browser environment."));
  }
  if (window.DogePlayer) {
    return Promise.resolve(window.DogePlayer);
  }
  if (dogeSdkPromise) {
    return dogeSdkPromise;
  }

  dogeSdkPromise = new Promise<DogePlayerConstructor>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${DOGE_PLAYER_SCRIPT_URL}"]`,
    );
    const onReady = () => {
      if (window.DogePlayer) {
        resolve(window.DogePlayer);
      } else {
        dogeSdkPromise = null;
        reject(new Error("DogePlayer failed to initialize."));
      }
    };
    const onError = () => {
      dogeSdkPromise = null;
      reject(new Error("Failed to load DogePlayer SDK."));
    };

    if (existing) {
      if (window.DogePlayer) {
        resolve(window.DogePlayer);
        return;
      }
      existing.addEventListener("load", onReady, { once: true });
      existing.addEventListener("error", onError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = DOGE_PLAYER_SCRIPT_URL;
    script.async = true;
    script.addEventListener("load", onReady, { once: true });
    script.addEventListener("error", onError, { once: true });
    document.head.appendChild(script);
  });

  return dogeSdkPromise;
}

function formatChapterTime(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function resolveChapterIndex(chapters: DemoChapter[], currentTime: number) {
  let index = 0;
  for (let i = 0; i < chapters.length; i += 1) {
    if (currentTime + 0.25 >= chapters[i].seconds) {
      index = i;
    } else {
      break;
    }
  }
  return index;
}

type DemoPlayerCardProps = {
  item: DemoVideo;
  chinese: boolean;
  registerPlayer: (id: string, instance: DogePlayerInstance | null) => void;
  onPlayStart: (id: string) => void;
};

function DemoPlayerCard({
  item,
  chinese,
  registerPlayer,
  onPlayStart,
}: DemoPlayerCardProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<DogePlayerInstance | null>(null);
  const readyRef = useRef(false);
  const pendingSeekRef = useRef<number | null>(null);
  const chineseRef = useRef(chinese);
  chineseRef.current = chinese;

  const [failed, setFailed] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [activeChapter, setActiveChapter] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const title = chinese ? item.title : item.englishTitle;

  const applyTimelineChapters = useCallback(
    (player: DogePlayerInstance | null, useChinese: boolean) => {
      if (!player || item.chapters.length === 0) return;
      try {
        player.setTimelinePreview?.({
          chapters: item.chapters.map((chapter) => ({
            seconds: chapter.seconds,
            title: useChinese ? chapter.title : chapter.englishTitle,
          })),
        });
      } catch {
        // Ignore if timeline controller is not ready yet.
      }
    },
    [item.chapters],
  );

  useEffect(() => {
    let cancelled = false;
    let pollTimer: number | null = null;
    let boundVideo: HTMLVideoElement | null = null;

    // Video watch analytics state for this player instance.
    let watchId = "";
    let watchedSec = 0;
    let maxTimeSec = 0;
    let durationSec = 0;
    let lastSampleTime: number | null = null;
    let lastFlushAt = 0;
    const viewedChapters = new Set<string>();
    const watchedSegments: Array<[number, number]> = [];

    const recordSegment = (fromSec: number, toSec: number) => {
      const start = Math.max(0, Math.round(fromSec));
      const end = Math.max(start, Math.round(toSec));
      const last = watchedSegments[watchedSegments.length - 1];
      if (last && start <= last[1] + 2 && end >= last[0] - 2) {
        last[0] = Math.min(last[0], start);
        last[1] = Math.max(last[1], end);
      } else {
        watchedSegments.push([start, end]);
      }
    };

    const ensureWatchId = () => {
      if (!watchId) {
        watchId =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `${item.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      }
      return watchId;
    };

    const flushVideoStats = (force = false) => {
      if (!watchId) return;
      const now = Date.now();
      if (!force && now - lastFlushAt < 8000) return;
      lastFlushAt = now;
      const maxPct =
        durationSec > 0
          ? Math.min(100, Math.round((maxTimeSec / durationSec) * 100))
          : 0;
      sendTrackEvent({
        type: "video",
        watchId,
        videoId: item.id,
        videoTitle: item.title,
        watchedSec: Math.round(watchedSec),
        maxTimeSec: Math.round(maxTimeSec),
        durationSec: Math.round(durationSec),
        maxPct,
        chapters: Array.from(viewedChapters),
        segments: watchedSegments.slice(0, 40),
      });
    };

    readyRef.current = false;
    setFailed(false);
    setIsPlaying(false);

    const syncActiveChapter = () => {
      const videoEl = instanceRef.current?.video;
      if (!videoEl || !Number.isFinite(videoEl.currentTime)) return;
      const t = videoEl.currentTime;
      const dur = Number.isFinite(videoEl.duration) ? videoEl.duration : 0;
      if (dur > 0) durationSec = dur;
      if (t > maxTimeSec) maxTimeSec = t;
      if (!videoEl.paused) {
        if (lastSampleTime !== null) {
          const delta = t - lastSampleTime;
          if (delta > 0 && delta <= 2.5) {
            watchedSec += delta;
            recordSegment(lastSampleTime, t);
          }
        }
        lastSampleTime = t;
      } else {
        lastSampleTime = null;
      }
      const next = resolveChapterIndex(item.chapters, t);
      if (watchId && item.chapters[next]) {
        viewedChapters.add(item.chapters[next].title);
      }
      setActiveChapter((prev) => (prev === next ? prev : next));
      flushVideoStats(false);
    };

    const bindVideoListener = () => {
      const videoEl = instanceRef.current?.video ?? null;
      if (videoEl === boundVideo) return;
      if (boundVideo) {
        boundVideo.removeEventListener("timeupdate", syncActiveChapter);
        boundVideo.removeEventListener("seeked", syncActiveChapter);
      }
      boundVideo = videoEl;
      if (boundVideo) {
        boundVideo.addEventListener("timeupdate", syncActiveChapter);
        boundVideo.addEventListener("seeked", syncActiveChapter);
      }
    };

    const mountPlayer = async () => {
      try {
        const DogePlayer = await loadDogePlayerSdk();
        if (cancelled || !hostRef.current) return;

        hostRef.current.innerHTML = "";
        const player = new DogePlayer({
          container: hostRef.current,
          userId: item.userId,
          vcode: item.vcode,
          autoPlay: false,
          pic: item.poster,
          hasCover: true,
          coverBlur: false,
          highlight: item.chapters
            .filter((chapter) => chapter.seconds > 0)
            .map((chapter) => ({
              time: chapter.seconds,
              text: chineseRef.current ? chapter.title : chapter.englishTitle,
            })),
          lang: "zh-cn",
        });

        instanceRef.current = player;
        registerPlayer(item.id, player);

        player.on?.("ready", () => {
          if (cancelled) return;
          readyRef.current = true;
          bindVideoListener();
          applyTimelineChapters(player, chineseRef.current);
          if (pendingSeekRef.current !== null) {
            const target = pendingSeekRef.current;
            pendingSeekRef.current = null;
            player.seek?.(target);
            player.play?.();
          }
        });

        player.on?.("play", () => {
          if (cancelled) return;
          setIsPlaying(true);
          onPlayStart(item.id);
          bindVideoListener();
          applyTimelineChapters(player, chineseRef.current);
          ensureWatchId();
          const videoEl = instanceRef.current?.video;
          if (videoEl && Number.isFinite(videoEl.currentTime)) {
            lastSampleTime = videoEl.currentTime;
            if (Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
              durationSec = videoEl.duration;
            }
            const chIdx = resolveChapterIndex(item.chapters, videoEl.currentTime);
            if (item.chapters[chIdx]) {
              viewedChapters.add(item.chapters[chIdx].title);
            }
          }
          flushVideoStats(true);
          if (pollTimer === null) {
            pollTimer = window.setInterval(() => {
              bindVideoListener();
              syncActiveChapter();
            }, 500);
          }
        });

        player.on?.("pause", () => {
          if (cancelled) return;
          setIsPlaying(false);
          lastSampleTime = null;
          flushVideoStats(true);
          if (pollTimer !== null) {
            window.clearInterval(pollTimer);
            pollTimer = null;
          }
        });

        player.on?.("ended", () => {
          if (cancelled) return;
          setIsPlaying(false);
          if (durationSec > 0) maxTimeSec = durationSec;
          lastSampleTime = null;
          flushVideoStats(true);
          if (pollTimer !== null) {
            window.clearInterval(pollTimer);
            pollTimer = null;
          }
        });

        player.on?.("seeked", (rawTime) => {
          if (cancelled) return;
          if (typeof rawTime === "number" && Number.isFinite(rawTime)) {
            setActiveChapter(resolveChapterIndex(item.chapters, rawTime));
          } else {
            syncActiveChapter();
          }
        });
      } catch {
        if (!cancelled) {
          setFailed(true);
        }
      }
    };

    const onPageHide = () => flushVideoStats(true);
    window.addEventListener("pagehide", onPageHide);

    void mountPlayer();

    return () => {
      cancelled = true;
      readyRef.current = false;
      window.removeEventListener("pagehide", onPageHide);
      flushVideoStats(true);
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
      if (boundVideo) {
        boundVideo.removeEventListener("timeupdate", syncActiveChapter);
        boundVideo.removeEventListener("seeked", syncActiveChapter);
        boundVideo = null;
      }
      registerPlayer(item.id, null);
      if (instanceRef.current) {
        try {
          instanceRef.current.destroy?.();
        } catch {
          // Ignore teardown errors from third-party player instances.
        }
        instanceRef.current = null;
      }
      if (hostRef.current) {
        hostRef.current.innerHTML = "";
      }
    };
  }, [
    applyTimelineChapters,
    item.chapters,
    item.id,
    item.poster,
    item.userId,
    item.vcode,
    onPlayStart,
    registerPlayer,
    reloadNonce,
  ]);

  // Keep player-internal chapter titles synced when toggling language.
  useEffect(() => {
    if (readyRef.current && instanceRef.current) {
      applyTimelineChapters(instanceRef.current, chinese);
    }
  }, [applyTimelineChapters, chinese]);

  const handleSelectChapter = useCallback(
    (index: number, seconds: number) => {
      setActiveChapter(index);
      onPlayStart(item.id);
      const player = instanceRef.current;
      if (!player || !readyRef.current) {
        pendingSeekRef.current = seconds;
        return;
      }
      player.seek?.(seconds);
      player.play?.();
    },
    [item.id, onPlayStart],
  );

  return (
    <section
      id={item.id}
      className="demo-item"
      aria-labelledby={`demo-title-${item.id}`}
    >
      <div className="demo-primary">
        <div className="demo-header">
          <h2 id={`demo-title-${item.id}`} className="sr-only">
            {title}
          </h2>
          <img
            src={item.logo.src}
            alt={title}
            width={item.logo.width}
            height={item.logo.height}
            className={
              item.logo.pixelated ? "demo-logo demo-logo-pixel" : "demo-logo"
            }
            decoding="async"
          />
        </div>
        <div className="demo-video-anchor">
          <div className="demo-player" role="region" aria-label={title}>
            <div className="demo-screen">
              <div
                ref={hostRef}
                className="demo-doge-host"
                data-vcode={item.vcode}
              />
              {failed && (
                <div className="demo-error localized-chinese" role="alert">
                  <p>
                    {chinese
                      ? "播放器加载失败，请重试。"
                      : "Player failed to load. Please retry."}
                  </p>
                  <button
                    type="button"
                    className="demo-retry"
                    onClick={() => setReloadNonce((n) => n + 1)}
                  >
                    {chinese ? "重新加载" : "Retry"}
                  </button>
                </div>
              )}
            </div>
          </div>

          <aside
            className="demo-chapters"
            aria-label={chinese ? `${title}章节` : `${title} chapters`}
          >
            <div className="demo-chapters-head">
              <span className="demo-chapters-title">
                {chinese ? "章节" : "Chapters"}
              </span>
              <span className="demo-chapters-count">
                ({activeChapter + 1}/{item.chapters.length})
              </span>
            </div>
            <ol className="demo-chapters-list">
              {item.chapters.map((chapter, index) => {
                const active = index === activeChapter;
                return (
                  <li key={`${item.id}-ch-${chapter.seconds}`}>
                    <button
                      type="button"
                      className="demo-chapter-button"
                      data-active={active ? "true" : "false"}
                      data-playing={active && isPlaying ? "true" : "false"}
                      aria-current={active ? "true" : undefined}
                      onClick={() =>
                        handleSelectChapter(index, chapter.seconds)
                      }
                    >
                      <span className="demo-chapter-main">
                        {active && (
                          <span className="demo-chapter-eq" aria-hidden="true">
                            <i />
                            <i />
                            <i />
                          </span>
                        )}
                        <span className="demo-chapter-name">
                          {chinese ? chapter.title : chapter.englishTitle}
                        </span>
                      </span>
                      <span className="demo-chapter-time">
                        {formatChapterTime(chapter.seconds)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </aside>
        </div>
      </div>
    </section>
  );
}

export default function Demo() {
  const { chinese } = useLanguage();
  const playersRef = useRef<Map<string, DogePlayerInstance>>(new Map());

  const registerPlayer = useCallback(
    (id: string, instance: DogePlayerInstance | null) => {
      if (instance) playersRef.current.set(id, instance);
      else playersRef.current.delete(id);
    },
    [],
  );

  const pauseOthers = useCallback((activeId: string) => {
    playersRef.current.forEach((player, id) => {
      if (id !== activeId) {
        try {
          player.pause?.();
        } catch {
          // Ignore if the other player is not ready yet.
        }
      }
    });
  }, []);

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const target = document.getElementById(hash);
    if (!target) return;
    const frame = window.requestAnimationFrame(() => {
      target.scrollIntoView({ behavior: "auto", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  if (demoVideos.length === 0) {
    return (
      <main className="demo-page" lang={chinese ? "zh-CN" : "en"}>
        <h1 className="sr-only">{chinese ? "演示" : "Demo"}</h1>
        <div
          className="demo-player"
          role="region"
          aria-label={chinese ? "视频播放器" : "Video player"}
        >
          <div className="demo-screen">
            <p className="demo-empty localized-chinese">
              {chinese ? "游戏 Demo，敬请期待。" : "Game demos coming soon."}
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="demo-page" lang={chinese ? "zh-CN" : "en"}>
      <h1 className="sr-only">{chinese ? "演示" : "Demo"}</h1>
      <div className="demo-list">
        {demoVideos.map((item) => (
          <DemoPlayerCard
            key={item.id}
            item={item}
            chinese={chinese}
            registerPlayer={registerPlayer}
            onPlayStart={pauseOthers}
          />
        ))}
      </div>
    </main>
  );
}
