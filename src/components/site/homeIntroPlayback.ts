import { detectTier, isRealBrowser, motionProfile, type QualityTier } from "@/lib/stage/capability";
import { runHomeIntroScene } from "./homeIntroScene";

export type IntroTheme = "home" | "maintenance";
const motionQuery = "(prefers-reduced-motion: reduce)";

export function introSettings(theme: IntroTheme) {
  if (!isRealBrowser() || document.hidden || location.hash || window.scrollY > 24) return;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (matchMedia(motionQuery).matches || connection?.saveData || document.activeElement !== document.body) return;

  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (navigation && new URL(navigation.name).pathname === location.pathname) {
    if (navigation.type === "back_forward") return;
    if (theme === "maintenance" && (navigation.type !== "navigate" || performance.now() > 950)) return;
  }
  const tier = detectTier();
  return { tier, duration: tier === "ultra" || tier === "standard" ? 1650 : 1250 };
}

/** Both the early document and the React route use the same scene and exit paths. */
export function playIntro(
  frame: HTMLElement,
  theme: IntroTheme,
  { tier, duration }: { tier: QualityTier; duration: number },
  dismiss: () => void,
) {
  frame.dataset.introTier = tier;
  frame.style.setProperty("--avy-home-intro-time", duration + "ms");
  const reduced = matchMedia(motionQuery);
  const visibility = () => { if (document.hidden) dismiss(); };
  const preference = () => { if (reduced.matches) dismiss(); };
  const keydown = (event: KeyboardEvent) => {
    if (event.key === "Escape" || !(event.target instanceof Element && event.target.closest(".avy-home-intro__skip"))) dismiss();
  };
  // Start drawing on the CSS reveal, with a bounded exit if animation
  // events are suppressed or styles never arrive.
  let stop: (() => void) | undefined;
  const start = (event: AnimationEvent) => {
    if (event.target !== frame) return;
    frame.removeEventListener("animationstart", start);
    const canvas = frame.querySelector("canvas");
    if (canvas) stop = runHomeIntroScene(canvas, motionProfile(tier), duration, theme);
  };
  const end = (event: AnimationEvent) => { if (event.target === frame) dismiss(); };
  const timeout = window.setTimeout(dismiss, duration + 1500);
  frame.addEventListener("animationstart", start);
  frame.addEventListener("animationend", end);
  frame.addEventListener("click", dismiss);
  window.addEventListener("wheel", dismiss, { passive: true, capture: true });
  window.addEventListener("scroll", dismiss, { passive: true, capture: true });
  window.addEventListener("keydown", keydown, true);
  window.addEventListener("pagehide", dismiss);
  window.addEventListener("hashchange", dismiss);
  document.addEventListener("visibilitychange", visibility);
  reduced.addEventListener("change", preference);

  return () => {
    stop?.();
    clearTimeout(timeout);
    frame.removeEventListener("animationstart", start);
    frame.removeEventListener("animationend", end);
    frame.removeEventListener("click", dismiss);
    window.removeEventListener("wheel", dismiss, true);
    window.removeEventListener("scroll", dismiss, true);
    window.removeEventListener("keydown", keydown, true);
    window.removeEventListener("pagehide", dismiss);
    window.removeEventListener("hashchange", dismiss);
    document.removeEventListener("visibilitychange", visibility);
    reduced.removeEventListener("change", preference);
  };
}
