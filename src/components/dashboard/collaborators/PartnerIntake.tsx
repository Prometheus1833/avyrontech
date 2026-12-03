import { useState, useEffect } from "react";
import { cfAuth } from "@/lib/cfAuth";
import { Button } from "@/components/ui/button";

const labels = {
  new: "Noi",
  contacted: "Contactate",
  qualified: "Calificate",
  won: "Acceptate",
  lost: "Închise",
};
type Stage = keyof typeof labels;
type Proposal = {
  id: string;
  name: string;
  business: string;
  message: string;
  email: string;
  status: Stage;
  lifecycle_stage: string;
  delivery_status: string;
  created_at: number;
};
type Pipeline = {
  settings: { accepting: number; response_hours: number; revision: number };
  rows: Proposal[];
  totals: { status: Stage; total: number }[];
  manage: boolean;
};
const root = "/api/collaborators/partner-intake";
export default function PartnerIntake() {
  const [stage, setStage] = useState<Stage>("new"),
    [offset, setOffset] = useState(0),
    [tick, refresh] = useState(0);
  const [data, setData] = useState<Pipeline>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [accepting, setAccepting] = useState(true),
    [hours, setHours] = useState(48);
  useEffect(() => {
    let active = true;
    setData(undefined);
    setError("");
    cfAuth
      .request<Pipeline>(root + "?stage=" + stage + "&offset=" + offset)
      .then((v) => {
        if(!v?.settings||!Array.isArray(v.rows)||!Array.isArray(v.totals)) throw new Error('invalid_pipeline');
        if (active) {
          setData(v);
          setAccepting(!!v.settings.accepting);
          setHours(v.settings.response_hours);
        }
      })
      .catch(() => {
        if (active) setError("Lista cererilor nu a putut fi încărcată.");
      });
    return () => {
      active = false;
    };
  }, [stage, offset, tick]);
  async function save(path: string, method: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      await cfAuth.request(root + path, { method, body: JSON.stringify(body) });
      refresh((n) => n + 1);
    } catch {
      setError(
        "Modificarea nu a fost confirmată. Actualizează lista și reîncearcă.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-4 rounded-2xl border border-white/10 p-4">
      <header className="flex flex-wrap justify-between gap-2">
        <div>
          <h2 className="font-semibold">Cereri Avy Partner</h2>
          <p className="text-sm text-slate-400">
            Propuneri primite prin formularul public, pe etape de colaborare.
          </p>
        </div>
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => refresh((n) => n + 1)}
        >
          Actualizează
        </Button>
      </header>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <nav aria-label="Etapele cererilor" className="flex flex-wrap gap-2">
            {(Object.keys(labels) as Stage[]).map((s) => (
              <Button
                key={s}
                size="sm"
                aria-pressed={s === stage}
                variant={s === stage ? "default" : "outline"}
                onClick={() => {
                  setStage(s);
                  setOffset(0);
                }}
              >
                {labels[s]} ·{" "}
                {data.totals.find((t) => t.status === s)?.total || 0}
              </Button>
            ))}
          </nav>
          {data.rows.map((r) => (
            <article
              key={r.id}
              className="space-y-2 border-t border-white/10 py-3"
            >
              <strong>{r.name}</strong> · {r.business}
              <p className="text-xs">
                {new Date(r.created_at).toLocaleString("ro-RO")} · Notificare{" "}
                {(
                  {
                    sent: "trimisă",
                    delivered: "livrată",
                    failed: "eșuată",
                    pending: "în așteptare",
                  } as Record<string, string>
                )[r.delivery_status] || r.delivery_status}
                {r.status === "new" &&
                  Date.now() - r.created_at >
                    data.settings.response_hours * 3600000 &&
                  " · Termen de răspuns depășit"}
              </p>
              <p className="whitespace-pre-line break-words">{r.message}</p>
              <a className="underline" href={"mailto:" + r.email}>
                {r.email}
              </a>
              {data.manage && (
                <label className="block text-sm">
                  Etapă{" "}
                  <select
                    className="rounded bg-slate-900 p-2"
                    value={stage}
                    disabled={busy || r.lifecycle_stage === "converted"}
                    onChange={(e) =>
                      void save("/" + r.id, "PATCH", {
                        from: r.status,
                        to: e.target.value,
                      })
                    }
                  >
                    {Object.entries(labels).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </article>
          ))}
          {!data.rows.length && (
            <p className="text-sm">Nu există cereri în această etapă.</p>
          )}
          <div className="flex gap-2">
            {offset > 0 && (
              <Button onClick={() => setOffset((n) => n - 25)}>Înapoi</Button>
            )}
            {offset + 25 <
              (data.totals.find((t) => t.status === stage)?.total || 0) && (
              <Button onClick={() => setOffset((n) => n + 25)}>
                Următoarele cereri
              </Button>
            )}
          </div>
          {data.manage && (
            <details>
              <summary className="cursor-pointer">
                Configurarea formularului și a termenului de răspuns
              </summary>
              <form
                className="mt-4 flex flex-wrap items-end gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save("/settings", "PUT", {
                    accepting,
                    hours,
                    revision: data.settings.revision,
                  });
                }}
              >
                <label>
                  <input
                    type="checkbox"
                    checked={accepting}
                    onChange={(e) => setAccepting(e.target.checked)}
                  />{" "}
                  Primește propuneri
                </label>
                <label>
                  Termen intern (ore){" "}
                  <input
                    className="w-20 rounded bg-slate-900 p-2"
                    type="number"
                    min={1}
                    max={720}
                    required
                    value={hours}
                    onChange={(e) => setHours(Number(e.target.value))}
                  />
                </label>
                <Button disabled={busy}>Salvează configurarea</Button>
              </form>
            </details>
          )}
        </>
      )}
      {!data && !error && <p role="status">Se încarcă cererile…</p>}
    </section>
  );
}
