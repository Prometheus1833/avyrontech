import type { Context, Next } from "hono";
import { z } from "zod";
import type { AppBindings } from "./types";
import { sha256 } from "./security";
import { checkRateLimit } from "./antispam";

export const guestRoot = "/api/public/checkout";
export const isGuestCheckout = (c: Context<AppBindings>) =>
  c.req.path.startsWith(guestRoot + "/");
export const checkoutContact = z.object({
  name: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(254),
  address: z.string().trim().max(300).default(""),
  taxId: z.string().trim().max(40).default(""),
});

export async function guestScope(c: Context<AppBindings>, next: Next) {
  c.header("Cache-Control", "private, no-store");
  c.header("Referrer-Policy", "no-referrer");
  if (c.req.path === guestRoot + "/catalog") return next();
  const token = c.req.header("X-Checkout-Token") || "";
  if (!/^[a-f0-9]{64}$/.test(token))
    return c.json({ error: { code: "checkout_session_required" } }, 403);
  const limit = await checkRateLimit(c.env.DB, [
    {
      key:
        "checkout:" +
        c.req.method +
        ":" +
        c.req.path.split("/").slice(0, 5).join("/") +
        ":" +
        (c.req.header("CF-Connecting-IP") || "unknown"),
      limit: c.req.path.endsWith("/quote") ? 100 : 60,
      windowSec: 600,
    },
  ]);
  if (!limit.ok) return c.json({ error: { code: "rate_limited" } }, 429);
  // Only these explicitly mounted checkout routes use the browser capability.
  // Its digest never grants an authenticated application session.
  c.set("userId", "guest-" + (await sha256(token)));
  return next();
}

export async function prepareGuest(c: Context<AppBindings>, value: unknown) {
  const parsed = checkoutContact.safeParse(value);
  if (!parsed.success) return false;
  const { name, email, address, taxId } = parsed.data;
  const id = c.get("userId"),
    at = Date.now();
  // Native orders, entitlements and renewals require a ledger owner. Never
  // associate a guest with an existing user based on a supplied email.
  await c.env.DB.batch([
    c.env.DB.prepare(
      "INSERT OR IGNORE INTO users(id,email,password_hash,display_name,created_at,updated_at,disabled_at) VALUES(?,?,'!',?,?,?,?)",
    ).bind(id, id + "@checkout.invalid", name, at, at, at),
    c.env.DB.prepare(
      "INSERT OR IGNORE INTO billing_profiles(user_id,entity_type,legal_name,tax_id,address,invoice_email,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)",
    ).bind(
      id,
      taxId ? "company" : "individual",
      name,
      taxId || null,
      address || null,
      email,
      at,
      at,
    ),
  ]);
  return !!(await c.env.DB.prepare(
    "SELECT 1 FROM billing_profiles WHERE user_id=? AND invoice_email=? AND legal_name=? AND COALESCE(address,'')=? AND COALESCE(tax_id,'')=?",
  )
    .bind(id, email, name, address, taxId)
    .first());
}
