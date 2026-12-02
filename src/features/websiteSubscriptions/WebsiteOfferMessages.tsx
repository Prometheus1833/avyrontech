import { useEffect, useRef, useState } from "react";

const messages = {
  ro: [
    "Activitatea ta merită o prezență online pe măsura calității serviciilor tale.",
    "Clienții te caută pe Google și întreabă ChatGPT despre tine. Fă-te găsit cu o identitate online profesionistă.",
  ],
  en: [
    "Your work deserves an online presence that reflects the quality of your services.",
    "Customers search for you on Google and ask ChatGPT about you. Help them find your business with a professional online presence.",
  ],
};

export default function WebsiteOfferMessages({ ro }: { ro: boolean }) {
  const section = useRef<HTMLElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (typeof Element.prototype.animate !== "function" || !("IntersectionObserver" in window)) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setEnabled(!motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const root = section.current;
    if (!root || !enabled || paused) return;
    const animations = Array.from(root.querySelectorAll<HTMLElement>(".ws-message-track"), (track, index) => {
      const firstGroup = track.firstElementChild as HTMLElement;
      const duration = Math.max(10000, firstGroup.getBoundingClientRect().width / 30 * 1000);
      const positions = [{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }];
      const animation = track.animate(index === 0 ? positions : positions.reverse(), { duration, iterations: Infinity });
      animation.pause();
      return animation;
    });

    let visible = false;
    let scrollTimer = 0;
    let accelerated = false;
    const pace = (rate: number) => {
      for (const animation of animations) animation.updatePlaybackRate(rate);
      root.dataset.pace = rate === 1 ? "reading" : "scrolling";
    };
    const onScroll = () => {
      if (!accelerated) pace(2.4);
      accelerated = true;
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        accelerated = false;
        pace(1);
      }, 180);
    };
    const update = () => {
      const moving = visible && !document.hidden;
      for (const animation of animations) {
        if (moving) animation.play();
        else animation.pause();
      }
      window.removeEventListener("scroll", onScroll);
      if (moving) window.addEventListener("scroll", onScroll, { passive: true });
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(root);
    document.addEventListener("visibilitychange", update);
    pace(1);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(scrollTimer);
      for (const animation of animations) animation.cancel();
      delete root.dataset.pace;
    };
  }, [enabled, paused, ro]);

  return (
    <section ref={section} id="website-identity-messages" className="ws-messages"
      data-moving={enabled && !paused ? "" : undefined}
      aria-label={ro ? "Prezența ta online" : "Your online presence"}>
      {messages[ro ? "ro" : "en"].map(message => (
        <div className="ws-message-row" key={message}>
          <div className="ws-message-track">
            <p>{message}</p>
            <p aria-hidden="true">{message}</p>
          </div>
        </div>
      ))}
      {enabled && (
        <button type="button" className="ws-message-toggle" onClick={() => setPaused(value => !value)}>
          {paused ? (ro ? "Reia animația textului" : "Resume moving text") : (ro ? "Oprește animația textului" : "Pause moving text")}
        </button>
      )}
    </section>
  );
}
