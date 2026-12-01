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
    Object.keys(data).length !== fields.length ||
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
    return (
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) &&
      /^[+\d() .-]{4,30}$/.test(data.phone)
    );
  if (key === "evenimente-digitale") {
    const d = new Date(data.date + "T00:00:00Z");
    return (
      /^\d{4}-\d{2}-\d{2}$/.test(data.date) &&
      Number.isFinite(d.getTime()) &&
      d.toISOString().slice(0, 10) === data.date
    );
  }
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
    return {type:"text/plain",content:[data.name,data.date,data.location].join("\r\n")};
  if (key === "meniu-digital" && format === "txt")
    return {type:"text/plain",content:[data.name,"",...rows].join("\r\n")};
  if (key === "carte-de-vizita" && format === "html")
    return {type:"text/html",content:`<!doctype html><html lang="${lang==="en"?"en":"ro"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${n}</title><style>body{margin:8vh auto;max-width:32rem;padding:2rem;font:1.15rem/1.6 system-ui;color:#19283b}main{border-top:4px solid #337176}a{color:#18565b;overflow-wrap:anywhere}</style><main><h1>${n}</h1><p>${escapeMarkup(data.company)}</p><p><a href="mailto:${encodeURIComponent(data.email)}">${escapeMarkup(data.email)}</a></p><p><a href="tel:${data.phone.replace(/[^+0-9]/g,"")}">${escapeMarkup(data.phone)}</a></p></main></html>`};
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
        content:
          [
            "BEGIN:VCARD",
            "VERSION:3.0",
            "N:;" + calendarText(data.name) + ";;;",
            "FN:" + calendarText(data.name),
            "ORG:" + calendarText(data.company),
            "EMAIL:" + calendarText(data.email),
            "TEL:" + calendarText(data.phone),
            "END:VCARD",
          ]
            .map(fold)
            .join("\r\n") + "\r\n",
      };
    case "svg": {
      const card = generateDigitalFile(
        key,
        "vcf",
        data,
        order,
        stamp,
        lang,
      ).content;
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
      const line = (value: string, y: number, size: number) =>
        `<text x="44" y="${y}" font-size="${size}" ${value.length * size * 0.62 > 460 ? 'textLength="460" lengthAdjust="spacingAndGlyphs"' : ""}>${escapeMarkup(value)}</text>`;
      return {
        type: "image/svg+xml",
        content: `<svg xmlns="http://www.w3.org/2000/svg" width="90mm" height="50mm" viewBox="0 0 900 500"><title>${n}</title><rect width="900" height="500" fill="#121929"/><g fill="#fff" font-family="sans-serif">${line(data.company, 120, 28)}${line(data.name, 215, 42)}${line(data.email, 330, 22)}${line(data.phone, 377, 24)}</g><svg x="522" y="79" width="342" height="342" viewBox="-4 -4 ${modules + 8} ${modules + 8}" shape-rendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path d="${dots.join("")}"/></svg></svg>`,
      };
    }
    case "ics":
      return {
        type: "text/calendar",
        content: calendarFile([
          calendarEvent(order, stamp, data.name, data.date, {
            location: data.location,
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
    default:
      return {
        type: "text/html",
        content: `<!doctype html><html lang="${lang === "en" ? "en" : "ro"}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${n}</title><style>body{max-width:48rem;margin:auto;padding:2rem;color:#172135;font:1.15rem/1.6 system-ui}h1{font-family:Georgia,serif}li{padding:.5rem;border-bottom:1px solid #ccc;break-inside:avoid}</style><main><h1>${n}</h1><ul>${rows.map((row) => "<li>" + escapeMarkup(row.replace("|", " · ")) + "</li>").join("")}</ul></main></html>`,
      };
  }
}
