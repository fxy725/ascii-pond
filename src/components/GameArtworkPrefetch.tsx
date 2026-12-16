"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

type Connection = { saveData?: boolean; effectiveType?: string };
type ArtworkRequest = ReturnType<
  typeof import("@/lib/game-artwork-queue").getArtworkQueue
>[number];

function canPrefetch() {
  const connection = (navigator as Navigator & { connection?: Connection })
    .connection;
  return (
    document.visibilityState === "visible" &&
    !connection?.saveData &&
    !["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "")
  );
}

export default function GameArtworkPrefetch() {
  const pathname = usePathname();
  const warmed = useRef(new Set<string>());

  useEffect(() => {
    if (pathname === "/about") return;

    let disposed = false;
    let started = false;
    let delay: number | undefined;
    let cancelIdle: (() => void) | undefined;
    let active: HTMLImageElement | undefined;
    let queue: ArtworkRequest[] = [];
    let index = 0;

    function schedule() {
      if (
        disposed ||
        active ||
        cancelIdle ||
        !canPrefetch() ||
        index >= queue.length
      )
        return;
      if (typeof window.requestIdleCallback === "function") {
        const id = window.requestIdleCallback(loadNext);
        cancelIdle = () => window.cancelIdleCallback(id);
      } else {
        const id = window.setTimeout(loadNext, 200);
        cancelIdle = () => window.clearTimeout(id);
      }
    }

    function loadNext() {
      cancelIdle = undefined;
      if (disposed || !canPrefetch()) return;

      // Match the slot and density the actual card will use.
      const viewport = `${window.innerWidth}:${window.devicePixelRatio}`;
      while (index < queue.length) {
        const asset = queue[index];
        const key = `${viewport}:${asset.src}`;
        if (warmed.current.has(key)) {
          index++;
          continue;
        }

        const image = new window.Image();
        active = image;
        image.fetchPriority = "low";
        image.decoding = "async";
        function finish(success: boolean) {
          if (active !== image) return;
          active = undefined;
          if (success) warmed.current.add(key);
          index++;
          schedule();
        }
        image.onload = () => finish(true);
        image.onerror = () => finish(false);
        if (asset.srcSet) {
          image.sizes = asset.sizes ?? "";
          image.srcset = asset.srcSet;
        } else {
          image.src = asset.src;
        }
        return;
      }
    }

    function stopPending() {
      cancelIdle?.();
      cancelIdle = undefined;
      if (active) {
        active.onload = null;
        active.onerror = null;
        active.removeAttribute("srcset");
        active.removeAttribute("src");
        active = undefined;
      }
    }

    function start() {
      if (
        started ||
        delay !== undefined ||
        document.readyState !== "complete" ||
        !canPrefetch()
      )
        return;
      // Give the foreground page a head start after both full and client-side navigation.
      delay = window.setTimeout(async () => {
        delay = undefined;
        if (disposed || !canPrefetch()) return;
        started = true;
        try {
          const { getArtworkQueue } = await import("@/lib/game-artwork-queue");
          if (disposed) return;
          queue = getArtworkQueue();
          schedule();
        } catch {
          // The About page loads its own images if prefetching is unavailable.
        }
      }, 750);
    }

    function onVisibility() {
      if (document.visibilityState === "visible") {
        start();
        schedule();
      } else {
        stopPending();
      }
    }

    window.addEventListener("load", start, { once: true });
    document.addEventListener("visibilitychange", onVisibility);
    start();
    return () => {
      disposed = true;
      window.clearTimeout(delay);
      stopPending();
      window.removeEventListener("load", start);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pathname]);

  return null;
}
