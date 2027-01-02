import { useEffect, useRef } from "react";
import { TURNSTILE_SITE_KEY } from "@/config/turnstile";

// Widget Cloudflare Turnstile. Se randează doar dacă VITE_TURNSTILE_SITE_KEY e setat;
// altfel nu afișează nimic, iar formularul rămâne funcțional (worker-ul acceptă lipsa
// token-ului când TURNSTILE_SECRET nu e configurat).

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      remove: (id: string) => void;
      reset: (id?: string) => void;
    };
  }
}

const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let scriptPromise: Promise<void> | null = null;
const loadScript = () => {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    if (window.turnstile) return resolve();
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => { scriptPromise = null; s.remove(); reject(new Error("turnstile script failed")); };
    document.head.appendChild(s);
  });
  return scriptPromise;
};

type Props = { onStatus?: (state: "loading"|"ready"|"expired"|"error"|"offline") => void; onToken: (token: string) => void; resetKey?: number; action: string; size?: "flexible" | "compact"; lang?: "ro" | "en" };

const Turnstile = ({ onStatus, onToken, resetKey = 0, action, size = "flexible", lang }: Props) => {
  const ref = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !ref.current) {onStatus?.("offline");return;}
    onStatus?.("loading");
    const timer=setTimeout(()=>{if(!widgetId.current){scriptPromise=null;onStatus?.("offline")}},12000);
    let cancelled = false;
    loadScript()
      .then(() => {
        if (cancelled || !ref.current || !window.turnstile) return;
        clearTimeout(timer);
        widgetId.current = window.turnstile.render(ref.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: "auto",
          size,
          action,
          ...(lang ? { language: lang } : {}),
          callback: (token: string) => {if(!cancelled){onToken(token);onStatus?.("ready")}},
          "expired-callback": () => {if(!cancelled){onToken("");onStatus?.("expired")}},
          "error-callback": () => {if(!cancelled){onToken("");onStatus?.("error")}},
        });
      })
      .catch(() => {clearTimeout(timer);if(!cancelled)onStatus?.("offline");});
    return () => {
      clearTimeout(timer);
      cancelled = true;
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {
          /* noop */
        }
        widgetId.current = null;
      }
    };
  }, [action, onToken, size, lang, onStatus]);

  useEffect(() => {
    if (resetKey && widgetId.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetId.current);
      } catch {
        /* noop */
      }
    }
  }, [resetKey]);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={ref} className={`mt-1 ${size === "compact" ? "min-h-[140px]" : "min-h-[65px]"}`} role="group" aria-label={lang === "en" ? "Anti-spam verification" : "Verificare anti-spam"} />;
};

export default Turnstile;
