import { cfAuth } from "@/lib/cfAuth";

const project = "https://rwfnnjftbcykcapymvbu.supabase.co";

export async function studioFetch(path: string, init: RequestInit & { signal: AbortSignal }) {
  const url = new URL(path, project);
  if (url.origin !== project) throw new Error("Unexpected Studio destination");
  const { access_token } = await cfAuth.request<{ access_token: string }>("/api/auth/studio-token", {
    method: "POST", signal: init.signal,
  });
  if (!access_token) throw new Error("Missing Studio identity");
  const headers = new Headers(init.headers);
  headers.set("apikey", import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY);
  headers.set("authorization", "Bearer " + access_token);
  return fetch(url.href, { ...init, headers, credentials: "omit", redirect: "error", cache: "no-store" });
}
