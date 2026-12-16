import { useEffect, useState } from "react";
import { apiUrl } from "@/lib/apiBase";
import { isRealBrowser } from "../produse/lib/capability";

type Entry = {
  slug: string;
  name_ro: string;
  name_en: string;
  access: "free" | "pro" | "studio";
  price_ron_cents: number | null;
};
type Directory = Record<string, Entry>;

// Match the freshness window of the public, session-independent API response.
const FRESH_FOR_MS = 60_000;
let cached: { directory: Directory; expiresAt: number } | undefined;
let inFlight: Promise<Directory | undefined> | undefined;

function readDirectory() {
  if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.directory);

  if (inFlight) return inFlight;

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 8_000);
  inFlight = fetch(apiUrl("/api/produse/tools"), { signal: controller.signal })
    .then(async (response) => {
      if (!response.ok) return;
      const body: { tools: Entry[] } = await response.json();
      if (!Array.isArray(body.tools)) return;

      const directory = Object.fromEntries(body.tools.map((entry) => [entry.slug, entry]));
      cached = { directory, expiresAt: Date.now() + FRESH_FOR_MS };
      return directory;
    })
    .catch(() => undefined)
    .finally(() => {
      window.clearTimeout(timeout);
      inFlight = undefined;
    });

  return inFlight;
}

export function useToolDirectory() {
  const [directory, setDirectory] = useState<Directory>();
  useEffect(() => {
    if (!isRealBrowser()) return;
    let mounted = true;
    void readDirectory().then((result) => {
      if (mounted && result) setDirectory(result);
    });
    return () => { mounted = false; };
  }, []);
  return directory;
}
