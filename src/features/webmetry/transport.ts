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
    credentials: loopback() ? "same-origin" : "omit",
  });
  const result = (await res.json()) as T & { error?: { code?: string } };
  if (!res.ok) throw Error(result?.error?.code || "offline");
  return result;
};
export const own = <T>(path: string, data?: unknown) =>
  publicCall<T>(path, data, true);
const memory = new Map<string, string>();
export function save(id: string, value?: string) {
  const k = "wm." + id;
  if (value) memory.set(k, value);
  else memory.delete(k);
  try {
    if (value)
      sessionStorage.setItem(
        k,
        JSON.stringify({ value, until: Date.now() + 86400000 }),
      );
    else sessionStorage.removeItem(k);
  } catch {
    /* memory fallback */
  }
}
export function read(id: string): string | undefined {
  try {
    const r = JSON.parse(sessionStorage.getItem("wm." + id) || "null");
    if (r && r.until > Date.now()) return r.value;
  } catch {
    /* storage disabled */
  }
  return memory.get("wm." + id);
}
export function secret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
