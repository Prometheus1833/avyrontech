import { describe, it, expect } from "vitest";
import {
  generateDigitalFile,
  validFields,
} from "../shared/digitalExportFiles";
const exportFile=(key:Parameters<typeof generateDigitalFile>[0],format:string,fields:Record<string,string>)=>generateDigitalFile(key,format,fields,"test",Date.UTC(2026,1,2),"ro").content;
describe("generated product formats", () => {
  it("encodes calendars and rejects invalid dates", () => {
    const event = {
      name: "Lansare, Atelier",
      location: "Iași",
      date: "2026-03-04",
    };
    expect(exportFile("evenimente-digitale", "ics", event)).toContain(
      "DTSTART;VALUE=DATE:20260304",
    );
    expect(
      validFields("evenimente-digitale", { ...event, date: "2026-02-31" }),
    ).toBe(false);
  });
  it("escapes catalogue text and spreadsheet formulas", () => {
    const data = { name: "A&B", lines: "=1+1|20 lei\nCeai <verde>|15 lei" };
    expect(exportFile("studio-produse", "csv", data)).toContain("'=1+1");
    expect(exportFile("studio-produse", "html", data)).toContain(
      "Ceai &lt;verde&gt;",
    );
    expect(
      validFields("studio-produse", { ...data, lines: "fără separator" }),
    ).toBe(false);
  });
  it("creates distinct wordmark, menu and signature files", () => {
    expect(
      exportFile("logo-profesional", "svg", {
        name: "Studio",
        color: "#123abc",
      }),
    ).toContain('fill="#123abc"');
    expect(
      exportFile("meniu-digital", "html", {
        name: "Meniu",
        lines: "Supă · 20 lei",
      }),
    ).toContain("Supă · 20 lei");
    expect(
      exportFile("identitate-documentara", "txt", {
        name: "Ana",
        company: "Studio",
        email: "ana@example.test",
      }),
    ).toBe("Ana\r\nStudio\r\nana@example.test");
  });
});

it("retains contact data across print layouts and validates optional order fields", async () => {
  const { cardTemplates } = await import("@/shared/cardTemplates");
  const original = { name: "Ana", company: "Arțar", email: "ana@example.test", phone: "+40712345678" };
  const contact = exportFile("carte-de-vizita", "vcf", original);
  for (const template of cardTemplates) {
    const data = { ...original, template: template.id, size: "compact", orientation: "portrait", bleed: "3" };
    const svg = exportFile("carte-de-vizita", "svg", data);
    expect(svg).toContain('width="61mm" height="91mm"');
    expect(svg).toContain(template.background);
    expect(exportFile("carte-de-vizita", "html", data)).toContain(template.background);
    expect(exportFile("carte-de-vizita", "vcf", data)).toBe(contact);
  }
  expect(exportFile("carte-de-vizita", "svg", original)).toContain('width="90mm" height="50mm"');
  expect(validFields("carte-de-vizita", { ...original, template: "unknown" })).toBe(false);
  expect(validFields("carte-de-vizita", { ...original, bleed: "-1" })).toBe(false);
  expect(validFields("carte-de-vizita", { ...original, other: "extra" })).toBe(false);
});

it("prints the selected QR destination and honours the off switch", () => {
  const fields = { name: "Ana", company: "Arțar", email: "ana@example.test", phone: "+40712345678" };
  const website = { ...fields, qrMode: "on", qrUrl: "https://example.test/profil" };
  expect(exportFile("carte-de-vizita", "svg", website)).not.toEqual(exportFile("carte-de-vizita", "svg", fields));
  expect(exportFile("carte-de-vizita", "svg", { ...fields, qrMode: "off" })).not.toContain('shape-rendering="crispEdges"');
  expect(exportFile("carte-de-vizita", "vcf", website)).toContain("URL:https://example.test/profil");
  expect(validFields("carte-de-vizita", { ...website, qrUrl: "javascript:alert(1)" })).toBe(false);
});

it("retains a generated print background on both SVG faces and in a reopened draft", async () => {
  const { parseDesignDraft } = await import("@/features/avyStudio/designDraft");
  const fields = { name: "Ana", company: "Arțar", email: "ana@example.test", phone: "+40712345678",
    qrMode: "on", qrUrl: "https://example.test/atelier", artwork: "data:image/jpeg;base64,/9j/2Q==" };
  const draft = parseDesignDraft(JSON.stringify({version:1, service:"carte-de-vizita", fields}), "carte-de-vizita");
  expect(draft.fields).toMatchObject(fields);
  for (const format of ["svg", "back.svg"]) expect(exportFile("carte-de-vizita", format, draft.fields)).toContain(fields.artwork);
  expect(validFields("carte-de-vizita", { ...fields, artwork: "https://example.test/image" })).toBe(false);
});

it("prints the configured menu pages, QR artwork and physical format", async () => {
  const {menuArtwork} = await import("@/shared/menuArtwork");
  const fields={name:"Atelier & spa",lines:Array.from({length:8},(_,i)=>`Ritual ${i} · 70 lei`).join("\n"),menuFormat:"stand",menuQr:"https://example.test/booking",layout:"botanical"};
  const pages=menuArtwork(fields,false);
  expect(pages).toHaveLength(2);
  const html=exportFile("meniu-digital","html",fields);
  for(const page of pages) expect(html).toContain(page);
  expect(html).toContain("@page{size:105mm 296mm");
  expect(html).toContain('shape-rendering="crispEdges"');
  expect(html).toContain("Atelier &amp; spa");
  expect(exportFile("meniu-digital","txt",fields)).toContain(fields.menuQr);
});

it("retains manual pages, both covers and allergen details through the menu draft and export", async () => {
  const { blankMenuItem, menuLines, readMenuComposition, parseMenuComposition } = await import("@/shared/menuComposition");
  const { parseDesignDraft } = await import("@/features/avyStudio/designDraft");
  const composition = {
    ...readMenuComposition({ menuFormat: "sheet" }), front: true, back: true,
    coverTitle: "Casa <Verde>", coverSubtitle: "Meniul de primăvară", backText: "Rezervări pe site",
    footer: "Prețurile sunt în lei",
    pages: [
      { title: "Calde", items: [{ ...blankMenuItem(), name: "Supă & pâine", price: "20 lei", portion: "300 ml", allergens: "Gluten" }] },
      { title: "Desert", items: [{ ...blankMenuItem(), name: "Tartă", price: "23 lei", description: "De casă" }] },
    ],
  };
  const fields = { name: "Meniul casei", menuFormat: "sheet", menuComposition: JSON.stringify(composition), lines: menuLines(composition) };
  const draft = parseDesignDraft(JSON.stringify({version:1, service:"meniu-digital", fields}), "meniu-digital");
  expect(parseMenuComposition(draft.fields.menuComposition)).toEqual(composition);
  const html = exportFile("meniu-digital", "html", draft.fields);
  expect([...html.matchAll(/data-menu-page="([^"]+)"/g)].map(match => match[1])).toEqual(["front", "content", "content", "back"]);
  expect(html).toContain("Casa &lt;Verde&gt;");
  expect(html).toContain("Alergeni: Gluten");
  expect(html).toContain("Prețurile sunt în lei");
  expect(exportFile("meniu-digital", "txt", draft.fields)).toContain("Desert\r\nTartă · 23 lei");
  expect(validFields("meniu-digital", { ...fields, lines:"Altă poziție · 1 leu" })).toBe(false);
  expect(validFields("meniu-digital", { ...fields, menuComposition:"{}" })).toBe(false);

  const quotedItem = { ...blankMenuItem(), name: '"'.repeat(65), price: '"'.repeat(24), description: '"'.repeat(35) };
  const longMenu = { ...composition, pages: [{ title: "", items: Array.from({ length: 29 }, () => quotedItem) }] };
  const longFields = { ...fields, menuComposition: JSON.stringify(longMenu), lines: menuLines(longMenu) };
  const raw = JSON.stringify({ version: 1, service: "meniu-digital", fields: longFields });
  expect(raw.length).toBeGreaterThan(20000);
  expect(parseDesignDraft(raw, "meniu-digital").fields).toEqual(longFields);
  expect(validFields("meniu-digital", longFields)).toBe(true);
});
