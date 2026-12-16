"use client";

import { useEffect, useRef } from "react";
import { PondController } from "@/lib/pond-engine";

export type PondStats = { koi: number; pellets: number };
export type PondCanvasProps = {
  light: boolean;
  className?: string;
  onStats?: (stats: PondStats) => void;
};

/** Decorative, full-size pond. Its controller owns and cleans up all browser listeners. */
export default function PondCanvas({
  light,
  className,
  onStats,
}: PondCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const controllerRef = useRef<PondController | null>(null);
  const statsCallbackRef = useRef(onStats);
  statsCallbackRef.current = onStats;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const controller = new PondController(canvas, (stats: PondStats) => {
      statsCallbackRef.current?.(stats);
    });
    controllerRef.current = controller;
    return () => {
      controller.destroy();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.setTheme(light);
  }, [light]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{ pointerEvents: "none" }}
    />
  );
}
