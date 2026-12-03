import { z } from "zod";
import { readTextUpTo } from "./metadata";
import type { Env } from "./types";

export const netopiaBuyer = z.object({
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(100),
  phone: z.string().trim().regex(/^\+?[\d ()-]{7,24}$/),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().min(1).max(100),
  postalCode: z.string().trim().regex(/^\d{6}$/),
  details: z.string().trim().min(3).max(250),
}).strict();
export type NetopiaBuyer = z.infer<typeof netopiaBuyer>;
const roots = {
  sandbox: "https://secure-sandbox.netopia-payments.com",
  live: "https://secure.netopia-payments.com",
};

export function netopiaConfigured(env: Env) {
  return !!(env.NETOPIA_API_KEY?.trim() && env.NETOPIA_POS_SIGNATURE?.trim() &&
    env.NETOPIA_IPN_PUBLIC_KEY?.includes("BEGIN PUBLIC KEY") &&
    (env.NETOPIA_MODE === "live" || env.NETOPIA_MODE === "sandbox") &&
    (env.APP_ENV !== "production" || env.NETOPIA_MODE === "live"));
}

export async function startNetopia(env: Env, input: {
  attempt: string; orderId: string; amount: number; email: string;
  description: string; buyer: NetopiaBuyer; appUrl: string;
}) {
  const root = roots[env.NETOPIA_MODE as keyof typeof roots];
  const response = await fetch(root + "/payment/card/start", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(12000),
    headers: { Authorization: env.NETOPIA_API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({
      config: { language: "ro", notifyUrl: input.appUrl + "/api/billing/webhooks/netopia",
        redirectUrl: input.appUrl + "/checkout?order=" + encodeURIComponent(input.orderId) + "&plata=verificare" },
      payment: { instrument: { type: "card" }, options: { installments: 0, bonus: 0 } },
      order: { orderID: input.attempt, posSignature: env.NETOPIA_POS_SIGNATURE,
        dateTime: new Date().toISOString(), amount: input.amount / 100, currency: "RON",
        description: input.description, billing: { ...input.buyer, email: input.email, country: 642, countryName: "Romania" } },
    }),
  });
  if ([401,403].includes(response.status)) throw new Error("netopia_authorization_rejected");
  if (!response.ok) throw new Error("netopia_start_failed");
  const { payment } = JSON.parse(await readTextUpTo(response, 32768));
  const url = new URL(payment?.paymentURL);
  if (!payment?.ntpID || url.origin !== root || url.username || url.password) throw new Error("netopia_invalid_session");
  return { id: String(payment.ntpID), url: url.href };
}

const bytes = (value: string) => Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")), c => c.charCodeAt(0));
export async function verifyNetopiaIpn(env: Env, token: string, raw: string) {
  if (!token || token.length > 8192 || !env.NETOPIA_IPN_PUBLIC_KEY || !env.NETOPIA_POS_SIGNATURE) return false;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const header = JSON.parse(new TextDecoder().decode(bytes(parts[0])));
    const hash = header.alg === "RS512" ? "SHA-512" : header.alg === "RS256" ? "SHA-256" : null;
    if (!hash) return false;
    const key = await crypto.subtle.importKey("spki", bytes(env.NETOPIA_IPN_PUBLIC_KEY.replace(/-----[^-]+-----|\s/g,"")),
      { name:"RSASSA-PKCS1-v1_5", hash }, false, ["verify"]);
    const utf8 = new TextEncoder();
    if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, bytes(parts[2]), utf8.encode(parts[0]+"."+parts[1]))) return false;
    const claims = JSON.parse(new TextDecoder().decode(bytes(parts[1])));
    const now = Math.floor(Date.now()/1000);
    const audience = Array.isArray(claims.aud) ? claims.aud[0] : claims.aud;
    if (claims.iss !== "NETOPIA Payments" || audience !== env.NETOPIA_POS_SIGNATURE ||
      (claims.exp !== undefined && (!Number.isFinite(claims.exp) || claims.exp <= now)) ||
      (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now))) return false;
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-512", utf8.encode(raw)));
    return claims.sub === btoa(String.fromCharCode(...digest));
  } catch { return false; }
}

export async function netopiaStatus(env: Env, attempt: string, reference: string) {
  const root = roots[env.NETOPIA_MODE as keyof typeof roots];
  const response = await fetch(root + "/operation/status", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { Authorization: env.NETOPIA_API_KEY!, "Content-Type": "application/json" },
    body: JSON.stringify({ posID: env.NETOPIA_POS_SIGNATURE, orderID: attempt,
      ...(reference !== attempt ? {ntpID: reference} : {}) }),
  });
  if (!response.ok) throw new Error("netopia_status_failed");
  return JSON.parse(await readTextUpTo(response,65536)) as {order?:{orderID?:string};payment?:unknown};
}
