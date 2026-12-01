import {studioCategories} from "@/features/avyStudio/registry";
import { useEffect, useState } from "react";
import { cfAuth } from "@/lib/cfAuth";
import { Button } from "@/components/ui/button";
type Delivery = {
  id: string;
  product_name: string;
  amount: number;
  email: string;
  fields_json: string;
  assisted: number;
  ready_at: number | null;
  revoked_at: number | null;
  buyer_name: string;
  billing_json: string;
  accounting_code: string;
  vat_basis_points: number;
  mail_status: string;
  chat_status: string | null;
};
const stages: Record<string, string> = {
  received: "Comandă primită",
  ready: "Livrare",
  refund: "Rambursare",
};
const statuses: Record<string, string> = {
  queued: "în așteptare",
  accepted: "acceptat de Resend",
  delivered: "livrat",
  review: "de verificat",
  bounced: "respins",
  complained: "reclamație",
  suppressed: "suprimat",
  cancelled: "anulat",
};
export default function GuestDeliveries() {
  const [open, setOpen] = useState(false),
    [scope, setScope] = useState("pending"),
    [studio, setStudio] = useState(""),
    [offset, setOffset] = useState(0),
    [version, reload] = useState(0),
    [list, setList] = useState<{ rows: Delivery[]; next: number | null }>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    let active = true;
    setList(undefined);
    setError("");
    cfAuth
      .request<{ rows: Delivery[]; next: number | null }>(
        "/api/finance/guest-deliveries?scope=" + scope + "&offset=" + offset + "&studio=" + encodeURIComponent(studio),
      )
      .then((v) => {
        if (active) setList(v);
      })
      .catch(() => {
        if (active) setError("Comenzile nu au putut fi încărcate.");
      });
    return () => {
      active = false;
    };
  }, [scope, open, offset, version, studio]);
  async function upload(id: string, form: HTMLFormElement) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await cfAuth.request(
        "/api/finance/guest-deliveries/" + encodeURIComponent(id) + "/file",
        { method: "POST", body: new FormData(form) },
      );
      reload((i) => i + 1);
    } catch {
      setError(
        "Livrarea nu a fost confirmată. Verifică drepturile, arhiva și rezultatul scanării.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      onToggle={(e) => setOpen(e.currentTarget.open)}
      className="rounded-xl border border-white/10 p-4"
    >
      <summary className="cursor-pointer font-semibold">
        Comenzi fără cont și livrări digitale
      </summary>
      <div className="my-3 flex flex-wrap gap-2">
        <select aria-label="Serviciu pentru livrare" value={studio} onChange={event=>{setStudio(event.target.value);setOffset(0);}} className="min-h-11 max-w-full rounded-lg border bg-background px-2">
          <option value="">Toate serviciile și produsele</option>
          <option value="all">Toate documentele asistate AVY Studio</option>
          <optgroup label="Documente asistate AVY Studio">{studioCategories.filter(c=>c.stage==="document-editor").map(c=><option key={c.id} value={c.id}>{c.ro}</option>)}</optgroup>
        </select>
        <select
          aria-label="Comenzi afișate"
          value={scope}
          onChange={(e) => {
            setScope(e.target.value);
            setOffset(0);
          }}
          className="rounded-md bg-background p-2"
        >
          <option value="pending">Necesită intervenție</option>
          <option value="recent">Toate comenzile plătite</option>
        </select>
        <Button variant="outline" onClick={() => reload((v) => v + 1)}>
          Actualizează
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
      {open && !list && !error && <p role="status">Se încarcă…</p>}
      {list?.rows.length === 0 && <p>Nicio comandă în această selecție.</p>}
      {list?.rows.map((r) => (
        <article key={r.id} className="space-y-2 border-t py-3">
          <h3 className="font-semibold">
            {r.product_name} · {(r.amount / 100).toLocaleString("ro-RO")} lei
          </h3>
          <p className="break-all">
            {r.id} · {r.email}
          </p>
          <p>
            {r.revoked_at
              ? "Rambursată"
              : r.ready_at
                ? "Export disponibil"
                : "În lucru"}
          </p>
          <p>
            {(r.mail_status ?? "")
              .split(", ")
              .filter(Boolean)
              .map((s) => {
                const [k, v] = s.split("/");
                return stages[k] + " · " + statuses[v];
              })
              .join(" / ")}
          </p>
          {r.chat_status && <p>WhatsApp · {r.chat_status}</p>}
          <details>
            <summary>Brief și date pentru facturarea manuală</summary>
            <p>{JSON.parse(r.fields_json).brief}</p>
            <p>
              {r.buyer_name} · {r.accounting_code} · TVA{" "}
              {r.vat_basis_points / 100}%
            </p>
            <pre className="whitespace-pre-wrap break-words">
              {JSON.stringify(JSON.parse(r.billing_json || "{}"), null, 2)}
            </pre>
          </details>
          {!!r.assisted && !r.ready_at && !r.revoked_at && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void upload(r.id, e.currentTarget);
              }}
            >
              <label>
                Arhiva finală ZIP, maximum 25 MB
                <input
                  required
                  name="file"
                  type="file"
                  accept=".zip"
                  className="block my-2"
                />
              </label>
              <Button disabled={busy}>
                Verifică fișierul și trimite livrarea
              </Button>
            </form>
          )}
        </article>
      ))}
      {offset > 0 && (
        <Button onClick={() => setOffset(Math.max(0, offset - 25))}>
          Înapoi
        </Button>
      )}
      {list?.next != null && (
        <Button onClick={() => setOffset(list.next!)}>Înainte</Button>
      )}
    </details>
  );
}
