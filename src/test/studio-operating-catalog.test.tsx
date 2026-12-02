import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import StudioInventory from "@/components/dashboard/StudioInventory";
import { parseDesignDraft, initialCardFields } from "@/features/avyStudio/designDraft";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("lists hidden services only internally and checks a public offer on demand", async () => {
  const request = vi.fn().mockResolvedValueOnce(Response.json({offer: null}))
    .mockResolvedValueOnce(new Response("", {status:503}))
    .mockResolvedValueOnce(Response.json({offer:{amount:1950, revision:"r1"}}));
  vi.stubGlobal("fetch", request);
  render(<StudioInventory />);
  fireEvent.change(screen.getByLabelText("Vizibilitate"), {target:{value:"pending"}});
  fireEvent.change(screen.getByLabelText("Caută un serviciu"), {target:{value:"calculator"}});
  expect(screen.getByText("Calculator Costuri & Rentabilitate")).toBeVisible();
  expect(screen.queryByRole("link")).toBeNull();
  fireEvent.change(screen.getByLabelText("Vizibilitate"), {target:{value:"public"}});
  expect(screen.getByRole("status")).toHaveTextContent("Niciun serviciu găsit");
  fireEvent.change(screen.getByLabelText("Caută un serviciu"), {target:{value:"carte de vizita"}});
  expect(screen.getByRole("link")).toHaveAttribute("href","https://avyron.ro/carte-de-vizita");
  expect(request).not.toHaveBeenCalled();
  const item = within(screen.getByRole("listitem"));
  for (const result of ["Fără ofertă publică", "Verificarea a eșuat", "19,50"]) {
    fireEvent.click(item.getByRole("button", {name:"Verifică oferta"}));
    expect(await item.findByText(text => text.includes(result))).toBeVisible();
  }
  expect(request.mock.calls[0][0]).toMatch(/offers\/carte-de-vizita$/);
});

it("reopens private designs only in their intended configurator and ignores unrelated fields", () => {
  const fields = {...initialCardFields, name:"Marcă", company:"Client", size:"compact", accent:"#ffaa11", unrelated:"discard"};
  const draft = {version:1, title:"Marcă", service:"carte-de-vizita", fields};
  const result = parseDesignDraft(JSON.stringify(draft),"carte-de-vizita");
  expect(result.fields).toMatchObject({name:"Marcă", size:"compact", accent:"#ffaa11"});
  expect(result.fields).not.toHaveProperty("unrelated");
  expect(() => parseDesignDraft(JSON.stringify(draft),"card-digital-urgenta")).toThrow();
  expect(() => parseDesignDraft(JSON.stringify({...draft,fields:{name:[]}}),"carte-de-vizita")).toThrow();
  expect(() => parseDesignDraft(JSON.stringify({version:1,service:"meniu-digital",fields:{lines:"x\n".repeat(41)}}),"meniu-digital")).toThrow();
});

it("delivers the configured design and the exact invitation time, including UTC date rollover", async () => {
  const {generateDigitalFile} = await import("@/shared/digitalExportFiles");
  const invitation = {name:"Lansare", location:"Sala mare", date:"2027-03-20"};
  const timed = {...invitation, startTime:"00:15", utcOffset:"120", minutes:"90"};
  const calendar = (fields: Record<string,string>) => generateDigitalFile("evenimente-digitale","ics",fields,"order",0,"ro").content;
  expect(calendar(invitation)).toContain("DTSTART;VALUE=DATE:20270320");
  expect(calendar(timed)).toContain("DTSTART:20270319T221500Z\r\nDURATION:PT90M");
  expect(() => calendar({...timed,minutes:"99999"})).toThrow();
  expect(() => calendar({...invitation,startTime:"12:00"})).toThrow();
  const menu = {name:"Prânz",lines:"Supă · 18 lei",layout:"botanical"};
  expect(generateDigitalFile("meniu-digital","html",menu,"order",0,"ro").content).toContain("#eef4eb");
  expect(() => generateDigitalFile("meniu-digital","html",{...menu,layout:"other"},"order",0,"ro")).toThrow();
});
