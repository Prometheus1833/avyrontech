import {chapterTitle} from "@/shared/travelChapters";
import { z } from "zod";

export const journalBudget = 24 * 1024 * 1024;
const mediaSchema = z
  .object({
    type: z.enum(["image/jpeg", "video/mp4", "video/webm"]),
    data: z
      .string()
      .min(4)
      .max(journalBudget)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
  })
  .strict();
export const stopSchema = z
  .object({
    id: z.string().uuid(),
    date: z.iso.date(),
    place: z.string().trim().min(1).max(120),
    note: z.string().max(4000),
    chapter:chapterTitle.optional(),
    cost: z.number().nonnegative().max(99999999).nullable(),
    currency: z.enum(["RON", "EUR", "USD", "GBP"]),
    lat: z.number().min(-90).max(90).nullable(),
    lon: z.number().min(-180).max(180).nullable(),
    media: mediaSchema.nullable(),
  })
  .strict()
  .refine((s) => (s.lat === null) === (s.lon === null));
const journalSchema = z
  .object({
    version: z.literal("avy-travel-v1"),
    title: z.string().trim().min(1).max(120),
    stops: z.array(stopSchema).max(200),
  })
  .strict()
  .refine((j) => new Set(j.stops.map((s) => s.id)).size === j.stops.length);
export type TravelJournal = z.infer<typeof journalSchema>;
export type Stop = z.infer<typeof stopSchema>;
export function parseJournal(text: string) {
  if (text.length > journalBudget) throw Error();
  return journalSchema.parse(JSON.parse(text));
}
export const orderedStops = (stops: Stop[]) =>
  [...stops].sort((a, b) => a.date.localeCompare(b.date));
export function mapLink(s: Stop) {
  const { lat, lon } = s;
  if (typeof lat !== "number" || !Number.isFinite(lat) || Math.abs(lat) > 90 ||
      typeof lon !== "number" || !Number.isFinite(lon) || Math.abs(lon) > 180) return null;
  const url = new URL("https://www.openstreetmap.org/");
  url.searchParams.set("mlat", String(lat));
  url.searchParams.set("mlon", String(lon));
  url.hash = `map=14/${lat}/${lon}`;
  return url.href;
}
const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export function albumHtml(
  journal: TravelJournal,
  ids: Set<string>,
  include: { costs: boolean; maps: boolean; media: boolean;chapters?:boolean },
  lang: "ro" | "en",
) {
  const articles = orderedStops(journal.stops)
    .filter((s) => ids.has(s.id))
    .map((s) => {
      const map = include.maps && mapLink(s);
      const m = include.media && s.media;
      return `<article>${include.chapters&&s.chapter?"<strong>"+esc(s.chapter)+"</strong><br>":""}<time>${s.date}</time><h2>${esc(s.place)}</h2><p>${esc(s.note)}</p>${m ? (m.type === "image/jpeg" ? `<img alt="${esc(s.place)}" src="data:${m.type};base64,${m.data}">` : `<video controls preload="none" src="data:${m.type};base64,${m.data}"></video>`) : ""}${include.costs && s.cost !== null ? `<p>${s.cost.toLocaleString(lang)} ${s.currency}</p>` : ""}${map ? `<a href="${esc(map)}" rel="noreferrer">${lang === "ro" ? "Vezi locul pe hartă" : "View place on map"}</a>` : ""}</article>`;
    });
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><meta name="referrer" content="no-referrer"><title>${esc(journal.title)}</title><style>body{margin:auto;max-width:48rem;padding:2rem;color:#28231f;background:#fffdf8;font:1rem/1.6 system-ui}h1,h2{font-family:Georgia,serif}h1{font-size:2.4rem}article{border-top:1px solid #d5ccc0;padding:1.6rem 0}article p{white-space:pre-wrap;overflow-wrap:anywhere}time{color:#65533f}img,video{display:block;max-width:100%;max-height:34rem}</style><main><h1>${esc(journal.title)}</h1>${articles.join("")}</main></html>`;
}

async function base64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(Error());
    reader.readAsDataURL(blob);
  });
}
export async function readTravelMedia(file: File): Promise<Stop["media"]> {
  if (file.size > 8 * 1024 * 1024) throw Error();
  if (file.type === "video/mp4" || file.type === "video/webm")
    return { type: file.type, data: await base64(file) };
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error();
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return {
      type: "image/jpeg",
      data: canvas.toDataURL("image/jpeg", 0.82).split(",")[1],
    };
  } finally {
    bitmap.close();
  }
}
