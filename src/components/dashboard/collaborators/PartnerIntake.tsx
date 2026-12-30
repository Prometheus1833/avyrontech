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
  language: string | null;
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
    [notice, setNotice] = useState(""),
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
          if (offset > 0 && !v.rows.length) {
            setOffset(0);
            return;
          }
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
  async function save(path: string, method: string, body: unknown, confirmation: string) {
    setBusy(true);
    setNotice("");
    setError("");
    try {
      const result = await cfAuth.request<{ ok: boolean }>(root + path, { method, body: JSON.stringify(body) });
      if (result?.ok !== true) throw new Error("unconfirmed");
      setNotice(confirmation);
      refresh((n) => n + 1);
    } catch (reason) {
      setError(
        reason instanceof Error && "status" in reason && reason.status === 409
          ? "Datele au fost modificate între timp. Actualizează lista înainte de a continua."
          : "Modificarea nu a fost confirmată. Actualizează lista și reîncearcă.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section aria-label="Cereri Avy Partner" className="min-w-0 space-y-4 rounded-2xl border border-white/10 p-4">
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
          onClick={() => { setNotice(""); refresh((n) => n + 1); }}
        >
          Actualizează
        </Button>
      </header>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status" className="text-sm text-emerald-200">{notice}</p>}
      {data && (
        <>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300">
            <span>{data.settings.accepting ? "Formular activ" : "Formular suspendat"}</span>
            <span>Termen intern de răspuns · {data.settings.response_hours} h</span>
          </div>
          <nav aria-label="Etapele cererilor" className="flex flex-wrap gap-2">
            {(Object.keys(labels) as Stage[]).map((s) => (
              <Button
                key={s}
                size="sm"
                disabled={busy}
                aria-pressed={s === stage}
                variant={s === stage ? "default" : "outline"}
                onClick={() => {
                  setNotice("");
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
              className="space-y-2 border-t border-white/10 py-3 [overflow-wrap:anywhere]"
            >
              <strong>{r.name}</strong> · {r.business}
              <p className="text-xs text-slate-300">
                Referință · {r.id}{r.language === "en" ? " · EN" : r.language === "ro" ? " · RO" : ""}
              </p>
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
                    value={r.status}
                    disabled={busy || r.lifecycle_stage === "converted"}
                    onChange={(e) => {
                      const to = e.target.value as Stage;
                      void save("/" + r.id, "PATCH", { from: r.status, to }, "Cerere mutată în etapa „" + labels[to] + "”.");
                    }}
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
                  }, "Configurarea formularului a fost salvată.");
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
