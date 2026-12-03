import {priceLabel} from "./catalog";
import { useEffect, useRef, useState } from "react";
import { ANNUAL_PROMOTION_CODE } from "@/lib/subscriptionCheckout";
import { useLocation } from "react-router-dom";
import type { AccountCartItem } from "@/lib/accountCart";
import {
  setCheckoutContact,
  checkoutRequest,
  orderItems,
  orderKey,
  ron,
  type Contact,
  type Quote,
} from "./api";

export default function Invoice({
  items,
  guest,
  contact,
  ready,
  onCreated,
}: {
  items: AccountCartItem[];
  guest: boolean;
  contact: Contact;
  ready: boolean;
  onCreated: (id: string, items: AccountCartItem[]) => void;
}) {
  const carriedCode = useLocation().state?.promotionCode;
  const initialCode =
    typeof carriedCode === "string" && carriedCode
      ? carriedCode
      : !guest && items[0].period === "annual"
        ? ANNUAL_PROMOTION_CODE
        : "";
  const [draft, setDraft] = useState(initialCode),
    [code, setCode] = useState(initialCode),
    [quote, setQuote] = useState<{ key: string; value: Quote }>();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [revision, retry] = useState(0);
  const lock = useRef(false);
  const payload = JSON.stringify(orderItems(items)),
    key = JSON.stringify([payload, code, guest, revision]);
  const current = quote?.key === key ? quote.value : null;
  useEffect(() => {
    let active = true;
    setError("");
    const timer = setTimeout(
      () =>
        checkoutRequest<{ quote: Quote }>(guest, "/quote", {
          items: JSON.parse(payload),
          promotionCode: code,
        })
          .then((v) => {
            if (active) setQuote({ key, value: v.quote });
          })
          .catch((e) => {
            if (active) setError(e.message || "Nu putem verifica totalul.");
          }),
      220,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [key, payload, guest, code]);
  async function create() {
    if (!current || !ready || lock.current) return;
    setError("");
    setBusy(true);
    lock.current = true;
    try {
      if (guest) await setCheckoutContact(contact);
      const clientRequestId = await orderKey(
        items,
        code,
        current.totalCents,
        contact,
      );
      const result = await checkoutRequest<{ order: { id: string } }>(
        guest,
        "/orders",
        {
          items: orderItems(items),
          promotionCode: code,
          expectedTotal: current.totalCents,
          clientRequestId,
          contact,
        },
      );
      onCreated(result.order.id, items);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Comanda nu a putut fi înregistrată.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const recurring = items[0].type === "subscription";
  return (
    <section className="ck-invoice">
      <h3>
        {recurring
          ? items[0].period === "annual"
            ? "Abonament anual"
            : "Abonament lunar"
          : "Achiziții cu plată unică"}
      </h3>
      {items.map((i, n) => (
        <div className="ck-row" key={i.id}>
          <span>
            {i.name}
            <small>{i.notes}</small>
          </span>
          <b>
            {!current
              ? "…"
              : current.items[n]?.lineTotalCents == null
                ? current.items[n]?.referenceUnitPriceCents != null
                  ? "Reper: " +
                    priceLabel(
                      current.items[n].referenceUnitPriceCents! *
                        (current.items[n].billingMonths || 1),
                      current.items[n].referenceCurrency || "RON",
                    )
                  : "La ofertă"
                : ron(current.items[n].lineTotalCents!)}
          </b>
        </div>
      ))}
      <form
        className="ck-code"
        onSubmit={(e) => {
          e.preventDefault();
          setCode(draft.trim().toUpperCase());
          retry((v) => v + 1);
        }}
      >
        <label>
          Cod de discount
          <input
            value={draft}
            maxLength={32}
            placeholder="Opțional"
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <button>Aplică</button>
      </form>
      {current && !!current.discountCents && (
        <div className="ck-row">
          Reducere {code}
          <b>−{ron(current.discountCents)}</b>
        </div>
      )}
      <div className="ck-total" aria-live="polite">
        <span>
          {current?.requiresManualQuote ? "Total de confirmat" : "Total"}
          {recurring && (
            <small>
              La fiecare {items[0].period === "annual" ? "an" : "lună"}
            </small>
          )}
        </span>
        <strong>
          {!current
            ? "…"
            : current.requiresManualQuote
              ? "La ofertă"
              : ron(current.totalCents)}
        </strong>
      </div>
      {error && (
        <p role="alert">
          {error}{" "}
          <button className="ck-link" onClick={() => retry((v) => v + 1)}>
            Reverifică
          </button>
        </p>
      )}
      <button
        className="ck-primary"
        disabled={
          busy || !current || !ready || draft.trim().toUpperCase() !== code
        }
        onClick={create}
      >
        {busy
          ? "Se înregistrează…"
          : current?.requiresManualQuote
            ? "Solicită oferta"
            : "Verifică și continuă la plată"}
      </button>
    </section>
  );
}
