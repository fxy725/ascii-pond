"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function sendTrackEvent(payload: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  const body = JSON.stringify(payload);
  try {
    if (typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/track", blob)) return;
    }
    void fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    });
  } catch {
    // Ignore tracking failures silently.
  }
}

function getScrollPct(): number {
  const doc = document.documentElement;
  const scrollable = doc.scrollHeight - window.innerHeight;
  if (scrollable <= 24) return 100;
  const pct = ((window.scrollY + window.innerHeight) / doc.scrollHeight) * 100;
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export default function AnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/monitor")) return;

    const visitId = createId();
    const referrer =
      document.referrer && !document.referrer.startsWith(window.location.origin)
        ? document.referrer
        : "";

    let visibleStart = document.visibilityState === "visible" ? Date.now() : 0;
    let accumulatedMs = 0;
    let maxScrollPct = getScrollPct();

    const getDurationSec = () => {
      const extra = visibleStart > 0 ? Date.now() - visibleStart : 0;
      return Math.max(0, Math.round((accumulatedMs + extra) / 1000));
    };

    const flush = () => {
      maxScrollPct = Math.max(maxScrollPct, getScrollPct());
      sendTrackEvent({
        type: "page",
        visitId,
        path: pathname,
        referrer,
        durationSec: getDurationSec(),
        maxScrollPct,
      });
    };

    // Initial pageview report
    flush();

    const onScroll = () => {
      const next = getScrollPct();
      if (next > maxScrollPct) maxScrollPct = next;
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        if (visibleStart > 0) {
          accumulatedMs += Date.now() - visibleStart;
          visibleStart = 0;
        }
        flush();
      } else if (visibleStart === 0) {
        visibleStart = Date.now();
      }
    };

    const onPageHide = () => {
      if (visibleStart > 0) {
        accumulatedMs += Date.now() - visibleStart;
        visibleStart = 0;
      }
      flush();
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
      if (visibleStart > 0) {
        accumulatedMs += Date.now() - visibleStart;
        visibleStart = 0;
      }
      flush();
    };
  }, [pathname]);

  return null;
}
