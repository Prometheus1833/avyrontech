import { useLayoutEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

import type { StudioDivision } from "./registry";

type Origin = { y: number; focus: string; trackX?: number; expanded?: StudioDivision[] };
const origins = new Map<string, Origin>();

export function rememberStudioOrigin(key: string, origin: Omit<Origin, "y">) {
  origins.delete(key);
  origins.set(key, { ...origin, y: window.scrollY });
  if (origins.size > 20) origins.delete(origins.keys().next().value!);
}

export function useStudioOriginSnapshot() {
  const { key } = useLocation();
  const pop = useNavigationType() === "POP";
  return pop ? origins.get(key) : undefined;
}

export function useStudioOrigin(trackId?: string) {
  const origin = useStudioOriginSnapshot();
  useLayoutEffect(() => {
    if (!origin) return;
    const frame = requestAnimationFrame(() => {
      const track = trackId && document.getElementById(trackId);
      if (track && origin.trackX !== undefined) track.scrollTo({ left: origin.trackX, behavior: "instant" });
      window.scrollTo({ top: origin.y, behavior: "instant" });
      document.getElementById(origin.focus)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [origin, trackId]);
  return origin;
}
