"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { initVision, analyze, type VisionModels } from "@/lib/vision/loop";
import type { EmitFn } from "@/lib/integrity/useProctorGuards";

const ANALYZE_INTERVAL_MS = 200; // ~5fps
const ALERT_COOLDOWN_MS = 5000;

export function useVisionLoop(videoRef: RefObject<HTMLVideoElement | null>, enabled: boolean, emit: EmitFn) {
  const [ready, setReady] = useState(false);
  const modelsRef = useRef<VisionModels | null>(null);
  const analyzingRef = useRef(false);
  const lastAlertAtRef = useRef(new Map<string, number>());
  const emitRef = useRef(emit);
  useEffect(() => {
    emitRef.current = emit;
  }, [emit]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    initVision()
      .then((m) => {
        if (cancelled) return;
        modelsRef.current = m;
        setReady(true);
      })
      .catch((err) => console.error("[vision] failed to initialize models", err));
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !ready) return;
    const interval = setInterval(() => {
      const video = videoRef.current;
      if (!video || !modelsRef.current || analyzingRef.current) return;

      analyzingRef.current = true;
      void analyze(video, modelsRef.current, (type, severity, meta) => {
        const now = Date.now();
        const lastAlertAt = lastAlertAtRef.current.get(type) ?? 0;
        if (now - lastAlertAt < ALERT_COOLDOWN_MS) return;
        lastAlertAtRef.current.set(type, now);
        emitRef.current(type, severity, meta);
      }).finally(() => {
        analyzingRef.current = false;
      });
    }, ANALYZE_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [enabled, ready, videoRef]);

  return { ready };
}
