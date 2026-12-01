export const studioExports = {
  "logo-profesional": {
    ro: "Logotip tipografic SVG",
    en: "SVG wordmark",
    formats: ["svg"],
    fields: [
      ["name", "Nume de marcă", "Brand name"],
      ["color", "Culoare", "Colour"],
    ],
  },
  "identitate-documentara": {
    ro: "Semnătură profesională pentru e-mail",
    en: "Professional email signature",
    formats: ["html", "txt"],
    fields: [
      ["name", "Nume", "Name"],
      ["company", "Companie", "Company"],
      ["email", "E-mail profesional", "Business email"],
    ],
  },
  "carte-de-vizita": {
    ro: "Carte de vizită digitală",
    en: "Digital business card",
    formats: ["vcf", "svg", "html", "back.svg"],
    fields: [
      ["name", "Nume", "Name"],
      ["company", "Companie", "Company"],
      ["email", "E-mail profesional", "Business email"],
      ["phone", "Telefon", "Phone"],
    ],
  },
  "meniu-digital": {
    ro: "Meniu digital imprimabil",
    en: "Printable digital menu",
    formats: ["html", "txt"],
    fields: [
      ["name", "Numele localului", "Restaurant name"],
      [
        "lines",
        "Preparate și prețuri, câte unul pe rând",
        "Dishes and prices, one per line",
      ],
    ],
  },
  "evenimente-digitale": {
    ro: "Invitație pentru calendar",
    en: "Calendar invitation",
    formats: ["ics", "txt"],
    fields: [
      ["name", "Numele evenimentului", "Event name"],
      ["date", "Data evenimentului", "Event date"],
      ["location", "Loc", "Location"],
    ],
  },
  "studio-produse": {
    ro: "Catalog de produse",
    en: "Product catalogue",
    formats: ["csv", "html", "json"],
    fields: [
      ["name", "Numele catalogului", "Catalogue name"],
      [
        "lines",
        "Denumire și preț, separate prin |, câte un produs pe rând",
        "Name and price separated by |, one product per line",
      ],
    ],
  },
} as const;
export type StudioExportKey = keyof typeof studioExports;
export function isStudioExport(key: string): key is StudioExportKey {
  return Object.prototype.hasOwnProperty.call(studioExports, key);
}
