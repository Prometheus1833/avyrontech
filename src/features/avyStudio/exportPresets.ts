import type { StudioExportKey } from "@/shared/digitalExports";
import { exportGuides } from "./exportGuides";

type Preset = { label: string; fields: Record<string, string> };
export function exportPresets(item: StudioExportKey, en: boolean): Preset[] {
  const t = (ro: string, english: string) => en ? english : ro;
  const base = { label: t("Atelier Nord", "North Studio"), fields: exportGuides[item].example(en) };
  switch (item) {
    case "meniu-digital": return [base,
      { label: t("Cafenea", "Coffee shop"), fields: { name: t("Cafeaua de dimineață", "Morning coffee"), lines: "Espresso · 12 RON\nFlat white · 18 RON\nCold brew · 20 RON" } },
      { label: t("Cină de sezon", "Seasonal dinner"), fields: { name: t("Meniu de toamnă", "Autumn menu"), lines: t("Supă de dovleac · 24 RON\nTartă cu pere · 18 RON", "Pumpkin soup · 24 RON\nPear tart · 18 RON") } }];
    case "studio-produse": return [base,
      { label: t("Colecție textilă", "Textile collection"), fields: { name: t("Colecția de in", "The linen collection"), lines: t("Față de masă|120 RON\nȘervet|25 RON", "Tablecloth|120 RON\nNapkin|25 RON") } },
      { label: t("Ediții de artă", "Art editions"), fields: { name: t("Printuri numerotate", "Numbered prints"), lines: t("Gravură A4|80 RON\nGravură A3|140 RON", "A4 etching|80 RON\nA3 etching|140 RON") } }];
    case "evenimente-digitale": return [base,
      { label: t("Vernisaj", "Exhibition opening"), fields: { name: t("Deschiderea expoziției", "Exhibition opening"), date: "2027-09-10", location: t("Sala de expoziții", "Exhibition hall") } },
      { label: t("Întâlnire de familie", "Family gathering"), fields: { name: t("Picnic în familie", "Family picnic"), date: "2027-06-12", location: t("Grădina de vară", "Summer garden") } }];
    case "identitate-documentara": return [base,
      { label: t("Birou de arhitectură", "Architecture practice"), fields: { name: "Alex Martin", company: "Forma", email: "alex@example.com" } },
      { label: t("Studio foto", "Photo studio"), fields: { name: "Lia Marin", company: "Obscura", email: "lia@example.com" } }];
    case "logo-profesional": return [base,
      { label: t("Marcă editorială", "Editorial brand"), fields: { name: "Folio", color: "#732c44" } },
      { label: t("Marcă botanică", "Botanical brand"), fields: { name: "Silva", color: "#205746" } }];
    default: return [base];
  }
}
