import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it("shares bootstrap and does not refresh again after anonymous requests return 401", async () => {
  const fetcher = vi.fn(async (url: string) => new Response(null, {
    status: url.endsWith("/auth/refresh") ? 204 : 401,
  }));
  vi.stubGlobal("fetch", fetcher);
  const { cfAuth } = await import("@/lib/cfAuth");

  const responses = await Promise.all([
    cfAuth.raw("/api/commerce/cart"),
    cfAuth.raw("/api/notifications"),
    cfAuth.request("/api/auth/me").catch(error => error),
  ]);
  expect(responses.map(response => response.status)).toEqual([401, 401, 401]);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/auth/refresh"))).toHaveLength(1);
});

it("does not restore a refresh completed after logout", async () => {
  let finish!: (response: Response) => void;
  vi.stubGlobal("fetch", vi.fn((url: string) => url.endsWith("/auth/refresh")
    ? new Promise<Response>(resolve => { finish = resolve; })
    : Promise.resolve(new Response(null, { status: 204 }))));
  const { cfAuth } = await import("@/lib/cfAuth");

  const pending = cfAuth.refresh();
  await cfAuth.logout();
  finish(Response.json({ access_token: "stale-session", expires_in: 900 }));
  expect(await pending).toBe(false);
  expect(cfAuth.getToken()).toBeNull();
});
