import { studioExports, type StudioExportKey } from "@/shared/digitalExports";
import { designOptionKeys, validDesignOption } from "@/shared/studioDesignOptions";
import { cardSizes, cardTemplates, validCardOption } from "@/shared/cardTemplates";
import { menuLimits } from "@/shared/menuComposition";

export const designItems = {
  "carte-de-vizita": "carte-de-vizita",
  "card-digital-urgenta": "carte-de-vizita",
  "meniu-digital": "meniu-digital",
  "evenimente-digitale": "evenimente-digitale",
  "studio-produse": "studio-produse",
} as const satisfies Record<string, StudioExportKey>;

export type DesignService = keyof typeof designItems;
export function isDesignService(value: string): value is DesignService {
  return Object.prototype.hasOwnProperty.call(designItems, value);
}

export const initialCardFields: Record<string, string> = {
  name: "", company: "", email: "", phone: "",
  template: "midnight", size: "standard", orientation: "landscape", bleed: "0",
};

export function parseDesignDraft(raw: string, service: DesignService) {
  // Menu data is a JSON string inside the draft. Count its possible escaping separately from the other fields.
  const maxDraftLength = service === "meniu-digital" ? menuLimits.bytes * 2 + 9000 : 20000;
  if (raw.length > maxDraftLength) throw Error("Oversized design");
  const parsed = JSON.parse(raw);
  if (parsed?.version !== 1 || parsed.service !== service || !parsed.fields || typeof parsed.fields !== "object" || Array.isArray(parsed.fields)) throw Error("Invalid design");
  const item = designItems[service];
  const fields: Record<string, string> = {};
  for (const [key] of studioExports[item].fields) {
    const value = parsed.fields[key] ?? "";
    const limit = key === "lines" ? 4000 : key === "phone" ? 30 : 100;
    if (typeof value !== "string" || value.length > limit || (key === "lines" && value.split("\n").length > 40)) throw Error("Invalid field");
    fields[key] = value;
  }
  for (const key of designOptionKeys(item)) {
    const value = parsed.fields[key];
    if (value === undefined || value === "") continue;
    if (typeof value !== "string" || !validDesignOption(item, key, value)) throw Error("Invalid selection");
    fields[key] = value;
  }
  if (item === "carte-de-vizita") {
    const options = parsed.fields;
    for (const key of ["qrMode", "qrUrl", "artwork"]) {
      if (!options[key]) continue;
      if (typeof options[key] !== "string" || !validCardOption(key, options[key])) throw Error("Invalid card design");
      fields[key] = options[key];
    }
    fields.template = cardTemplates.find(t => t.id === options.template)?.id ?? initialCardFields.template;
    fields.size = typeof options.size === "string" && Object.prototype.hasOwnProperty.call(cardSizes, options.size) ? options.size : initialCardFields.size;
    fields.orientation = options.orientation === "portrait" ? "portrait" : "landscape";
    fields.bleed = options.bleed === "3" ? "3" : "0";
    if (typeof options.accent === "string" && /^#[\da-f]{6}$/i.test(options.accent)) fields.accent = options.accent;
    if (["serif", "sans"].includes(options.font)) fields.font = options.font;
  }
  return { version: 1, title: fields.name.trim(), service, fields };
}
