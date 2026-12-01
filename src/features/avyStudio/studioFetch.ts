import { cfAuth } from "@/lib/cfAuth";

export const studioProject = "https://rwfnnjftbcykcapymvbu.supabase.co";

export async function studioFetch(path: string, init: RequestInit & { signal: AbortSignal }) {
  const url = new URL(path, studioProject);
  if (url.origin !== studioProject) throw new Error("Unexpected Studio destination");
  const { access_token } = await cfAuth.request<{ access_token: string }>("/api/auth/studio-token", {
    method: "POST", signal: init.signal,
  });
  if (!access_token) throw new Error("Missing Studio identity");
  const headers = new Headers(init.headers);
  headers.set("apikey", import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY);
  headers.set("authorization", "Bearer " + access_token);
  return fetch(url.href, { ...init, headers, credentials: "omit", redirect: "error", cache: "no-store" });
}

export async function ensureStudioWorkspace(owner: string, signal: AbortSignal) {
  const response = await studioFetch("/rest/v1/avy_studio_workspaces?on_conflict=owner_id", {
    signal, method: "POST",
    headers: { "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify({ owner_id: owner, display_name: "Workspace" }),
  });
  if (!response.ok) throw new Error("Workspace could not be initialized");
}
