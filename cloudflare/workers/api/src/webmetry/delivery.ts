import { origin, type Lang } from "../../../../../src/shared/webmetry";
import { randomHex, sha256 } from "../security";
import { allowed, unlocked } from "./commerce";

type Notice = { subject: string; text: string; path: string };
export type Mailbox = Map<string, Notice>;
export type SendNotice = (mail: {
  to: string;
  subject: string;
  text: string;
}) => Promise<boolean>;
export const guestId = async (id: string, proof: string) =>
  "guest-" + (await sha256(proof + "|" + id));
const day = 86400000;
// A failure after the reservation needs reconciliation. A repeat handler must
// never send a second message when provider acceptance is uncertain.
export async function notifyReport(
  db: D1Database,
  id: string,
  owner: string,
  lang: Lang,
  channel: Mailbox | SendNotice,
) {
  const guest = owner.startsWith("guest-");
  const contact = await db
    .prepare(
      `SELECT r.project, CASE WHEN ?=1 AND u.disabled_at IS NOT NULL THEN b.invoice_email
 WHEN u.disabled_at IS NULL AND u.email_verified=1 THEN u.email END AS email
 FROM webmetry_runs r JOIN users u ON u.id=r.owner LEFT JOIN billing_profiles b ON b.user_id=u.id
 WHERE r.id=? AND r.owner=? AND r.state IN ('ready','partial')`,
    )
    .bind(+guest, id, owner)
    .first<{ email: string | null; project: string | null }>();
  if (
    !contact?.email ||
    !(await allowed(db, owner, contact.project)) ||
    !(await unlocked(db, owner, id))
  )
    return;
  const token = guest ? randomHex(32) : "",
    now = Date.now();
  const row = await db
    .prepare(
      "INSERT INTO webmetry_deliveries(run,owner,lang,state,access_hash,created,expires) VALUES(?,?,?,'processing',?,?,?) ON CONFLICT(run) DO NOTHING RETURNING run",
    )
    .bind(id, owner, lang, guest ? await sha256(token) : null, now, now + day)
    .first();
  if (!row) return;
  const path =
    (lang === "en" ? "/en" : "") +
    "/report/" +
    id +
    (guest ? "#access=" + token : "");
  const ro = lang === "ro";
  const subject = ro
    ? "Raportul tău Webmetry este gata"
    : "Your Webmetry report is ready";
  const access = guest
    ? ro
      ? "Linkul privat poate fi folosit o singură dată în următoarele 24 de ore. Nu îl distribui."
      : "This private link works once in the next 24 hours. Do not share it."
    : ro
      ? "Autentifică-te în contul AVYRON folosit la analiză."
      : "Sign in with the AVYRON account used for the audit.";
  const text = [
    subject,
    access,
    ro
      ? "Vezi prioritățile, dovezile și recomandările. Descarcă PDF-ul pentru a păstra o copie."
      : "Review the priorities, evidence and fixes. Download the PDF to keep a copy.",
    origin + path,
  ].join("\n\n");
  let state = "review";
  try {
    if (typeof channel === "function") {
      if (await channel({ to: contact.email, subject, text }))
        state = "accepted";
    } else {
      channel.set(id, { subject, text, path });
      state = "simulated";
    }
  } finally {
    await db
      .prepare(
        "UPDATE webmetry_deliveries SET state=? WHERE run=? AND state='processing'",
      )
      .bind(state, id)
      .run();
  }
}
