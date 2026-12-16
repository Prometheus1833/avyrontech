import qrcode from "qrcode-generator";
import { parseMenuComposition, type MenuItem } from "./menuComposition";
import { printStyles, isPrintStyle } from "./studioDesignOptions";

import { menuFormats, isMenuFormat } from "./menuFormats";
const escape = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );

export function menuCover(title: string, width: number, height: number, subtitle = "", layout = "") {
  const size = Math.round((360 * height) / width);
  const style = isPrintStyle(layout) ? printStyles[layout] : null;
  const paper = style?.ink ?? "#49362b";
  const ink = style?.paper ?? "#f5e4bd";
  const accent = style?.accent ?? "#bea17b";
  const fit = Array.from(title).length > 17 ? ' textLength="285" lengthAdjust="spacingAndGlyphs"' : "";
  const fitSubtitle = Array.from(subtitle).length > 36 ? ' textLength="280" lengthAdjust="spacingAndGlyphs"' : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 360 ${size}" role="img" aria-label="${escape(title)}"><rect width="360" height="${size}" fill="${paper}"/><rect x="14" y="14" width="332" height="${size - 28}" fill="none" stroke="${accent}"/><g text-anchor="middle" fill="${ink}" font-family="Georgia,serif"><text x="180" y="${size / 2}" font-size="26"${fit}>${escape(title)}</text>${subtitle ? `<text x="180" y="${size / 2 + 34}" font-size="14"${fitSubtitle}>${escape(subtitle)}</text>` : ""}</g></svg>`;
}

function itemDetails(item: MenuItem, en: boolean): string[] {
  return [
    [item.description, item.portion].filter(Boolean).join(" · "),
    item.allergens && (en ? "Allergens: " : "Alergeni: ") + item.allergens,
  ].filter(Boolean).flatMap(detail => detail.match(/.{1,55}(?:\s|$)|.{1,55}/gu)?.map(line => line.trim()).filter(Boolean) ?? []);
}

export function menuArtwork(fields: Record<string, string>, en: boolean) {
  const format = isMenuFormat(fields.menuFormat) ? fields.menuFormat : "sheet";
  const [, , width, height] = menuFormats[format];
  const style =
    printStyles[isPrintStyle(fields.layout) ? fields.layout : "editorial"];
  const h = Math.round((360 * height) / width);
  const title = fields.name || (en ? "Your menu" : "Meniul tău");
  const rows = (fields.lines || "").split("\n");
  const perPage = format === "banner" ? 10 : 6;
  const pages = Math.ceil(rows.length / perPage);
  let qr = "";
  if (
    fields.menuQr?.trim() &&
    new TextEncoder().encode(fields.menuQr).length <= 512
  ) {
    const code = qrcode(0, "M");
    code.addData(
      Array.from(new TextEncoder().encode(fields.menuQr), (b) =>
        String.fromCharCode(b),
      ).join(""),
      "Byte",
    );
    code.make();
    const count = code.getModuleCount();
    const dots = [];
    for (let y = 0; y < count; y++)
      for (let x = 0; x < count; x++)
        if (code.isDark(y, x)) dots.push(`M${x},${y}h1v1h-1z`);
    qr = `<svg x="24" y="${h - 92}" width="70" height="70" viewBox="-4 -4 ${count + 8} ${count + 8}" shape-rendering="crispEdges"><rect x="-4" y="-4" width="${count + 8}" height="${count + 8}" fill="white"/><path d="${dots.join("")}"/></svg>`;
  }
  function text(
    str: string,
    x: number,
    y: number,
    size: number,
    maxWidth: number,
    end = false,
  ) {
    const fit =
      Array.from(str).length * size * 0.62 > maxWidth
        ? ` textLength="${maxWidth}" lengthAdjust="spacingAndGlyphs"`
        : "";
    return `<text x="${x}" y="${y}" font-size="${size}"${end ? ' text-anchor="end"' : ""}${fit}>${escape(str)}</text>`;
  }
  const composition = parseMenuComposition(fields.menuComposition);
  if (composition) {
    const printed: { section: string; list: string }[] = [];
    const bodyStart = 128;
    const bodyEnd = h - (qr ? 111 : 58);
    for (const { title: section, items } of composition.pages) {
      let y = bodyStart;
      let list = "";
      for (const row of items) {
        const details = itemDetails(row, en);
        const rowHeight = 29 + details.length * 14;
        if (list && y + rowHeight > bodyEnd) {
          printed.push({ section, list });
          list = "";
          y = bodyStart;
        }
        list += text(row.name, 24, y, 16, 215) + text(row.price, 336, y, 15, 84, true)
          + details.map((detail, i) => text(detail, 24, y + 18 + i * 14, 11, 312)).join("")
          + `<path d="M24 ${y + rowHeight - 8}h312" stroke="${style.accent}" opacity=".28"/>`;
        y += rowHeight;
      }
      printed.push({ section, list });
    }
    return printed.map(({ section, list }, i) => (
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 360 ${h}" role="img" aria-label="${escape(section || title)}"><rect width="360" height="${h}" fill="${style.paper}"/><rect x="10" y="10" width="340" height="${h - 20}" fill="none" stroke="${style.accent}" opacity=".5"/><g fill="${style.ink}" font-family="${style.font}">${text(title, 24, 55, 27, 312)}<path d="M24 70h312" stroke="${style.accent}" stroke-width="2"/>${section ? text(section, 24, 99, 17, 312) : ""}${list}${composition.footer ? text(composition.footer, qr ? 106 : 24, h - 49, 11, qr ? 230 : 312) : ""}${text(`${i+1} / ${printed.length}`, 336, h - 27, 12, 72, true)}</g>${qr}</svg>`
    ));
  }
  return Array.from({ length: pages }, (_, i) => {
    const list = rows
      .slice(i * perPage, (i + 1) * perPage)
      .map((row, j) => {
        const split = row.lastIndexOf(" · ");
        const y = 110 + j * Math.min(55, (h - 205) / perPage);
        return (
          text(split < 0 ? row : row.slice(0, split), 24, y, 16, 215) +
          text(split < 0 ? "" : row.slice(split + 3), 336, y, 15, 84, true) +
          `<path d="M24 ${y + 13}h312" stroke="${style.accent}" opacity=".28"/>`
        );
      })
      .join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 360 ${h}" role="img" aria-label="${escape(title)}"><rect width="360" height="${h}" fill="${style.paper}"/><rect x="10" y="10" width="340" height="${h - 20}" fill="none" stroke="${style.accent}" opacity=".5"/><g fill="${style.ink}" font-family="${style.font}">${text(title, 24, 61, 28, 312)}<path d="M24 78h312" stroke="${style.accent}" stroke-width="2"/>${list}${text(`${i + 1} / ${pages}`, 336, h - 27, 13, 64, true)}</g>${qr}</svg>`;
  });
}


export function menuPrintPages(fields: Record<string, string>, en: boolean) {
  const format = isMenuFormat(fields.menuFormat) ? fields.menuFormat : "sheet";
  const [, , width, height] = menuFormats[format];
  const composition = parseMenuComposition(fields.menuComposition);
  const title = fields.name || (en ? "Your menu" : "Meniul tău");
  const pages = menuArtwork(fields, en).map(svg => ({ kind: "content" as "front" | "content" | "back", svg }));
  if (composition?.front ?? format === "book") {
    pages.unshift({ kind: "front", svg: menuCover(composition?.coverTitle || title, width, height, composition?.coverSubtitle, fields.layout) });
  }
  if (composition?.back) {
    pages.push({ kind: "back", svg: menuCover(title, width, height, composition.backText, fields.layout) });
  }
  return pages;
}
