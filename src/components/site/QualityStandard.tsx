import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import { useLang } from "@/i18n/LanguageContext";
import { isRealBrowser } from "@/lib/stage/capability";
import "./quality-standard.css";

/** A brand-standard presentation, never a fabricated Lighthouse/audit result. */
export default function QualityStandard() {
  const { t, lang } = useLang();
  const ro = lang === "ro";
  const ref = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(100);
  const [viewport, api] = useEmblaCarousel({
    align: "start",
    loop: true,
    duration: 28,
    breakpoints: { "(prefers-reduced-motion: reduce)": { duration: 0 } },
  });

  useEffect(() => {
    const node = ref.current;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!node || media.matches || typeof IntersectionObserver === "undefined") return;
    let frame = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      setProgress(100);
    };
    const observer = new IntersectionObserver((entries) => {
      if (!entries[entries.length - 1]?.isIntersecting) return;
      observer.disconnect();
      let initial: number | undefined;
      const tick = (time: number) => {
        initial ??= time;
        const ratio = Math.min(1, (time - initial) / 1450);
        setProgress(Math.round((1 - Math.pow(1 - ratio, 3)) * 100));
        frame = ratio < 1 ? requestAnimationFrame(tick) : 0;
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.3 });
    observer.observe(node);
    const stop = () => {
      if (media.matches || document.hidden) {
        observer.disconnect();
        finish();
      }
    };
    media.addEventListener("change", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      media.removeEventListener("change", stop);
      document.removeEventListener("visibilitychange", stop);
    };
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node || !api || paused || typeof IntersectionObserver === "undefined") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let dragging = false;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      clearTimeout(timer);
      if (!visible || dragging || reducedMotion.matches || document.hidden ||
        !api.canScrollNext()) return;
      timer = setTimeout(() => {
        if (!node.matches(":hover") && !node.contains(document.activeElement)) api.scrollNext();
        schedule();
      }, 4500);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      schedule();
    }, { threshold: 0.25 });
    const onDrag = () => { dragging = true; schedule(); };
    const onRelease = () => { dragging = false; schedule(); };

    observer.observe(node);
    reducedMotion.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", schedule);
    for (const event of ["mouseenter", "mouseleave", "focusin", "focusout"] as const) {
      node.addEventListener(event, schedule);
    }
    api.on("pointerDown", onDrag).on("pointerUp", onRelease).on("reInit", schedule);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      reducedMotion.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
      for (const event of ["mouseenter", "mouseleave", "focusin", "focusout"] as const)
        node.removeEventListener(event, schedule);
      api.off("pointerDown", onDrag).off("pointerUp", onRelease).off("reInit", schedule);
    };
  }, [api, paused]);

  return (
    <section id="avyron-quality-standard" className="avy-quality" aria-labelledby="avy-quality-title" data-quality-progress={progress}>
      <div className="avy-quality-shell">
        <header className="avy-quality-intro">
          <p className="avy-quality-eyebrow">Avyron Quality Standard</p>
          <h2 id="avy-quality-title">{t.qualityStandard.title}</h2>
          <p className="avy-quality-description">{t.qualityStandard.description}</p>
          <p className="avy-quality-target">{t.qualityStandard.target}</p>
          {api && <button type="button" className="avy-quality-motion" onClick={() => setPaused(value => !value)}
            aria-label={paused ? (ro ? "Pornește derularea automată" : "Resume autoplay") : (ro ? "Oprește derularea automată" : "Pause autoplay")}
            title={paused ? (ro ? "Pornește derularea automată" : "Resume autoplay") : (ro ? "Oprește derularea automată" : "Pause autoplay")}>
            {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
          </button>}
        </header>
        <div ref={ref}>
          <div
            className="avy-quality-viewport"
            ref={isRealBrowser() && typeof ResizeObserver !== "undefined" ? viewport : undefined}
            role="group"
            aria-label={t.qualityStandard.criteria}
            tabIndex={0}
            data-carousel-ready={api ? "true" : undefined}
            onKeyDown={(event) => {
              if (!api || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
              event.preventDefault();
              if (event.key === "ArrowLeft") api.scrollPrev();
              else api.scrollNext();
            }}
          >
            <div className="avy-quality-indicators">
              {t.qualityStandard.items.map((item) => (
                <article key={item.label} className="avy-quality-indicator">
                  <div className="avy-quality-ring" aria-hidden="true">
                    <svg viewBox="0 0 100 100" focusable="false">
                      <circle className="avy-quality-ring-track" cx="50" cy="50" r="43" />
                      <circle className="avy-quality-ring-fill" cx="50" cy="50" r="43" pathLength="100" strokeDasharray="100" strokeDashoffset={100 - progress} transform="rotate(-90 50 50)" />
                    </svg>
                    <div className="avy-quality-number"><strong>{progress}</strong><span>/100</span></div>
                  </div>
                  <h3>{item.label}</h3>
                  <ul className="avy-quality-features" role="list">
                    {item.features.map((feature) => <li key={feature}>{feature}</li>)}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
