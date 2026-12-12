type CardDesign = {
  id: string;
  ro: string;
  en: string;
  background: string;
  ink: string;
  accent: string;
  layout: "frame" | "horizon" | "spine" | "arc";
  serif?: boolean;
};

export const cardTemplates: readonly CardDesign[] = [
  { id: "midnight", ro: "Nocturn", en: "Midnight", background: "#121929", ink: "#ffffff", accent: "#76d6df", layout: "horizon" },
  { id: "atelier", ro: "Atelier de ceramică", en: "Ceramics atelier", background: "#fff1df", ink: "#432518", accent: "#a84f33", layout: "arc", serif: true },
  { id: "botanic", ro: "Grădină botanică", en: "Botanical garden", background: "#103a32", ink: "#fff6df", accent: "#91bd86", layout: "frame", serif: true },
  { id: "architect", ro: "Plan de arhitect", en: "Architectural plan", background: "#142f55", ink: "#ffffff", accent: "#96bef1", layout: "frame" },
  { id: "editorial", ro: "Hârtie editorială", en: "Editorial paper", background: "#f7f2e7", ink: "#20242b", accent: "#a03e44", layout: "spine", serif: true },
  { id: "neon", ro: "Scenă ultraviolet", en: "Ultraviolet stage", background: "#291d46", ink: "#ffffff", accent: "#c6a9ff", layout: "arc" },
  { id: "coast", ro: "Coasta atlantică", en: "Atlantic coast", background: "#e5f4f3", ink: "#12383c", accent: "#127877", layout: "horizon" },
  { id: "brass", ro: "Alamă gravată", en: "Engraved brass", background: "#312923", ink: "#fff6da", accent: "#d7b87e", layout: "frame", serif: true },
  { id: "gallery", ro: "Galerie de artă", en: "Art gallery", background: "#fff6f5", ink: "#442034", accent: "#ac487a", layout: "spine" },
  { id: "alpine", ro: "Refugiu alpin", en: "Alpine lodge", background: "#25332b", ink: "#fffbec", accent: "#c3cd8d", layout: "horizon", serif: true },
  { id: "film", ro: "Studio de film", en: "Film studio", background: "#19191c", ink: "#fff5eb", accent: "#e79567", layout: "spine" },
  { id: "solar", ro: "Disc solar", en: "Solar disc", background: "#ffe7ae", ink: "#382716", accent: "#af561a", layout: "arc" },
];

export function cardDesign(id?: string) {
  return cardTemplates.find(template => template.id === id) ?? cardTemplates[0];
}

// Uses the same 900 × 500 coordinate system in the on-screen proof and print file.
export function cardOrnament(design: CardDesign) {
  switch (design.layout) {
    case "frame": return "M18 18H882V482H18ZM32 40H200";
    case "horizon": return "M0 448Q210 370 510 445T900 412 M0 468Q210 390 510 465T900 432";
    case "spine": return "M20 0V500 M27 0V500 M44 250H224";
    case "arc": return "M560 -100A440 440 0 0 1 900 440 M585 -100A415 415 0 0 1 900 413";
  }
}

export function validCardContact(data: Record<string, string>) {
  return ["name", "company", "email", "phone"].every(key => typeof data[key] === "string" && data[key].trim().length > 0 && data[key].length <= 100)
    && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) && /^[+\d() .-]{4,30}$/.test(data.phone);
}

export const cardSizes = {
  standard: [90, 50],
  compact: [85, 55],
  square: [65, 65],
} as const;

export function cardGeometry(fields: Record<string, string>) {
  const size = Object.prototype.hasOwnProperty.call(cardSizes, fields.size) ? fields.size as keyof typeof cardSizes : "standard";
  const [long, short] = cardSizes[size];
  const portrait = fields.orientation === "portrait" && long !== short;
  const w = (portrait ? short : long) * 10, h = (portrait ? long : short) * 10;
  const bleed = fields.bleed === "3" ? 30 : 0;
  const stacked = w <= h;
  const qrSize = stacked ? Math.min(w * .50, h * .38) : Math.min(w * .38, h * .70);
  return { w, h, bleed, stacked, qrSize, qrX: stacked ? (w - qrSize) / 2 : w - qrSize - 36,
    qrY: stacked ? h - qrSize - 34 : (h - qrSize) / 2, textWidth: stacked || fields.qrMode === "off" ? w - 88 : w - qrSize - 98 };
}

export function cardTextLines(data: Record<string, string>, geometry: ReturnType<typeof cardGeometry>) {
  const height = geometry.stacked && data.qrMode !== "off" ? geometry.qrY - 18 : geometry.h;
  return ([["company", .24, 28], ["name", .43, 42], ["email", .66, 22], ["phone", .76, 24]] as const).map(([field, fraction, size]) => {
    const value = data[field] || "";
    const fit = value.length * size * .62 > geometry.textWidth ? geometry.textWidth : undefined;
    return { field, value, size, y: Math.round(height * fraction), fit };
  });
}

export function configuredCardDesign(fields: Record<string, string>) {
  const base = cardDesign(fields.template);
  return { ...base,
    accent: /^#[0-9a-f]{6}$/i.test(fields.accent || "") ? fields.accent : base.accent,
    serif: fields.font === "serif" || (fields.font !== "sans" && base.serif),
  };
}

// Keep generated raster artwork small enough for both checkout and saved designs.
export const cardBackgroundLimit = 15000;

export function validCardLink(value: string) {
  if (value.length > 512 || !/^https?:\/\//i.test(value) || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return Boolean(url.href.length <= 1024 && url.hostname && !url.username && !url.password);
  } catch { return false; }
}

export function validCardOption(key: string, value: string) {
  switch (key) {
    case "qrMode": return value === "on" || value === "off";
    case "qrUrl": return validCardLink(value);
    case "artwork": return value.length <= cardBackgroundLimit && /^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/.test(value);
    case "accent": return /^#[0-9a-f]{6}$/i.test(value);
    case "font": return ["auto", "serif", "sans"].includes(value);
    case "template": return cardTemplates.some(template => template.id === value);
    case "size": return Object.prototype.hasOwnProperty.call(cardSizes, value);
    case "orientation": return value === "portrait" || value === "landscape";
    case "bleed": return value === "0" || value === "3";
    default: return false;
  }
}
