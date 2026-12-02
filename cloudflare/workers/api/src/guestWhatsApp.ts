import type { Env } from "./types";
const templateNames = {
  received: "avy_order_received",
  ready: "avy_order_ready",
  refund: "avy_order_refunded",
} as const;
export function guestWhatsAppEnabled(env: Env) {
  return (
    env.GUEST_WHATSAPP_ENABLED === "true" &&
    !!env.GUEST_WHATSAPP_TOKEN &&
    /^\d+$/.test(env.GUEST_WHATSAPP_PHONE_ID ?? "") &&
    /^v\d+\.\d+$/.test(env.GUEST_WHATSAPP_GRAPH_VERSION ?? "")
  );
}
export async function sendGuestWhatsApp(
  env: Env,
  linkFor: (lang: string, id: string) => Promise<string>,
  onlyId?: string,
) {
  if (!guestWhatsAppEnabled(env)) return;
  const now = Date.now(),
    db = env.DB;
  // A timed-out Meta request can already have been accepted. Keep it for reconciliation.
  await db
    .prepare(
      "UPDATE guest_digital_chat SET state='review' WHERE state='sending' AND next_at<?",
    )
    .bind(now)
    .run();
  const rows = await db
    .prepare(
      "SELECT c.order_id,c.stage,o.whatsapp,o.lang,o.product_name FROM guest_digital_chat c JOIN guest_digital_orders o ON o.id=c.order_id WHERE c.state='queued' AND c.next_at<=? AND (? IS NULL OR c.order_id=?) AND (c.stage='refund' OR o.revoked_at IS NULL) ORDER BY c.next_at LIMIT 4",
    )
    .bind(now, onlyId ?? null, onlyId ?? null)
    .all<{
      order_id: string;
      stage: keyof typeof templateNames;
      lang: string;
      product_name: string;
      whatsapp: string;
    }>();
  for (const o of rows.results) {
    const claim = await db
      .prepare(
        "UPDATE guest_digital_chat SET state='sending',next_at=? WHERE order_id=? AND stage=? AND state='queued' AND next_at<=?",
      )
      .bind(now + 120000, o.order_id, o.stage, now)
      .run();
    if (!claim.meta.changes) continue;
    const link =
      o.stage === "refund"
        ? "https://avyron.ro"
        : await linkFor(o.lang, o.order_id);
    try {
      const response = await fetch(
        "https://graph.facebook.com/" +
          env.GUEST_WHATSAPP_GRAPH_VERSION +
          "/" +
          env.GUEST_WHATSAPP_PHONE_ID +
          "/messages",
        {
          method: "POST",
          headers: {
            authorization: "Bearer " + env.GUEST_WHATSAPP_TOKEN,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: o.whatsapp.slice(1),
            type: "template",
            template: {
              name: templateNames[o.stage],
              language: { code: o.lang === "en" ? "en_US" : "ro" },
              components: [
                {
                  type: "body",
                  parameters: [o.product_name, o.order_id, link].map(
                    (text) => ({ type: "text", text }),
                  ),
                },
              ],
            },
          }),
          signal: AbortSignal.timeout(10000),
        },
      );
      const body = (await response.json()) as { messages?: { id: string }[] };
      const id = body.messages?.[0]?.id;
      await db
        .prepare(
          "UPDATE guest_digital_chat SET state=?,provider_id=?,next_at=? WHERE order_id=? AND stage=? AND state='sending'",
        )
        .bind(
          response.ok && id
            ? "accepted"
            : response.status === 429
              ? "queued"
              : "review",
          id ?? null,
          Date.now() + 900000,
          o.order_id,
          o.stage,
        )
        .run();
    } catch {
      await db
        .prepare(
          "UPDATE guest_digital_chat SET state='review' WHERE order_id=? AND stage=? AND state='sending'",
        )
        .bind(o.order_id, o.stage)
        .run();
    }
  }
}
