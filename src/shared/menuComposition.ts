export const menuLimits = {
  pages: 16,
  items: 40,
  bytes: 10000,
  pageTitle: 70,
  name: 70,
  price: 26,
  description: 100,
  portion: 24,
  allergens: 65,
  coverTitle: 70,
  coverSubtitle: 88,
  footer: 100,
} as const;

export type MenuItem = { name: string; price: string; description: string; portion: string; allergens: string };
export type MenuPage = { title: string; items: MenuItem[] };
export type MenuComposition = {
  pages: MenuPage[];
  front: boolean;
  back: boolean;
  coverTitle: string;
  coverSubtitle: string;
  backText: string;
  footer: string;
};

const separator = " · ";
const encoder = new TextEncoder();
const limitedText = (value: unknown, limit: number): value is string =>
  typeof value === "string" && value.length <= limit && Array.from(value).every(character => {
    const point = character.codePointAt(0)!;
    return point >= 32 && point !== 127 && (point < 0xd800 || point > 0xdfff);
  });

export const blankMenuItem = (): MenuItem => ({ name: "", price: "", description: "", portion: "", allergens: "" });

function isMenuItem(row: unknown): row is MenuItem {
  if (!row || typeof row !== "object") return false;
  const item = row as Record<string, unknown>;
  return limitedText(item.name, menuLimits.name) && limitedText(item.price, menuLimits.price)
    && limitedText(item.description, menuLimits.description) && limitedText(item.portion, menuLimits.portion)
    && limitedText(item.allergens, menuLimits.allergens);
}

function isMenuPage(page: unknown): page is MenuPage {
  if (!page || typeof page !== "object") return false;
  const fields = page as Record<string, unknown>;
  return limitedText(fields.title, menuLimits.pageTitle) && Array.isArray(fields.items)
    && fields.items.length > 0 && fields.items.length <= menuLimits.items && fields.items.every(isMenuItem);
}

export function parseMenuComposition(raw: string | undefined): MenuComposition | null {
  if (!raw || raw.length > menuLimits.bytes || encoder.encode(raw).length > menuLimits.bytes) return null;
  try {
    const value = JSON.parse(raw);
    if (!value || !Array.isArray(value.pages) || value.pages.length < 1 || value.pages.length > menuLimits.pages) return null;
    if (!value.pages.every(isMenuPage) || value.pages.reduce((total: number, page: MenuPage) => total + page.items.length, 0) > menuLimits.items) return null;
    if (typeof value.front !== "boolean" || typeof value.back !== "boolean"
      || !limitedText(value.coverTitle, menuLimits.coverTitle) || !limitedText(value.coverSubtitle, menuLimits.coverSubtitle)
      || !limitedText(value.backText, menuLimits.footer) || !limitedText(value.footer, menuLimits.footer)) return null;
    return value;
  } catch {
    return null;
  }
}

export function readMenuComposition(fields: Record<string, string>): MenuComposition {
  const saved = parseMenuComposition(fields.menuComposition);
  if (saved) return saved;
  const items = (fields.lines || "").split(/\r?\n/).slice(0, menuLimits.items).map(row => {
    const split = row.lastIndexOf(separator);
    return {
      ...blankMenuItem(),
      name: (split < 0 ? row : row.slice(0, split)).slice(0, menuLimits.name),
      price: split < 0 ? "" : row.slice(split + separator.length, split + separator.length + menuLimits.price),
    };
  });
  return { pages: [{ title: "", items }], front: fields.menuFormat === "book", back: false, coverTitle: "", coverSubtitle: "", backText: "", footer: "" };
}

export const menuLines = (value: MenuComposition) => value.pages.flatMap(({ items }) =>
  items.map(({ name, price }) => [name.trim(), price.trim()].join(separator)),
).join("\n");

export function completeMenuComposition(fields: Record<string, string>) {
  if (!fields.menuComposition) return true;
  const value = parseMenuComposition(fields.menuComposition);
  return Boolean(value && menuLines(value) === fields.lines?.trim()
    && value.pages.every(({ items }) => items.every(({ name, price }) => name.trim() && price.trim())));
}

export function menuText(fields: Record<string, string>, en: boolean): string {
  const value = parseMenuComposition(fields.menuComposition);
  if (!value) return fields.lines || "";
  const content = value.pages.map(({ title, items }) => [title, ...items.map(item => [
    [item.name, item.price].filter(Boolean).join(separator),
    [item.description, item.portion, item.allergens && (en ? "Allergens: " : "Alergeni: ") + item.allergens].filter(Boolean).join(separator),
  ].filter(Boolean).join("\n"))].filter(Boolean).join("\n"));
  return [value.front ? [value.coverTitle, value.coverSubtitle].filter(Boolean).join("\n") : "", ...content, value.footer, value.back && value.backText].filter(Boolean).join("\n\n");
}
