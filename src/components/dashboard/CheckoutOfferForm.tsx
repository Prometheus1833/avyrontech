import { useRef, useState, type FormEvent } from "react";
import type { CommercialCode } from "@/lib/catalogCodesApi";
import { cfAuth } from "@/lib/cfAuth";

export default function CheckoutOfferForm({
  catalog,
}: {
  catalog: CommercialCode[];
}) {
  const [url, setUrl] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const attempt = useRef({ key: "", body: "" }),
    lock = useRef(false);
  const choices = catalog.filter(
    (i) =>
      i.active &&
      i.billing_cycle === "one_time" &&
      i.tax_status === "verified" &&
      i.payment_status === "active" &&
      i.currency === "RON" &&
      i.accounting_code &&
      i.sku &&
      i.invoice_provider &&
      !["avy-credits", "studio-export"].includes(i.category),
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setUrl("");
    const values = Object.fromEntries(new FormData(e.currentTarget)),
      body = { ...values, amount: Math.round(Number(values.amount) * 100) };
    const signature = JSON.stringify(body);
    if (attempt.current.body !== signature)
      attempt.current = { key: crypto.randomUUID(), body: signature };
    try {
      const v = await cfAuth.request<{ url: string }>(
        "/api/finance/checkout-offers",
        {
          method: "POST",
          body: JSON.stringify({ ...body, key: attempt.current.key }),
        },
      );
      setUrl(v.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Oferta nu a putut fi creată.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <details className="rounded-xl border p-4">
      <summary className="cursor-pointer">
        Creează o ofertă privată de plată
      </summary>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-2"
        onSubmit={submit}
        onChange={() => setUrl("")}
      >
        {(
          [
            ["name", "Beneficiar", "text"],
            ["email", "E-mailul beneficiarului", "email"],
            ["title", "Denumirea de pe comandă", "text"],
            ["amount", "Total ofertat, în lei", "number"],
          ] as const
        ).map(([field, label, type]) => (
          <label key={field}>
            {label}
            <input
              className="block w-full rounded-md border bg-background p-2"
              name={field}
              type={type}
              required
              min={type === "number" ? 0.01 : undefined}
              step={type === "number" ? 0.01 : undefined}
            />
          </label>
        ))}
        <label>
          Articol fiscal
          <select
            required
            className="block w-full rounded-md border bg-background p-2"
            name="catalogId"
          >
            <option value="">Alege un articol activ</option>
            {choices.map((i) => (
              <option key={i.id} value={i.id}>
                {i.display_name}
              </option>
            ))}
          </select>
        </label>
        <button disabled={busy || !choices.length}>
          Generează linkul privat
        </button>
      </form>
      {!choices.length && (
        <p>
          Activează un articol cu plată unică și fiscalitate verificată în
          registru.
        </p>
      )}
      {url && (
        <label>
          Link pentru beneficiar
          <input
            className="block w-full rounded-md border bg-background p-2"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
        </label>
      )}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
