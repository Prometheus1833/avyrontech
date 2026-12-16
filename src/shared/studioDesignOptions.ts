import { parseMenuComposition } from "./menuComposition";
import { isMenuFormat } from "./menuFormats";
import { menuModels } from "./menuModels";
import type { StudioExportKey } from "./digitalExports";

export const printStyles = {
  editorial: { ro: "Editorial", en: "Editorial", paper: "#fffbf2", ink: "#30261f", accent: "#8a4734", font: "Georgia, serif" },
  minimal: { ro: "Minimal", en: "Minimal", paper: "#ffffff", ink: "#172739", accent: "#245566", font: "system-ui, sans-serif" },
  botanical: { ro: "Botanic", en: "Botanical", paper: "#eef4eb", ink: "#233b30", accent: "#436640", font: "Georgia, serif" },
  midnight: { ro: "Nocturn", en: "Midnight", paper: "#172536", ink: "#f6efe3", accent: "#dfbf88", font: "system-ui, sans-serif" },
} as const;
export type PrintStyle = keyof typeof printStyles;

export function isPrintStyle(value: string): value is PrintStyle {
  return Object.prototype.hasOwnProperty.call(printStyles, value);
}
export function designOptionKeys(item: string): readonly string[] {
  if (item === "meniu-digital") return ["layout","menuFormat","menuQr","menuActivity","menuModel","menuComposition"];
  if (item === "studio-produse") return ["layout"];
  if (item === "evenimente-digitale") return ["startTime", "utcOffset", "minutes"];
  return [];
}
export function validDesignOption(item: StudioExportKey, key: string, value: string) {
  if (!designOptionKeys(item).includes(key)) return false;
  if (key === "menuComposition") return Boolean(parseMenuComposition(value));
  if (key === "menuFormat") return isMenuFormat(value);
  if (key === "menuQr") return Boolean(value.trim()) && new TextEncoder().encode(value).length <= 512;
  if (key === "menuActivity") return Object.prototype.hasOwnProperty.call(menuModels,value);
  if (key === "menuModel") return /^[0-4]$/.test(value);
  if (key === "layout") return isPrintStyle(value);
  if (key === "startTime") return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (key === "utcOffset") return /^-?\d{1,3}$/.test(value) && Number(value) >= -720 && Number(value) <= 840 && Number(value) % 15 === 0;
  return ["15", "30", "45", "60", "90", "120", "180", "240", "480"].includes(value);
}

export function offsetLabel(minutes: number) {
  const magnitude = Math.abs(minutes);
  return "UTC" + (minutes < 0 ? "−" : "+") + String(Math.floor(magnitude / 60)).padStart(2, "0") + ":" + String(magnitude % 60).padStart(2, "0");
}
