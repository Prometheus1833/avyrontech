import {quotedLineAmount} from "./catalog";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { cfAuth } from "@/lib/cfAuth";
import { creditsApi } from "@/lib/avyCredits";
import { billingApi, type BillingAccount } from "@/lib/billingApi";
import { safePaymentRedirect } from "@/lib/clientCommerce";
import { checkoutRequest, ron, type Order, type QuotedLine } from "./api";

export default function Review({
  id,
  guest,
  receipt,
  token,
}: {
  id: string;
  guest: boolean;
  receipt: string;
  token: string;
}) {
  const [order, setOrder] = useState<Order>(),
    [files, setFiles] = useState<string[]>([]),
    [revision, reload] = useState(0);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [save, setSave] = useState(false),
    [billing, setBilling] = useState<BillingAccount>();
  const lock = useRef(false);
  const returned =
    new URLSearchParams(location.search).get("plata") === "verificare";
  const waiting =
    returned &&
    !!order &&
    ["requested", "accepted", "quoted"].includes(order.status) &&
    !order.requires_manual_quote;
  useEffect(() => {
    if (!waiting || revision >= 4) return;
    const timer = setTimeout(() => reload((v) => v + 1), 2000 * 2 ** revision);
    return () => clearTimeout(timer);
  }, [waiting, revision]);
  const [balance, setBalance] = useState<number>();
  useEffect(() => {
    let active = true;
    if (!guest && !receipt)
      creditsApi
        .wallet()
        .then((v) => {
          if (active) setBalance(v.available);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [guest, receipt]);
  async function payCredits() {
    if (!order || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await cfAuth.request("/api/commerce/checkout-credits", {
        method: "POST",
        body: JSON.stringify({ orderId: id, expectedMinor: order.total_cents }),
      });
      reload((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Soldul nu permite plata.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    const request = receipt
      ? cfAuth.request<{ order: Order; files?: string[] }>(
          "/api/public/order-receipt/" + encodeURIComponent(id) + "/summary",
          { headers: { "X-Checkout-Token": receipt } },
        )
      : checkoutRequest<{ order: Order; files?: string[] }>(
          guest,
          "/orders/" + encodeURIComponent(id),
          undefined,
          token,
        );
    setError("");
    request
      .then((data) => {
        if (active) {
          setOrder(data.order);
          setFiles(data.files || []);
        }
      })
      .catch(() => {
        if (active)
          setError(
            "Comanda nu poate fi deschisă. Folosește linkul din e-mail sau contul pentru care a fost pregătită.",
          );
      });
    return () => {
      active = false;
    };
  }, [id, guest, receipt, revision, token]);
  useEffect(() => {
    let active = true;
    if (!guest && !receipt)
      billingApi
        .account()
        .then((v) => {
          if (active) setBilling(v);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [guest, receipt]);
  const lines: QuotedLine[] = order ? JSON.parse(order.items_json) : [];
  const recurring = lines.some(
    (l) => l.period === "monthly" || l.period === "annual",
  );
  const pay = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const body = {
        orderId: id,
        provider: "stripe" as const,
        savePaymentMethod: !guest && save,
        returnToCheckout: true,
      };
      const result = guest
        ? await checkoutRequest<{ url: string }>(true, "/pay", body, token)
        : await billingApi.checkout(body);
      window.location.assign(safePaymentRedirect(result.url, "stripe"));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Plata nu poate fi deschisă acum.",
      );
      lock.current = false;
      setBusy(false);
    }
  };
  async function download(slug: string) {
    try {
      const response = await cfAuth.requestResponse(
        "/api/public/order-receipt/" +
          encodeURIComponent(id) +
          "/" +
          encodeURIComponent(slug),
        { headers: { "X-Checkout-Token": receipt } },
      );
      const url = URL.createObjectURL(await response.blob()),
        a = document.createElement("a");
      a.href = url;
      a.download = slug + ".zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setError("Fișierul nu poate fi descărcat momentan.");
    }
  }
  return (
    <section className="ck-panel">
      <Link to="/checkout">← Înapoi la coș</Link>
      <h2>
        {order?.status === "paid" ? "Plată confirmată" : "Detaliile comenzii"}
      </h2>
      {order && (
        <>
          <p>Comanda {order.id.slice(0, 8).toUpperCase()}</p>
          {lines.map((l, i) => (
            <div className="ck-row" key={i}>
              <span>
                {l.description || l.name}
                {l.quantity > 1 && " × " + l.quantity}
                {l.sku && l.sku !== "custom-request" && (
                  <small>
                    <code>{l.sku}</code>
                  </small>
                )}
                {l.notes && <small>{l.notes}</small>}
              </span>
              <b>
                {quotedLineAmount(l)}
              </b>
            </div>
          ))}
          {!!order.discount_cents && order.subtotal_cents != null && (
            <div className="ck-row">
              Subtotal <b>{ron(order.subtotal_cents)}</b>
            </div>
          )}
          {!!order.discount_cents && (
            <div className="ck-row">
              Reducere <b>−{ron(order.discount_cents)}</b>
            </div>
          )}
          <div className="ck-total">
            Total <strong>{order.requires_manual_quote && lines.some(l=>l.lineTotalCents==null) ? "De confirmat" : ron(order.total_cents)}</strong>
          </div>
          {order.status === "paid" ? (
            <p>
              Am înregistrat plata{" "}
              {order.tender === "avy" ? "cu credite AVY " : ""}în AVYRON.
              Păstrează confirmarea primită prin e-mail.
            </p>
          ) : order.status === "refunded" ? (
            <p>Plata a fost rambursată.</p>
          ) : order.status === "cancelled" ? (
            <p>Comanda a fost anulată.</p>
          ) : waiting ? (
            <p role="status">
              Așteptăm confirmarea procesatorului. Poți reveni la această
              comandă sau verifica e-mailul.
            </p>
          ) : order.requires_manual_quote || !order.total_cents ? (
            <p>Echipa va confirma prețul și condițiile înainte de plată.</p>
          ) : (
            <>
              <p>
                {recurring
                  ? "Autorizezi reînnoirea automată " +
                    (lines[0]?.period === "annual" ? "anuală" : "lunară") +
                    " în Stripe."
                  : "Datele cardului se introduc pe pagina găzduită de Stripe."}
              </p>
              {!guest && !recurring && (
                <label className="ck-check">
                  <input
                    type="checkbox"
                    checked={save}
                    onChange={(e) => setSave(e.target.checked)}
                  />{" "}
                  Salvează cardul în Stripe pentru plăți viitoare
                </label>
              )}
              {!!billing?.methods.length && (
                <p>
                  În cont ai{" "}
                  {billing.methods
                    .map((m) => m.brand + " •••• " + m.last4)
                    .join(", ")}
                  .
                </p>
              )}
              <button
                className="ck-primary"
                disabled={busy || billing?.providers.stripe.enabled === false}
                onClick={pay}
              >
                {busy
                  ? "Se deschide Stripe…"
                  : "Continuă în Stripe · " + ron(order.total_cents)}
              </button>
              {!guest &&
                !recurring &&
                order.tender !== "card" &&
                balance !== undefined &&
                order.currency === "RON" &&
                !lines.some((l) => l.type === "avy_credits") && (
                  <div className="ck-item">
                    <p>
                      Sold disponibil {balance.toLocaleString("ro-RO")} AVY · 1
                      AVY = 1 leu
                    </p>
                    <button
                      disabled={
                        busy || Math.round(balance * 100) < order.total_cents
                      }
                      onClick={payCredits}
                    >
                      Achită {(order.total_cents / 100).toLocaleString("ro-RO")}{" "}
                      AVY din portofel
                    </button>
                  </div>
                )}
              {billing?.providers.stripe.enabled === false && (
                <p>Plata cu cardul este momentan indisponibilă.</p>
              )}
            </>
          )}
          {files.map((slug) => (
            <button key={slug} onClick={() => void download(slug)}>
              Descarcă {slug}
            </button>
          ))}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {!order && !error && <p role="status">Verificăm comanda…</p>}
      <button className="ck-link" onClick={() => reload((v) => v + 1)}>
        Actualizează starea
      </button>
    </section>
  );
}
