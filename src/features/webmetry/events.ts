import { hasAnalyticsConsent } from "@/lib/cookieConsent";
import { wm } from "@/shared/webmetry";

type EventName =
  | "scan_started"
  | "scan_partial"
  | "preview_ready"
  | "explainer_opened"
  | "proof_opened"
  | "offer_selected"
  | "checkout_started"
  | "payment_confirmed"
  | "report_unlocked"
  | "retest_completed"
  | "service_contact_requested";
const emitted = new Set<string>();
// No automatic GA page view, user properties, report location, URL, title or recipient.
export function record(name: EventName, once?: string) {
  if (location.hostname !== wm.host || !hasAnalyticsConsent()) return;
  if (name === "payment_confirmed" && !once) return;
  const key = name + ":" + once;
  if (once && emitted.has(key)) return;
  if (once) emitted.add(key);
  window.dispatchEvent(
    new CustomEvent("avyron:webmetry", { detail: { name } }),
  );
}
