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
    if (!root || !enabled) return;
    let visible = false;
    let scrollTimer = 0;
    let accelerated = false;
    let animations: Animation[] = [];
    const play = () => {
      for (const animation of animations) animation.cancel();
      animations = Array.from(root.querySelectorAll(".ws-message-track"), (track, index) => {
        const offset = index === 0 ? "-2.4rem" : "2.4rem";
        return track.animate(
          [{ transform: `translateX(${offset})`, opacity: .72 }, { transform: "translateX(0)", opacity: 1 }],
          { duration: 3400, easing: "cubic-bezier(.15,.55,.18,1)" },
        );
      });
    };
    const pace = (rate: number) => {
      for (const animation of animations) animation.updatePlaybackRate(rate);
      root.dataset.pace = rate === 1 ? "reading" : "scrolling";
    };
    const onScroll = () => {
      if (!accelerated) {
        if (animations.every(animation => animation.playState === "finished")) play();
        pace(2.1);
      }
      accelerated = true;
      window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        accelerated = false;
        pace(1);
      }, 180);
    };
    const update = () => {
      window.removeEventListener("scroll", onScroll);
      if (visible && !document.hidden) {
        play();
        pace(1);
        window.addEventListener("scroll", onScroll, { passive: true });
      } else {
        window.clearTimeout(scrollTimer);
        accelerated = false;
        for (const animation of animations) animation.cancel();
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(root);
    document.addEventListener("visibilitychange", update);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(scrollTimer);
      for (const animation of animations) animation.cancel();
      delete root.dataset.pace;
    };
  }, [enabled, ro]);

  return (
    <section ref={section} id="website-identity-messages" className="ws-messages"
      aria-label={ro ? "Prezența ta online" : "Your online presence"}>
      {messages[ro ? "ro" : "en"].map(message => (
        <div className="ws-message-row" key={message}>
          <p className="ws-message-track">{message}</p>
        </div>
      ))}
    </section>
  );
}
