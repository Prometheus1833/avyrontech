import {
  studioExports,
  type StudioExportKey,
} from "../../../../src/shared/digitalExports";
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
        !Array.from(data[id]).some(c=>{const code=c.charCodeAt(0);return code===127 || (code<32 && c!=="\n")}) &&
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
const calendarText = (v: string) =>
  v.replace(/\\/g, "\\\\").replace(/[,;]/g, "\\$&").replace(/\r?\n/g, "\\n");
const csv = (v: string) =>
  '"' +
  (/^[\s]*[=+@-]/.test(v) ? "'" : "") +
  v.trim().replace(/"/g, '""') +
  '"';
function fold(line: string) {
  let result = "",
    bytes = 0;
  for (const char of line) {
    const n = new TextEncoder().encode(char).length;
    if (bytes + n > 74) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += n;
  }
  return result;
}
export function generateDigitalFile(
  key: StudioExportKey,
  format: string,
  data: Record<string, string>,
  order: string,
  stamp: number,
  lang: string,
) {
  if (
    !validFields(key, data) ||
    !(studioExports[key].formats as readonly string[]).includes(format)
  )
    throw Error("invalid_export");
  const n = escapeMarkup(data.name),
    rows = (data.lines || "").trim().split("\n");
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
    case "svg":
      return {
        type: "image/svg+xml",
        content: `<svg xmlns="http://www.w3.org/2000/svg" width="90mm" height="50mm" viewBox="0 0 900 500"><title>${n}</title><rect width="900" height="500" fill="#121929"/><g fill="#fff" font-family="sans-serif"><text x="55" y="130" font-size="32">${escapeMarkup(data.company)}</text><text x="55" y="245" font-size="48" ${data.name.length > 26 ? 'textLength="790" lengthAdjust="spacingAndGlyphs"' : ""}>${n}</text><text x="55" y="360" font-size="24">${escapeMarkup(data.email)}</text><text x="55" y="410" font-size="24">${escapeMarkup(data.phone)}</text></g></svg>`,
      };
    case "ics":
      return {
        type: "text/calendar",
        content:
          [
            "BEGIN:VCALENDAR",
            "VERSION:2.0",
            "PRODID:-//AVYRON//AVY Studio//EN",
            "BEGIN:VEVENT",
            "UID:" + order + "@avyron.ro",
            "DTSTAMP:" +
              new Date(stamp)
                .toISOString()
                .replace(/[-:]/g, "")
                .replace(/\.\d{3}/, ""),
            "DTSTART;VALUE=DATE:" + data.date.replace(/-/g, ""),
            "SUMMARY:" + calendarText(data.name),
            "LOCATION:" + calendarText(data.location),
            "END:VEVENT",
            "END:VCALENDAR",
          ]
            .map(fold)
            .join("\r\n") + "\r\n",
      };
    case "csv":
      return {
        type: "text/csv",
        content:
          "\ufeff" +
          [
            lang === "en" ? "Product,Price" : "Produs,Preț",
            ...rows.map((row) => row.split("|").map(csv).join(",")),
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
