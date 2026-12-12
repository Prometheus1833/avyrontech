// @vitest-environment node
import { Hono } from "hono";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { studioIdeaRouter } from "../../cloudflare/workers/api/src/studioExampleIdea";
import { runAiCore } from "../../cloudflare/workers/api/src/aiCore";
import { checkRateLimit } from "../../cloudflare/workers/api/src/antispam";
import type { AppBindings } from "../../cloudflare/workers/api/src/types";
vi.mock("../../cloudflare/workers/api/src/aiCore", () => ({
  runAiCore: vi.fn(),
}));
vi.mock("../../cloudflare/workers/api/src/antispam", () => ({
  checkRateLimit: vi.fn(),
}));
const good = { service: "carte-de-vizita", lang: "ro" };
function request(
  body: unknown,
  owner = "one",
  plans: string[] = [],
  verified = true,
) {
  const app = new Hono<AppBindings>();
  app.use("*", async (c, next) => {
    c.set("userId", owner);
    await next();
  });
  app.route("/", studioIdeaRouter);
  const statement = {
    bind: () => statement,
    first: async () => (verified ? {} : null),
    all: async () => ({
      results: plans.map((plan) => ({ plan, expires_at: null })),
    }),
  };
  return app.request(
    "/api/studio/example-idea",
    {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
    },
    { AI: {}, DB: { prepare: () => statement } },
  );
}
describe("Studio project ideas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(checkRateLimit).mockResolvedValue({ ok: true });
    vi.mocked(runAiCore).mockResolvedValue({
      output: { response: "Atelierul folosește un carton texturat." },
      role: "primary",
      model: "local",
      estimatedNeurons: 60,
      maxTokens: 160,
    });
  });
  it.each([
    ["free", 1],
    ["pro", 3],
    ["studio", 8],
  ] as const)("limits %s at the account boundary", async (plan, limit) => {
    const result = await request(good, "one", [plan]);
    expect(result.status).toBe(200);
    expect(await result.json()).toMatchObject({ limit });
    expect(checkRateLimit).toHaveBeenCalledWith(expect.anything(), [
      expect.objectContaining({ key: "studio-idea:user:one", limit }),
      expect.objectContaining({ limit: 48 }),
    ]);
    expect(runAiCore).toHaveBeenCalledWith(
      expect.objectContaining({ freeOnly: true, requestedMaxTokens: 160 }),
    );
  });
  it("requires a verified account and accepts only known services and language", async () => {
    expect((await request(good, "")).status).toBe(401);
    expect((await request(good, "one", [], false)).status).toBe(403);
    expect((await request({ ...good, plan: "studio" })).status).toBe(400);
    expect((await request({ ...good, service: "unknown" })).status).toBe(400);
    expect((await request({ ...good, service: "calculator-costuri" })).status).toBe(400);
    expect((await request({ ...good, direction: "handover" })).status).toBe(400);
    expect(runAiCore).not.toHaveBeenCalled();
  });
  it("uses only the selected editorial direction from the service family", async () => {
    expect((await request({...good, direction:"legibility"})).status).toBe(200);
    expect(runAiCore).toHaveBeenCalledWith(expect.objectContaining({input:{messages:[{role:"user",content:expect.stringContaining("Small-size legibility")}]}}));
  });
  it("does not run inference when the account or platform is capped", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue({ ok: false, retryAfter: 500 });
    const result = await request(good);
    expect(result.status).toBe(429);
    expect(result.headers.get("Retry-After")).toBe("500");
    expect(runAiCore).not.toHaveBeenCalled();
  });
});

it("gates visual examples by plan and validates generated binary before returning it", async () => {
  vi.clearAllMocks();
  expect((await request({ ...good, format: "image" })).status).toBe(402);
  expect(runAiCore).not.toHaveBeenCalled();
  vi.mocked(checkRateLimit).mockResolvedValue({ ok: true });
  vi.mocked(runAiCore).mockResolvedValue({
    output: { image: "bm90YW5pbWFnZQ==" },
    role: "image",
    estimatedNeurons: 27,
    maxTokens: 0,
    model: "fixture",
  });
  expect(
    (await request({ ...good, format: "image" }, "one", ["pro"])).status,
  ).toBe(503);
  expect(runAiCore).toHaveBeenCalledWith(
    expect.objectContaining({
      role: "image",
      freeOnly: true,
      imageDimensions: { width: 512, height: 512 },
    }),
  );
});
it("returns the validated preview for a Studio entitlement", async () => {
  vi.mocked(checkRateLimit).mockResolvedValue({ ok: true });
  const image =
    "iVBORw0KGgoAAAANSUhEUgAAAgAAAAIAAQAAAADcA+lXAAAANklEQVR4nO3BAQEAAACCIP+vbkhAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB8G4IAAAHSeInwAAAAAElFTkSuQmCC";
  vi.mocked(runAiCore).mockResolvedValue({
    output: { image },
    role: "image",
    estimatedNeurons: 27,
    maxTokens: 0,
    model: "fixture",
  });
  const result = await request({ ...good, format: "image", backgroundPrompt: "Metal relief in blue" }, "one", ["studio"]);
  const call = vi.mocked(runAiCore).mock.calls.at(-1)![0];
  const { multipart } = call.input as {multipart: {body: ReadableStream; contentType: string}};
  const form = await new Response(multipart.body, {headers: {"Content-Type": multipart.contentType}}).formData();
  expect(form.get("prompt")).toContain("Metal relief in blue");
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({
    image: "data:image/png;base64," + image,
    limit: 2,
  });
});
