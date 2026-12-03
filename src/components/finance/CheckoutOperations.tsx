import {Link} from "react-router-dom";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {safeInvoiceDownload} from "@/lib/clientCommerce";
import { cfAuth } from "@/lib/cfAuth";
import { money, financeDate } from "@/lib/financeFormat";
import type {
  CheckoutPipeline,
  CheckoutSettings,
  InvoiceOptions,
  InvoicePreview,
  InvoiceDraft,
} from "@/shared/checkoutOperations";

const api = "/api/billing/admin/checkout";
const sheet = "space-y-4 rounded-2xl border bg-card p-5";
const field = "block w-full rounded-md border bg-background p-2 text-sm";
const states: Record<string, string> = {
  requested: "Înregistrată",
  paid: "Achitată",
  accepted: "Acceptată",
  quoted: "Ofertată",
  cancelled: "Anulată",
  refunded: "Rambursată",
  created: "Creată",
  pending: "În așteptare",
  issued: "Emisă",
  submitting: "Emitere în curs",
  review: "De verificat",
  queued: "În coadă",
  draft: "Ciornă",
  manual: "Flux manual",
  failed: "Eșuat",
  processed: "Procesat",
  received: "Primit",
  ignored: "Ignorat",
};
const invoiceReasons:Record<string,string>={manual_invoice_required:"Emitere manuală",manual_invoice_exists:"Există o factură înregistrată",invoice_amount_mismatch:"Totalul articolelor trebuie verificat",billing_identity_incomplete:"Completează datele beneficiarului",payment_confirmation_required:"Se așteaptă confirmarea plății",staff_review_required:"Ciorna așteaptă aprobarea",approval_required:"Emitere în așteptarea activării Oblio",unconfigured:"Configurare Oblio incompletă",avy_credit_settlement:"Plată în AVY, verificare fiscală",invoice_failed:"Verifică în Oblio dacă documentul a fost emis",invalid_vat:"Verifică regimul TVA"};
const status = (s: string | null) =>
  s
    ? s
        .split(" · ")
        .map((k) => states[k] || k)
        .join(" · ")
    : "—";
function Options({
  value,
  change,
}: {
  value: InvoiceOptions;
  change: (v: InvoiceOptions) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label>
        Limba documentului
        <select
          className={field}
          value={value.language}
          onChange={(e) =>
            change({
              ...value,
              language: e.target.value as InvoiceOptions["language"],
            })
          }
        >
          <option>RO</option>
          <option>EN</option>
        </select>
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          checked={value.email}
          onChange={(e) => change({ ...value, email: e.target.checked })}
        />
        Solicită trimiterea facturii prin Oblio
      </label>
      <label className="sm:col-span-2">
        Mențiuni pe factură
        <textarea
          className={field}
          maxLength={800}
          value={value.mentions}
          onChange={(e) => change({ ...value, mentions: e.target.value })}
        />
      </label>
    </div>
  );
}
function Settings({
  data,
  refresh,
}: {
  data: CheckoutPipeline;
  refresh: () => void;
}) {
  const [s, set] = useState<CheckoutSettings>(data.settings),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <details className={sheet}>
      <summary className="cursor-pointer font-semibold">
        Configurare pagină, Stripe și model de factură
      </summary>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await cfAuth.request(api + "/settings", {
              method: "PUT",
              body: JSON.stringify({ settings: s, revision: data.revision }),
            });
            refresh();
          } catch {
            setError(
              "Setările nu au fost salvate. Actualizează datele și reîncearcă.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={!data.manage || busy} className="space-y-3">
          <label className="block">
            Titlu pagină
            <Input
              required
              maxLength={85}
              value={s.title}
              onChange={(e) => set({ ...s, title: e.target.value })}
            />
          </label>
          <label className="block">
            Introducere
            <textarea
              className={field}
              maxLength={240}
              value={s.intro}
              onChange={(e) => set({ ...s, intro: e.target.value })}
            />
          </label>
          {(
            [
              ["recommendations", "Afișează recomandări de servicii"],
              ["stripe", "Permite pornirea plăților prin Stripe"],
              [
                "review",
                "Cere verificarea facturii în editor înainte de emitere",
              ],
            ] as const
          ).map(([k, label]) => (
            <label key={k} className="flex gap-2">
              <input
                type="checkbox"
                checked={s[k]}
                onChange={(e) => set({ ...s, [k]: e.target.checked })}
              />
              {label}
            </label>
          ))}
          <Options value={s} change={(v) => set({ ...s, ...v })} />
          {data.manage && <Button>Salvează setările</Button>}
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>
    </details>
  );
}
function InvoiceEditor({
  id,
  manage,
  close,
  changed,
}: {
  id: string;
  manage: boolean;
  close: () => void;
  changed: () => void;
}) {
  const [record, setRecord] = useState<InvoicePreview>(),
    [draft, setDraft] = useState<InvoiceDraft>(),
    [tick, refresh] = useState(0),
    [busy, setBusy] = useState(false),
    [message, notify] = useState("");
  const officialDocument=safeInvoiceDownload(record?.documentUrl);
  const path = api + "/invoices/" + encodeURIComponent(id);
  useEffect(() => {
    let active = true;
    setRecord(undefined);
    cfAuth
      .request<InvoicePreview>(path)
      .then((v) => {
        if (active) {
          setRecord(v);
          setDraft(v.draft);
        }
      })
      .catch(() => {
        if (active) notify("Factura nu a putut fi încărcată.");
      });
    return () => {
      active = false;
    };
  }, [path, tick]);
  const dirty = JSON.stringify(record?.draft) !== JSON.stringify(draft);
  async function submit(issue: boolean) {
    if (!record || !draft) return;
    setBusy(true);
    notify("");
    try {
      const revisions = {
        revision: record.revision,
        settingsRevision: record.settingsRevision,
      };
      await cfAuth.request(path + (issue ? "/issue" : ""), {
        method: issue ? "POST" : "PUT",
        body: JSON.stringify(
          issue ? { ...revisions, confirmed: true } : { ...revisions, draft },
        ),
      });
      notify(issue ? "Oblio a confirmat emiterea." : "Ciorna a fost salvată.");
      refresh((n) => n + 1);
      changed();
    } catch {
      notify(
        "Operațiunea nu a fost confirmată. Reîncarcă documentul pentru starea actuală.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={sheet} aria-label="Editor factură">
      <header className="flex flex-wrap justify-between gap-2">
        <div>
          <h3 className="font-semibold">Editor factură</h3>
          <p className="break-all text-xs text-muted-foreground">
            Comanda {id}
          </p>
        </div>
        <Button variant="outline" onClick={close}>
          Închide
        </Button>
      </header>
      {record && draft && (
        <>
          <p>
            {status(record.status)} {record.series} {record.number}{" "}
            {record.reason && " · " + (invoiceReasons[record.reason]||record.reason)}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(false);
            }}
          >
            <fieldset
              disabled={busy || record.locked || !manage}
              className="space-y-4"
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    ["name", "Beneficiar"],
                    ["email", "E-mail factură"],
                    ["address", "Adresă"],
                    ["taxId", "Cod fiscal"],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <Input
                      required={key !== "taxId"}
                      type={key === "email" ? "email" : "text"}
                      maxLength={
                        key === "taxId"
                          ? 40
                          : key === "email"
                            ? 254
                            : key === "name"
                              ? 160
                              : 300
                      }
                      value={draft.buyer[key]}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          buyer: { ...draft.buyer, [key]: e.target.value },
                        })
                      }
                    />
                  </label>
                ))}
              </div>
              <Options
                value={draft}
                change={(v) => setDraft({ ...draft, ...v })}
              />
              {!record.locked && manage && (
                <Button disabled={!dirty && record.revision > 0}>
                  Salvează ciorna
                </Button>
              )}
            </fieldset>
          </form>
          <div className="rounded-xl border p-4">
            <h4 className="font-semibold">
              {draft.language === "RO" ? "Factură" : "Invoice"} ·{" "}
              {draft.buyer.name}
            </h4>
            <p className="text-sm">
              {draft.buyer.address} · {draft.buyer.email}
            </p>
            {record.lines.map((l, i) => (
              <div
                key={i}
                className="flex justify-between gap-3 border-b py-2 text-sm"
              >
                <span>
                  {l.name} × {l.quantity}
                </span>
                <span>
                  {money(l.unitPriceMinor * l.quantity, record.currency)}
                </span>
              </div>
            ))}
            {record.discount > 0 && (
              <p>Reducere · {money(record.discount, record.currency)}</p>
            )}
            <strong className="block pt-3">
              Total · {money(record.total, record.currency)}
            </strong>
            <p className="whitespace-pre-line text-sm">{draft.mentions}</p>
          </div>
          {record.status==="issued"&&officialDocument&&<Button asChild variant="outline"><a href={officialDocument} target="_blank" rel="noopener noreferrer">Deschide factura emisă</a></Button>}
          {record.status === "issued" && record.emailRequested && (
            <p>Expedierea a fost solicitată furnizorului la emitere.</p>
          )}
          {!record.emailAvailable && draft.email && (
            <p>
              Trimiterea prin e-mail necesită activare în configurația Oblio.
            </p>
          )}
          {manage && record.canIssue && (
            <Button
              disabled={
                busy ||
                dirty ||
                record.revision === 0 ||
                (draft.email && !record.emailAvailable)
              }
              onClick={() => void submit(true)}
            >
              {draft.email ? "Emite și trimite prin Oblio" : "Emite prin Oblio"}
            </Button>
          )}
        </>
      )}
      {message && <p role="status">{message}</p>}
      <Button
        variant="ghost"
        disabled={busy}
        onClick={() => refresh((n) => n + 1)}
      >
        Reîncarcă documentul
      </Button>
    </section>
  );
}
export default function CheckoutOperations() {
  const [data, setData] = useState<CheckoutPipeline>(),
    [error, setError] = useState(""),
    [tick, refresh] = useState(0),
    [offset, page] = useState(0),
    [id, select] = useState("");
  useEffect(() => {
    let active = true;
    setError("");
    cfAuth
      .request<CheckoutPipeline>(api + "?offset=" + offset)
      .then((v) => {
        if(!v?.settings || !Array.isArray(v.orders)||!Array.isArray(v.pageEvents)||!Array.isArray(v.webhooks))throw new Error('invalid_pipeline');
        if (active) setData(v);
      })
      .catch(() => {
        if (active) {
          setData(undefined);
          setError("Nu am putut citi datele financiare.");
        }
      });
    return () => {
      active = false;
    };
  }, [tick, offset]);
  return (
    <div className="space-y-4">
      <header className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Coș, Stripe și facturi</h2>
          {data?.manage && <Link className="text-sm underline" to="/profil?tab=commercial-codes&action=offer#oferta-personalizata">Creează ofertă personalizată</Link>}
          <p className="text-sm text-muted-foreground">
            Urmărește comenzile de la creare până la încasare, facturare și
            notificare.
          </p>
        </div>
        <Button variant="outline" onClick={() => refresh((n) => n + 1)}>
          Actualizează
        </Button>
      </header>
      {error && <p role="alert">{error}</p>}
      {data && (
        <>
          <Settings
            key={data.revision}
            data={data}
            refresh={() => refresh((n) => n + 1)}
          />
          {id && (
            <InvoiceEditor
              key={id}
              id={id}
              manage={data.manage}
              close={() => select("")}
              changed={() => refresh((n) => n + 1)}
            />
          )}
          <section className={sheet}>
            <h3 className="font-semibold">
              Activitate în pagină · ultimele 7 zile
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              {Object.entries({
                page_view: "Deschideri coș",
                cta_click: "Articole adăugate în pagină",
                view_configurator: "Comenzi pregătite pentru plată",
              }).map(([k, l]) => (
                <div key={k}>
                  <strong>
                    {data.pageEvents.find((e) => e.event === k)?.total || 0}
                  </strong>
                  <p className="text-sm">{l}</p>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Interacțiuni măsurate cu acordul vizitatorilor.
            </p>
          </section>
          <section className={sheet}>
            <h3 className="font-semibold">
              Evenimente Stripe · ultimele 7 zile
            </h3>
            <p className="text-sm">
              {data.webhooks
                .map((w) => status(w.status) + " · " + w.total)
                .join(" / ") || "Niciun eveniment înregistrat."}
            </p>
          </section>
          <section className={sheet}>
            <h3 className="font-semibold">Comenzi · {data.total}</h3>
            {data.orders.map((o) => (
              <article
                key={(o.studio ? "studio" : "order") + o.id}
                className="grid gap-2 border-t py-3 text-sm sm:grid-cols-[1fr_auto]"
              >
                <div className="min-w-0">
                  <strong>
                    {money(o.total, o.currency)} · {status(o.status)}
                  </strong>
                  <p className="break-all">
                    {o.studio ? "Studio" : "Comandă"} · {o.id} ·{" "}
                    {financeDate(o.created_at)}
                  </p>
                  <p className="text-muted-foreground">
                    Plată {status(o.payment)} · Factură {status(o.invoice)} ·
                    Notificare {o.receipt==="accepted"?"acceptată de furnizor":status(o.receipt)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  onClick={() => select((o.studio ? "studio:" : "") + o.id)}
                >
                  Deschide factura
                </Button>
              </article>
            ))}
            {!data.total && <p>Primele comenzi vor apărea aici.</p>}
            <div className="flex gap-2">
              {offset > 0 && (
                <Button onClick={() => page((n) => n - 25)}>Înapoi</Button>
              )}
              {offset + 25 < data.total && (
                <Button onClick={() => page((n) => n + 25)}>
                  Următoarele comenzi
                </Button>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
