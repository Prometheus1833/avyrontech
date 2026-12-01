import { describe, it, expect } from "vitest";
import {
  albumHtml,
  parseJournal,
  orderedStops,
  type Stop,
} from "@/features/avyStudio/travelAlbum";
const stop: Stop = {
  id: "03ee51ca-6934-4dca-af31-8e0071d39add",
  date: "2027-03-01",
  place: "Iași",
  note: "<script>alert(1)</script>",
  cost: 35,
  currency: "RON",
  lat: 47,
  lon: 27,
  media: { type: "image/jpeg", data: "YWJjZA==" },
};
const earliest: Stop = {
  ...stop,
  id: "b3676150-f9b2-4c90-9264-050ecefb2bb8",
  date: "2027-01-01",
  place: "Arad",
};
const journal = {
  version: "avy-travel-v1" as const,
  title: "Album <1>",
  stops: [stop, earliest],
};
describe("portable travel journal", () => {
  it("sorts dates without reordering a saved journal", () => {
    expect(orderedStops(journal.stops)).toEqual([earliest, stop]);
    expect(journal.stops[0]).toBe(stop);
  });
  it("rejects malformed or duplicate stops", () => {
    for (const s of [
      { ...stop, date: "2027-02-31" },
      { ...stop, lon: null },
      { ...stop, lon: 181 },
      { ...stop, media: { type: "text/html", data: "YWJjZA==" } },
      { ...stop, media: { type: "image/jpeg", data: 'a"><script>' } },
    ]) {
      expect(() =>
        parseJournal(JSON.stringify({ ...journal, stops: [s] })),
      ).toThrow();
    }
    expect(() =>
      parseJournal(JSON.stringify({ ...journal, stops: [stop, stop] })),
    ).toThrow();
  });
  it("exports the chosen stop and optional details independently", () => {
    const html = (options: { maps: boolean; costs: boolean; media: boolean }) =>
      albumHtml(journal, new Set([stop.id]), options, "ro");
    const basic = html({ maps: false, costs: false, media: false });
    expect(basic).toContain("&lt;script&gt;");
    expect(basic).not.toContain("Arad");
    expect(basic).not.toContain("<img");
    expect(basic).not.toContain("RON");
    expect(basic).not.toContain("openstreetmap");
    const withData = html({ maps: true, costs: true, media: true });
    expect(withData).toContain("mlat=47&amp;mlon=27");
    expect(withData).toContain("35 RON");
    expect(withData).toContain("data:image/jpeg;base64,YWJjZA==");
  });
});
