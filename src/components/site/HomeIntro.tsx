import { useEffect, useLayoutEffect, useRef, useState, type Ref } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight } from "lucide-react";
import mark from "@/assets/avyron-mark-ai.png";
import { introSettings, playIntro, type IntroTheme } from "./homeIntroPlayback";
import "./home-intro.css";

const played = new Set<IntroTheme>();

export function IntroFrame({ ro, theme, logo = mark, frameRef }: {
  ro: boolean;
  theme: IntroTheme;
  logo?: string;
  frameRef?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={frameRef}
      className="avy-home-intro"
      data-testid={theme === "home" ? "home-intro" : "maintenance-intro"}
      data-intro-theme={theme}
    >
      <div className="avy-home-intro__scene" aria-hidden="true">
        <div className="avy-home-intro__light" />
        <canvas className="avy-home-intro__canvas" />
      </div>
      <div className="avy-home-intro__identity" aria-hidden="true">
        <img src={logo} alt="" width={256} height={256} decoding="async" fetchPriority="high" />
        <span>{theme === "home" ? "AVYRON" : ro ? "Abonamente AVYRON" : "AVYRON Plans"}</span>
        <div className="avy-home-intro__track" />
      </div>
      <button type="button" className="avy-home-intro__skip">
        {ro ? "Omite introducerea" : "Skip introduction"}
        <ArrowUpRight size={15} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function HomeIntro({ ro, hash, theme = "home", skipOnEntry = false }: {
  ro: boolean;
  hash: string;
  theme?: IntroTheme;
  skipOnEntry?: boolean;
}) {
  const [scene, setScene] = useState<ReturnType<typeof introSettings>>();
  const frame = useRef<HTMLDivElement>(null);
  const skipInitially = useRef(Boolean(hash) || skipOnEntry);

  useEffect(() => {
    if (skipInitially.current || played.has(theme)) return;
    if (theme === "home" && document.querySelector("script[data-home-intro]")) {
      // Recover in React if the standalone script failed to load.
      const pending = document.querySelector("template[data-home-intro]");
      if (!pending) return;
      pending.remove();
    }
    const settings = introSettings(theme);
    if (!settings) return;
    played.add(theme);
    setScene(settings);
  }, [theme]);

  useLayoutEffect(() => {
    if (!scene) return;
    if (hash) {
      setScene(undefined);
      return;
    }
    if (!frame.current) return;
    return playIntro(frame.current, theme, scene, () => setScene(undefined));
  }, [scene, theme, hash]);

  if (!scene || hash) return null;
  return createPortal(<IntroFrame ro={ro} theme={theme} frameRef={frame} />, document.body);
}
