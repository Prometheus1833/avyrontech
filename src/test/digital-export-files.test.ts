import { describe, it, expect } from "vitest";
import {
  generateDigitalFile,
  validFields,
} from "../../cloudflare/workers/api/src/digitalExportFiles";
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
