import { completeMenuComposition, menuText } from "./menuComposition";
import { menuPrintPages } from "./menuArtwork";
import {menuFormats,isMenuFormat} from "./menuFormats";
import { designOptionKeys, isPrintStyle, offsetLabel, printStyles, validDesignOption } from "./studioDesignOptions";
import { configuredCardDesign, cardOrnament, cardGeometry, cardTextLines, validCardOption, validCardContact } from "./cardTemplates";
import {
  calendarEvent,
  calendarFile,
  calendarText,
  fold,
} from "./calendarFiles";
import qrcode from "qrcode-generator";
import { studioExports, type StudioExportKey } from "./digitalExports";
export function validFields(
  key: StudioExportKey,
  data: Record<string, string>,
) {
  const fields = studioExports[key].fields;
  if (
    Object.keys(data).some(id => !fields.some(field => field[0] === id) && !validDesignOption(key, id, data[id]) && !(key === "carte-de-vizita" && validCardOption(id, data[id]))) ||
    !fields.every(
      ([id]) =>
        typeof data[id] === "string" &&
        data[id].trim().length > 0 &&
        data[id].length <= (id === "lines" ? 4000 : 100) &&
        !Array.from(data[id]).some((c) => {
          const code = c.charCodeAt(0);
          return code === 127 || (code < 32 && c !== "\n");
        }) &&
        (id === "lines" || !data[id].includes("\n")),
    )
  )
    return false;
  if (key === "logo-profesional") return /^#[0-9a-f]{6}$/i.test(data.color);
  if (key === "identitate-documentara")
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email);
  if (key === "carte-de-vizita")
    return validCardContact(data);
  if (key === "evenimente-digitale") {
    const timing = designOptionKeys(key).filter(id => id in data).length;
    if (timing !== 0 && timing !== 3) return false;
    const d = new Date(data.date + "T00:00:00Z");
    return (
      /^\d{4}-\d{2}-\d{2}$/.test(data.date) &&
      Number.isFinite(d.getTime()) &&
      d.toISOString().slice(0, 10) === data.date
    );
  }
  if (key === "meniu-digital") return completeMenuComposition(data);
  if (key === "studio-produse")
    return data.lines
      .trim()
      .split("\n")
      .every(
        (row) =>
          row.split("|").length === 2 &&
          row.split("|").every((v) => v.trim().length > 0),
      );
  return true;
}
export const escapeMarkup = (v: string) =>
  v.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export const csvCell = (v: string) =>
  '"' +
  (/^[\s]*[=+@-]/.test(v) ? "'" : "") +
  v.trim().replace(/"/g, '""') +
  '"';
export function generateDigitalFile(
  key: StudioExportKey,
  format: string,
  data: Record<string, string>,
  order: string,
  stamp: number,
  lang: string,
): { type: string; content: string } {
  if (
    !validFields(key, data) ||
    !(studioExports[key].formats as readonly string[]).includes(format)
  )
    throw Error("invalid_export");
  const n = escapeMarkup(data.name),
    rows = (data.lines || "").trim().split("\n");
  if (key === "studio-produse" && format === "json") {
    const products=rows.map(row=>{const [name,price]=row.split("|").map(value=>value.trim());return {name,price};});
    return {type:"application/json",content:JSON.stringify({name:data.name,products},null,2)};
  }
  if (key === "evenimente-digitale" && format === "txt")
    return {type:"text/plain",content:[data.name,data.date,...(data.startTime ? [data.startTime + " " + offsetLabel(Number(data.utcOffset)), data.minutes + " min"] : []),data.location].join("\r\n")};
  if (key === "meniu-digital" && format === "html" && (data.menuComposition || isMenuFormat(data.menuFormat))) {
    const format = isMenuFormat(data.menuFormat) ? data.menuFormat : "sheet";
    const [, , w, h] = menuFormats[format];
    const pages = menuPrintPages(data, lang === "en");
    const tent = format === "stand";
    const transcript = menuText(data, lang === "en").split("\n").filter(Boolean);
    return {type:"text/html",content:`<!doctype html><html lang="${lang === "en" ? "en" : "ro"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${n}</title><style>@page{size:${w}mm ${tent ? h*2 : h}mm;margin:0}body{margin:0;background:#eee}section>svg,.fold>svg{display:block;width:min(100%,${w}mm);height:auto;margin:auto}section{break-after:page}.fold{transform:rotate(180deg)}section:last-child{break-after:auto}.transcript{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}</style><main><div class="transcript"><h1>${n}</h1><ul>${transcript.map(row=>"<li>"+escapeMarkup(row)+"</li>").join("")}</ul>${escapeMarkup(data.menuQr||"")}</div>${pages.map(({ svg, kind })=>`<section data-menu-page="${kind}">`+(tent?'<div class="fold">'+svg+"</div>":"")+svg+"</section>").join("")}</main></html>`};
  }
  if (key === "meniu-digital" && format === "txt")
    return {type:"text/plain",content:[data.name,"",menuText(data,lang === "en").replace(/\n/g,"\r\n"),...(data.menuQr ? ["",data.menuQr] : [])].join("\r\n")};
  const design = configuredCardDesign(data);
  const background = (width: number, height: number, bleed: number) => data.artwork
    ? `<image href="${data.artwork}" x="${-bleed}" y="${-bleed}" width="${width + 2 * bleed}" height="${height + 2 * bleed}" preserveAspectRatio="xMidYMid slice" opacity=".42"/>`
    : "";
  if (key === "carte-de-vizita" && format === "html")
    return {type:"text/html",content:`<!doctype html><html lang="${lang==="en"?"en":"ro"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${n}</title><style>body{margin:8vh auto;max-width:32rem;padding:2rem;font:1.15rem/1.6 ${design.serif ? "Georgia,serif" : "system-ui"};color:${design.ink};background:${design.background};overflow-wrap:anywhere}main{border-top:4px solid ${design.accent}}a{color:inherit;overflow-wrap:anywhere}</style><main><h1>${n}</h1><p>${escapeMarkup(data.company)}</p><p><a href="mailto:${encodeURIComponent(data.email)}">${escapeMarkup(data.email)}</a></p><p><a href="tel:${data.phone.replace(/[^+0-9]/g,"")}">${escapeMarkup(data.phone)}</a></p>${data.qrMode === "on" && data.qrUrl ? `<p><a href="${escapeMarkup(data.qrUrl)}">${escapeMarkup(data.qrUrl)}</a></p>` : ""}</main></html>`};
  if (key === "logo-profesional")
    return {
      type: "image/svg+xml",
      content: `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="240" viewBox="0 0 1000 240"><title>${n}</title><text x="500" y="156" text-anchor="middle" fill="${data.color}" font-family="Georgia,serif" font-size="${Math.min(145, Math.floor(1350 / Array.from(data.name).length))}">${n}</text></svg>`,
    };
  if (key === "identitate-documentara")
    return format === "txt"
      ? {
          type: "text/plain",
          content: [data.name, data.company, data.email].join("\r\n"),
        }
      : {
          type: "text/html",
          content: `<!doctype html><meta charset="utf-8"><title>${n}</title><table cellpadding="8"><tr><td style="border-left:3px solid #455876;font:16px Arial;color:#243147"><strong>${n}</strong><br>${escapeMarkup(data.company)}<br><a href="mailto:${escapeMarkup(encodeURIComponent(data.email))}">${escapeMarkup(data.email)}</a></td></tr></table>`,
        };
  switch (format) {
    case "vcf":
      return {
        type: "text/vcard",
        content: cardContactVcf(data),
      };
    case "back.svg": {
      const { w, h, bleed } = cardGeometry(data);
      const width = w + 2 * bleed, height = h + 2 * bleed;
      const fit = data.company.length * 38 > w - 96 ? ` textLength="${w - 96}" lengthAdjust="spacingAndGlyphs"` : "";
      return { type: "image/svg+xml", content: `<svg xmlns="http://www.w3.org/2000/svg" width="${width / 10}mm" height="${height / 10}mm" viewBox="${-bleed} ${-bleed} ${width} ${height}"><title>${escapeMarkup(data.company)}</title><rect x="${-bleed}" y="${-bleed}" width="${width}" height="${height}" fill="${design.background}"/>${background(w,h,bleed)}<svg width="${w}" height="${h}" viewBox="0 0 900 500" preserveAspectRatio="none"><path d="${cardOrnament(design)}" fill="none" stroke="${design.accent}" stroke-width="4"/></svg><text x="${w/2}" y="${h/2}" text-anchor="middle" fill="${design.ink}" font-family="${design.serif ? "Georgia,serif" : "sans-serif"}" font-size="54"${fit}>${escapeMarkup(data.company)}</text><path d="M${w*.4} ${h*.58}h${w*.2}" stroke="${design.accent}" stroke-width="5"/></svg>` };
    }
    case "svg": {
      const qr = data.qrMode === "off" ? null : cardContactQr(data);
      const geometry = cardGeometry(data);
      const { w, h, bleed, qrX, qrY, qrSize } = geometry;
      const text = cardTextLines(data, geometry).map(({value, y, size, fit}) =>
        `<text x="44" y="${y}" font-size="${size}" ${fit ? 'textLength="' + fit + '" lengthAdjust="spacingAndGlyphs"' : ""}>${escapeMarkup(value)}</text>`).join("");
      return {
        type: "image/svg+xml",
        content: `<svg xmlns="http://www.w3.org/2000/svg" width="${(w + 2 * bleed) / 10}mm" height="${(h + 2 * bleed) / 10}mm" viewBox="${-bleed} ${-bleed} ${w + 2 * bleed} ${h + 2 * bleed}"><title>${n}</title><rect x="${-bleed}" y="${-bleed}" width="${w + 2 * bleed}" height="${h + 2 * bleed}" fill="${design.background}"/>${background(w,h,bleed)}<svg width="${w}" height="${h}" viewBox="0 0 900 500" preserveAspectRatio="none"><path d="${cardOrnament(design)}" fill="none" stroke="${design.accent}" stroke-width="4"/></svg><g fill="${design.ink}" font-family="${design.serif ? "Georgia,serif" : "sans-serif"}">${text}</g>${qr ? `<svg x="${qrX}" y="${qrY}" width="${qrSize}" height="${qrSize}" viewBox="-4 -4 ${qr.modules + 8} ${qr.modules + 8}" shape-rendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path d="${qr.dots}"/></svg>` : ""}</svg>`,
      };
    }
    case "ics":
      return {
        type: "text/calendar",
        content: calendarFile([
          calendarEvent(order, stamp, data.name, data.date, {
            location: data.location,
            ...(data.startTime && { startUtc: Date.parse(data.date + "T" + data.startTime + ":00Z") - Number(data.utcOffset) * 60000, minutes: Number(data.minutes) }),
          }),
        ]),
      };
    case "csv":
      return {
        type: "text/csv",
        content:
          "\ufeff" +
          [
            lang === "en" ? "Product,Price" : "Produs,Preț",
            ...rows.map((row) => row.split("|").map(csvCell).join(",")),
          ].join("\r\n") +
          "\r\n",
      };
    default: {
      const style = isPrintStyle(data.layout) ? printStyles[data.layout] : undefined;
      const theme = style ? "body{background:" + style.paper + ";color:" + style.ink + ";font-family:" + style.font + "}h1{color:" + style.accent + ";font-family:inherit}@media print{body{background:white;color:black}h1{color:black}}" : "";
      return {
        type: "text/html",
        content: `<!doctype html><html lang="${lang === "en" ? "en" : "ro"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${n}</title><style>body{max-width:48rem;margin:auto;padding:2rem;color:#172135;font:1.15rem/1.6 system-ui}h1{font-family:Georgia,serif}li{padding:.5rem;border-bottom:1px solid #ccc;break-inside:avoid}${theme}</style><main><h1>${n}</h1><ul>${rows.map((row) => "<li>" + escapeMarkup(key === "studio-produse" ? row.split("|").join(" · ") : row) + "</li>").join("")}</ul></main></html>`,
      };
    }
  }
}


function cardContactVcf(data: Record<string, string>) {
  return [
    "BEGIN:VCARD", "VERSION:3.0",
    "N:;" + calendarText(data.name) + ";;;",
    "FN:" + calendarText(data.name),
    "ORG:" + calendarText(data.company),
    "EMAIL:" + calendarText(data.email),
    "TEL:" + calendarText(data.phone),
    ...(data.qrMode === "on" && data.qrUrl ? ["URL:" + new URL(data.qrUrl).href] : []),
    "END:VCARD",
  ].map(fold).join("\r\n") + "\r\n";
}

export function cardContactQr(data: Record<string, string>) {
  const card = data.qrMode === "on" && data.qrUrl ? new URL(data.qrUrl).href : cardContactVcf(data);
  const qr = qrcode(0, "M");
  qr.addData(
    Array.from(new TextEncoder().encode(card), (byte) =>
      String.fromCharCode(byte),
    ).join(""),
    "Byte",
  );
  qr.make();
  const modules = qr.getModuleCount();
  const dots: string[] = [];
  for (let y = 0; y < modules; y++)
    for (let x = 0; x < modules; x++)
      if (qr.isDark(y, x)) dots.push(`M${x},${y}h1v1h-1z`);
  return { modules, dots: dots.join("") };
}
