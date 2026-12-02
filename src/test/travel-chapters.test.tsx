import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Hono } from "hono";
import { travelChaptersRouter } from "../../cloudflare/workers/api/src/travelChapters";
import type { AppBindings } from "../../cloudflare/workers/api/src/types";
import { runAiCore } from "../../cloudflare/workers/api/src/aiCore";
import { checkRateLimit } from "../../cloudflare/workers/api/src/antispam";
import { cfAuth } from "@/lib/cfAuth";
import TravelChapterSuggestions from "@/features/avyStudio/TravelChapterSuggestions";
import { albumHtml, type Stop } from "@/features/avyStudio/travelAlbum";
vi.mock("../../cloudflare/workers/api/src/aiCore", () => ({
  runAiCore: vi.fn(),
}));
vi.mock("../../cloudflare/workers/api/src/antispam", () => ({
  checkRateLimit: vi.fn(),
}));
const itinerary = [
  { date: "2027-01-01", place: "Iași" },
  { date: "2027-01-02", place: "Brașov" },
];
const payload = {
  consent: true,
  includeNotes: false,
  lang: "ro",
  stops: itinerary,
};
const titles = { chapters: [{ start: 1, title: "Orașe din România" }] };
const env = {
  AI: {},
  DB: {
    prepare: () => ({
      first: async () => ({ system_prompt: "Chapters only." }),
    }),
  },
} as unknown as AppBindings["Bindings"];
const ask = (body: unknown, owner = "alice", staff = false) => {
  const app = new Hono<AppBindings>();
  app.use("*", async (c, next) => {
    c.set("userId", owner);
    c.set("roles", staff ? ["staff"] : ["user"]);
    await next();
  });
  app.route("/", travelChaptersRouter);
  return app.request(
    "/api/studio/travel/chapters",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    env,
  );
};
beforeEach(() => {
  vi.mocked(checkRateLimit).mockResolvedValue({ ok: true });
  vi.mocked(runAiCore).mockResolvedValue({
    output: { response: JSON.stringify(titles) },
    model: "fixture",
    role: "primary",
    maxTokens: 400,
    estimatedNeurons: 20,
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
it("checks account, opt-in and payload before invoking the financially guarded model", async () => {
  expect((await ask(payload, "")).status).toBe(401);
  expect((await ask(payload, "admin", true)).status).toBe(403);
  for (const body of [
    { ...payload, consent: false },
    { ...payload, stops: [{ ...itinerary[0], lat: 48 }, itinerary[1]] },
    { ...payload, stops: [{ ...itinerary[0], note: "private" }, itinerary[1]] },
  ])
    expect((await ask(body)).status).toBe(400);
  expect(runAiCore).not.toHaveBeenCalled();
  const res = await ask(payload);
  expect(await res.json()).toEqual(titles);
  expect(res.headers.get("cache-control")).toContain("no-store");
  expect(vi.mocked(runAiCore).mock.calls[0][0]).toMatchObject({
    freeOnly: true,
    agentSlug: "travel-chapters",
    priority: "user",
  });
  vi.mocked(checkRateLimit).mockResolvedValue({ ok: false });
  expect((await ask(payload)).status).toBe(429);
  expect(runAiCore).toHaveBeenCalledTimes(1);
});
it("rejects incomplete or reordered boundaries", async () => {
  vi.mocked(runAiCore).mockResolvedValue({
    output: { response: { chapters: [{ start: 2, title: "A" }] } },
    model: "fixture",
    role: "primary",
    maxTokens: 400,
    estimatedNeurons: 20,
  });
  expect((await ask(payload)).status).toBe(503);
});
it("submits only chosen fields, waits for approval and keeps chapter names optional in exports", async () => {
  const stops: Stop[] = itinerary.map((s, i) => ({
    ...s,
    id: "id" + i,
    note: "Private note",
    currency: "RON",
    cost: 123,
    lat: 48,
    lon: 24,
    media: null,
  }));
  const apply = vi.fn();
  const request = vi.spyOn(cfAuth, "request").mockResolvedValue(titles);
  render(<TravelChapterSuggestions ro stops={stops} apply={apply} />);
  fireEvent.click(screen.getByText("Organizează etapele cu AI"));
  for (const s of itinerary)
    fireEvent.click(screen.getByLabelText(s.place + " · " + s.date));
  fireEvent.click(
    screen.getByRole("button", {
      name: "Trimite selecția și propune capitole",
    }),
  );
  await screen.findByText("Orașe din România");
  expect(JSON.parse(String(request.mock.calls[0][1]?.body))).toEqual(payload);
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Aplică aceste capitole" }),
  );
  expect(apply.mock.calls[0][0].get("id1")).toBe("Orașe din România");
  const journal = {
    version: "avy-travel-v1" as const,
    title: "Jurnal",
    stops: [{ ...stops[0], chapter: "Orașe din România" }],
  };
  const opts = { costs: false, maps: false, media: false };
  expect(albumHtml(journal, new Set(["id0"]), opts, "ro")).not.toContain(
    "Orașe din România",
  );
  expect(
    albumHtml(journal, new Set(["id0"]), { ...opts, chapters: true }, "ro"),
  ).toContain("Orașe din România");
});

it("previews only the selected note excerpts and drops a stale suggestion after changing consent",async()=>{
 const stops:Stop[]=itinerary.map((s,i)=>({...s,id:"stop"+i,note:"n".repeat(300)+"sensitive-tail",currency:"RON",cost:null,lat:null,lon:null,media:null}));
 const request=vi.spyOn(cfAuth,"request").mockResolvedValue(titles);
 render(<TravelChapterSuggestions ro stops={stops} apply={vi.fn()}/>);
 fireEvent.click(screen.getByText("Organizează etapele cu AI"));
 for(const s of itinerary)fireEvent.click(screen.getByLabelText(s.place+" · "+s.date));
 const consent=screen.getByLabelText(/Include primele 300/);
 fireEvent.click(consent);
 fireEvent.click(screen.getByText("Vezi fragmentele care vor fi trimise"));
 expect(screen.getAllByText("n".repeat(300))).toHaveLength(2);
 fireEvent.click(screen.getByRole("button",{name:"Trimite selecția și propune capitole"}));
 await screen.findByText("Orașe din România");
 expect(request.mock.calls[0][1]?.body).not.toContain("sensitive-tail");
 fireEvent.click(consent);
 expect(screen.queryByRole("button",{name:"Aplică aceste capitole"})).toBeNull();
});
