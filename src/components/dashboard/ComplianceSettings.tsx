import { useEffect, useState, type FormEvent } from "react";
import {WebmetrySettings} from "./WebmetrySettings";
import { cfAuth } from "@/lib/cfAuth";
type Settings = {
  daily_limit: number;
  max_pages: number;
  ai: 0 | 1;
  price: number;
  revision: number;
};
export default function ComplianceSettings() {
  const [cfg, set] = useState<Settings | null>(null),
    [msg, notice] = useState(""),
    [busy, setBusy] = useState(false),
    [revision, reload] = useState(0);
  useEffect(() => {
    let active = true;
    cfAuth
      .request<Settings>("/api/admin/compliance/settings")
      .then((v) => {
        if (active) {
          set(v);
          notice("");
        }
      })
      .catch(() => {
        if (active) notice("Configurarea nu poate fi încărcată.");
      });
    return () => {
      active = false;
    };
  }, [revision]);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!cfg || busy) return;
    setBusy(true);
    try {
      set(
        await cfAuth.request<Settings>("/api/admin/compliance/settings", {
          method: "PUT",
          body: JSON.stringify(cfg),
        }),
      );
      notice("Configurația motorului a fost salvată.");
    } catch {
      notice(
        "Salvarea nu a fost confirmată. Reîncarcă versiunea curentă înainte de a reîncerca.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <><WebmetrySettings/><section className="space-y-3 rounded-xl border border-white/15 p-4">
      <h2 className="text-xl font-semibold">Motor de audit conformitate</h2>
      <p className="text-sm text-slate-300">
        Scanare mobilă PageSpeed Insights, validare HTML și sinteză AVY. Tariful
        zero suspendă vânzările. Cheia opțională PAGESPEED_API_KEY se
        gestionează în secretele Workerului API.
      </p>
      {cfg && (
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={save}>
          {(
            [
              ["daily_limit", "Scanări pe zi", 1, 100],
              ["max_pages", "Pagini pe scanare", 1, 3],
              ["price", "Tarif raport (RON)", 0, 10000],
            ] as const
          ).map(([field, label, min, max]) => (
            <label key={field}>
              {label}
              <input
                required
                type="number"
                min={min}
                max={max}
                step={field === "price" ? 0.01 : 1}
                className="block w-full rounded border bg-slate-900 p-2"
                value={field === "price" ? cfg.price / 100 : cfg[field]}
                onChange={(e) =>
                  set({
                    ...cfg,
                    [field]:
                      field === "price"
                        ? Math.round(Number(e.target.value) * 100)
                        : Number(e.target.value),
                  })
                }
              />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={cfg.ai === 1}
              onChange={(e) => set({ ...cfg, ai: e.target.checked ? 1 : 0 })}
            />{" "}
            Prioritizare AVY în limita gratuită
          </label>
          <button disabled={busy} className="rounded border p-2">
            Salvează configurarea
          </button>
        </form>
      )}
      <button
        type="button"
        className="text-sm underline"
        onClick={() => reload((v) => v + 1)}
      >
        Reîncarcă versiunea
      </button>
      <p role="status">{msg}</p>
    </section></>
  );
}
