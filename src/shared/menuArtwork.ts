import qrcode from "qrcode-generator";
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

export function menuCover(title: string, width: number, height: number) {
  const size = Math.round((360 * height) / width);
  const fit =
    title.length > 17
      ? ' textLength="285" lengthAdjust="spacingAndGlyphs"'
      : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="0 0 360 ${size}"><rect width="360" height="${size}" fill="#49362b"/><rect x="14" y="14" width="332" height="${size - 28}" fill="none" stroke="#bea17b"/><text x="180" y="${size / 2}" text-anchor="middle" fill="#f5e4bd" font-family="Georgia,serif" font-size="26"${fit}>${escape(title)}</text></svg>`;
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
