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

export function useToolDirectory() {
  const [directory, setDirectory] = useState<Record<string, Entry>>();
  useEffect(() => {
    if (!isRealBrowser()) return;
    const controller = new AbortController();
    async function readDirectory() {
      const response = await fetch(apiUrl("/api/produse/tools"), {
        signal: controller.signal,
      });
      if (!response.ok) return;
      const body: { tools: Entry[] } = await response.json();
      if (!controller.signal.aborted && Array.isArray(body.tools)) {
        setDirectory(
          Object.fromEntries(body.tools.map((entry) => [entry.slug, entry])),
        );
      }
    }
    // Static previews and short API outages retain the bundled directory.
    void readDirectory().catch(() => undefined);
    return () => controller.abort();
  }, []);
  return directory;
}
