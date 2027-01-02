import { cfAuth } from "@/lib/cfAuth";
import { wm } from "@/shared/webmetry";

export const loopback = () =>
  typeof window !== "undefined" && location.hostname === "127.0.0.1";
export const publicCall = async <T>(
  method: string,
  data?: unknown,
  account = false,
): Promise<T> => {
  const path =
    (account ? "/api/compliance/account/v2/" : "/api/public/compliance/v2/") +
    method;
  const init: RequestInit = {
    method: data ? "POST" : "GET",
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(14000),
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
  };
  if (account && !loopback()) {
    if (location.hostname !== wm.host) throw Error("offline");
    return cfAuth.request<T>(path, init);
  }
  if (!loopback() && location.hostname !== wm.host) throw Error("offline");
  const res = await fetch(path, {
    ...init,
    credentials: "same-origin",
  });
  const result = (await res.json()) as T & { error?: { code?: string } };
  if (!res.ok) throw Error(result?.error?.code || "offline");
  return result;
};
export const own = <T>(path: string, data?: unknown) =>
  publicCall<T>(path, data, true);
// The tab remembers only a deadline. Recovery requires the matching host-only
// HttpOnly cookie. When storage is denied the proof lives in this page only.
type TabProof = { until: number; value?: string };
const memory = new Map<string, TabProof>();
export function save(id: string, value?: string) {
  const k = "wm.v2." + id,
    until = Date.now() + 86400000;
  if (value) memory.set(k, { value, until });
  else memory.delete(k);
  try {
    sessionStorage.removeItem("wm." + id);
    if (value) sessionStorage.setItem(k, String(until));
    else sessionStorage.removeItem(k);
  } catch {
    /* Memory-only fallback */
  }
}
export function read(id: string): TabProof | undefined {
  const k = "wm.v2." + id,
    item = memory.get(k);
  if (item && item.until > Date.now()) return item;
  memory.delete(k);
  try {
    const until = Number(sessionStorage.getItem(k));
    if (Number.isFinite(until) && until > Date.now()) return { until };
    sessionStorage.removeItem(k);
  } catch {
    /* Storage denied */
  }
}
export function secret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
