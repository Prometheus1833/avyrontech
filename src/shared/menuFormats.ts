export const menuFormats = {
  book: ["Carte A5", "A5 booklet", 148, 210],
  stand: ["Card de masă A6", "A6 table tent", 105, 148],
  sheet: ["Fișă A4", "A4 price sheet", 210, 297],
  banner: ["Banner de intrare", "Entrance banner", 600, 1600],
} as const;
export type MenuFormat = keyof typeof menuFormats;
export const isMenuFormat = (v?: string): v is MenuFormat =>
  Object.prototype.hasOwnProperty.call(menuFormats, v ?? "");
