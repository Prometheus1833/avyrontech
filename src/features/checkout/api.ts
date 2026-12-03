import {hasAnalyticsConsent} from "@/lib/cookieConsent";
import { apiUrl } from "@/lib/apiBase";
import { cfAuth } from "@/lib/cfAuth";
import type { AccountCartItem } from "@/lib/accountCart";

export type Contact = {
  name: string;
  email: string;
  address: string;
  taxId: string;
};
export type QuotedLine = {
  sku?: string;
  referenceUnitPriceCents?: number | null;
  referenceCurrency?: string;
  billingMonths?: number;
  type?: string;
  name: string;
  quantity: number;
  lineTotalCents: number | null;
  period?: string | null;
  description?: string | null;
  notes?: string | null;
  productSlug?: string | null;
};
export type Quote = {
  items: QuotedLine[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  requiresManualQuote: boolean;
};
export type Order = {
  tender?: "card" | "avy";
  id: string;
  items_json: string;
  status: string;
  currency: string;
  total_cents: number;
  requires_manual_quote?: number;
  discount_cents?: number;
  subtotal_cents?: number;
};
export const ron = (minor: number) =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format(
    minor / 100,
  );

export async function setCheckoutContact(contact: Contact) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(contact)),
  );
  const next = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const old = sessionStorage.getItem("avy.checkout.contact");
  if (old && old !== next) sessionStorage.removeItem("avy.checkout.capability");
  sessionStorage.setItem("avy.checkout.contact", next);
}
export function checkoutHeaders() {
  let token = sessionStorage.getItem("avy.checkout.capability");
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    sessionStorage.setItem("avy.checkout.capability", token);
  }
  return { "X-Checkout-Token": token };
}
/** Counts consented interactions. Never send order identifiers, URL parameters or the referring page. */
export function countCheckoutInteraction(event:"page_view"|"cta_click"|"view_configurator"){
  if(!hasAnalyticsConsent())return;
  void fetch(apiUrl("/api/analytics/event"),{method:"POST",headers:{"content-type":"application/json"},credentials:"omit",referrerPolicy:"no-referrer",keepalive:true,
    body:JSON.stringify({page:"checkout",event,sessionId:crypto.randomUUID()})}).catch(()=>{});
}
export async function checkoutRequest<T>(
  guest: boolean,
  path: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  const init = {
    method: body === undefined ? "GET" : "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  };
  if (!guest) return cfAuth.request<T>("/api/commerce" + path, init);
  if (
    body !== undefined &&
    new URLSearchParams(location.search).has("servicePreview")
  )
    throw Error("Acțiunea este dezactivată în previzualizare.");
  const headers = new Headers();
  if (path !== "/catalog")
    headers.set(
      "X-Checkout-Token",
      token || checkoutHeaders()["X-Checkout-Token"],
    );
  if (body !== undefined) headers.set("content-type", "application/json");
  const response = await fetch(apiUrl("/api/public/checkout" + path), {
    ...init,
    headers,
    credentials: "omit",
    redirect: "error",
    cache: "no-store",
  });
  if (!response.ok) {
    const failure = (await response.json().catch(() => ({}))) as {
      error?: { message?: string; code?: string };
    };
    if (failure.error?.code === "provider_unconfigured")
      throw Error("Plata cu cardul este momentan indisponibilă.");
    throw Error(
      failure.error?.message ||
        "Cererea nu a putut fi confirmată. Verifică datele și reîncearcă.",
    );
  }
  return response.json() as Promise<T>;
}
export const orderItems = (cart: AccountCartItem[]) =>
  cart.map((item) => ({
    sku: item.sku,
    quantity: 1,
    period: item.period,
    notes: item.notes,
    serviceKey: item.serviceKey,
    productSlug: item.productSlug,
    description: item.sku === "custom-request" ? item.name : undefined,
  }));
export async function orderKey(
  items: AccountCartItem[],
  promotionCode: string,
  total: number,
  contact: Contact,
) {
  const input = JSON.stringify([
    items.map((i) => i.id),
    orderItems(items),
    promotionCode,
    total,
    contact,
  ]);
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input)),
    ),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}
