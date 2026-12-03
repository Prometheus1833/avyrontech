import { canQuoteOneTime } from "@/data/serviceCommercialSources";
import { useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import type { CommercialCode } from "@/lib/catalogCodesApi";
import { cfAuth } from "@/lib/cfAuth";
import { ron } from "@/features/checkout/api";

const field = "block w-full rounded-md border bg-background p-2";
const newRow = () => ({ id: crypto.randomUUID(), catalogId: "", price: "" });
export default function CheckoutOfferForm({
  catalog,
}: {
  catalog: CommercialCode[];
}) {
  const [params] = useSearchParams();
  const [rows, setRows] = useState(() => [newRow()]);
  const [percent, setPercent] = useState("0");
  const [result, setResult] = useState<{
    url: string;
    code: string;
    readyForPayment: boolean;
  }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const attempt = useRef({ key: "", body: "" }),
    lock = useRef(false);
  const choices = catalog.filter(
    (i) =>
      i.active &&
      canQuoteOneTime(i) &&
      i.sku &&
      i.currency === "RON" &&
      !["avy-credits", "studio-export"].includes(i.category),
  );
  const lines = rows.map((r) => ({
    catalogId: r.catalogId,
    amount: Math.round(Number(r.price) * 100),
  }));
  const subtotal = lines.reduce((s, l) => s + l.amount, 0),
    discount = Math.round((subtotal * Number(percent)) / 100);
  function edit(id: string, patch: Partial<ReturnType<typeof newRow>>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setResult(undefined);
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    const values = new FormData(e.currentTarget);
    const body = {
      name: values.get("name"),
      email: values.get("email"),
      lines,
      discountPercent: Number(percent),
    };
    const signature = JSON.stringify(body);
    if (attempt.current.body !== signature)
      attempt.current = { key: crypto.randomUUID(), body: signature };
    lock.current = true;
    setBusy(true);
    setError("");
    setResult(undefined);
    try {
      setResult(
        await cfAuth.request<{
          url: string;
          code: string;
          readyForPayment: boolean;
        }>("/api/finance/checkout-offers", {
          method: "POST",
          body: JSON.stringify({ ...body, key: attempt.current.key }),
        }),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Oferta nu a putut fi creată.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <details
      open={params.get("action") === "offer" || undefined}
      id="oferta-personalizata"
      className="rounded-xl border p-4"
    >
      <summary className="cursor-pointer font-semibold">
        Creează ofertă personalizată
      </summary>
      <p className="my-3 text-sm text-muted-foreground">
        Alege articole cu plată unică și stabilește prețurile în lei.
        Beneficiarul deschide oferta în coș cu un singur cod. Încasarea se
        activează pentru articolele validate fiscal.
      </p>
      <form onSubmit={submit} onChange={() => setResult(undefined)}>
        <fieldset disabled={busy} className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Beneficiar
              <input
                className={field}
                name="name"
                required
                minLength={2}
                maxLength={160}
              />
            </label>
            <label>
              E-mailul beneficiarului
              <input
                className={field}
                name="email"
                type="email"
                required
                maxLength={254}
              />
            </label>
          </div>
          {rows.map((r, n) => (
            <div
              key={r.id}
              className="grid items-end gap-3 rounded-lg border p-3 sm:grid-cols-[2fr_1fr_auto]"
            >
              <label>
                Articol {n + 1}
                <select
                  required
                  value={r.catalogId}
                  className={field}
                  onChange={(e) => {
                    const item = choices.find((i) => i.id === e.target.value);
                    edit(r.id, {
                      catalogId: e.target.value,
                      price:
                        item?.base_price_minor != null
                          ? String(item.base_price_minor / 100)
                          : "",
                    });
                  }}
                >
                  <option value="">Alege un articol</option>
                  {choices
                    .filter(
                      (i) =>
                        !rows.some(
                          (x) => x.id !== r.id && x.catalogId === i.id,
                        ),
                    )
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.display_name} · {i.sku}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Preț ofertat (lei)
                <input
                  type="number"
                  step=".01"
                  min=".01"
                  max="999999.99"
                  required
                  value={r.price}
                  className={field}
                  onChange={(e) => edit(r.id, { price: e.target.value })}
                />
              </label>
              <button
                type="button"
                disabled={rows.length === 1}
                onClick={() => {
                  setResult(undefined);
                  setRows(rows.filter((x) => x.id !== r.id));
                }}
              >
                Elimină
              </button>
            </div>
          ))}
          <button
            type="button"
            disabled={rows.length >= Math.min(choices.length, 20)}
            onClick={() => {
              setRows([...rows, newRow()]);
              setResult(undefined);
            }}
          >
            + Adaugă articol
          </button>
          <label>
            Reducere pe ofertă (%)
            <input
              className={field}
              type="number"
              min="0"
              max="99"
              required
              step="1"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
            />
          </label>
          <p aria-live="polite">
            Subtotal {ron(subtotal)} · Reducere {ron(discount)} ·{" "}
            <strong>Total {ron(subtotal - discount)}</strong>
          </p>
          <button
            className="rounded-lg bg-primary p-2 text-primary-foreground"
            disabled={!choices.length}
          >
            {busy ? "Se generează…" : "Generează codul de ofertă"}
          </button>
        </fieldset>
      </form>
      {result && (
        <div role="status" className="mt-4 grid gap-2">
          <p>
            {result.readyForPayment
              ? "Oferta este disponibilă pentru plată."
              : "Beneficiarul poate consulta oferta. Pentru încasare, finalizează configurarea fiscală și de plată a articolelor și emite o nouă ofertă."}
          </p>
          <label>
            Cod pentru beneficiar
            <input
              className={field}
              value={result.code}
              readOnly
              onFocus={(e) => e.target.select()}
            />
          </label>
          <label>
            Link privat
            <input
              className={field}
              readOnly
              value={result.url}
              onFocus={(e) => e.target.select()}
            />
          </label>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
