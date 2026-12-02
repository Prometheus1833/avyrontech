export const documentLayouts = {
  classic: { ro: "Fișă clasică", en: "Classic sheet", css: "" },
  editorial: { ro: "Album editorial", en: "Editorial album", css: "body{font-family:Georgia,serif;background:#fffaf0;color:#332b21}h1{font-size:2.5rem}section{border-color:#95764e}" },
  register: { ro: "Registru compact", en: "Compact register", css: "section{padding:.5rem 0}dl{display:grid;grid-template-columns:minmax(5rem,1fr) 2fr;gap:.35rem 1rem}dd{margin:0}dt,dd{border-bottom:1px solid #ccd5dc}h2{font-size:1.15rem}" },
  portfolio: { ro: "Portofoliu", en: "Portfolio", css: "h1{border-left:.35rem solid #247a70;padding-left:1rem}section{padding:1rem;border:1px solid #aac5c1;margin:1rem 0;border-radius:.6rem}h2{color:#184e48}" },
} as const;
export type DocumentLayout = keyof typeof documentLayouts;
export function isDocumentLayout(value: unknown): value is DocumentLayout {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(documentLayouts, value);
}
