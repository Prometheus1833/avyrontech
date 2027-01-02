import { z } from "zod";
import type { Lab, Field } from "../../../../../src/shared/webmetry";
import { normalize, bounded } from "./probe";
const value = z.number().finite().nonnegative();
const lighthouse = z.object({
  lighthouseResult: z.object({
    finalUrl: z.string(),
    runtimeError: z.unknown().optional(),
    categories: z.record(
      z.string(),
      z.object({ score: value.max(1).nullish() }),
    ),
    audits: z.record(
      z.string(),
      z.object({ numericValue: value.nullish(), score: value.nullish() }),
    ),
  }),
});
export function labResult(raw: unknown, url: string): Lab | undefined {
  const parsed = lighthouse.safeParse(raw);
  if (!parsed.success) return;
  const { audits, categories, finalUrl, runtimeError } =
    parsed.data.lighthouseResult;
  if (runtimeError || normalize(finalUrl, url) !== url) return;
  const metric = (id: string) => audits[id]?.numericValue ?? undefined;
  const score = (id: string) =>
    categories[id]?.score == null
      ? undefined
      : Math.round(categories[id].score * 100);
  return {
    lcp: metric("largest-contentful-paint"),
    cls: metric("cumulative-layout-shift"),
    tbt: metric("total-blocking-time"),
    fcp: metric("first-contentful-paint"),
    performance: score("performance"),
    access: score("accessibility"),
    seo: score("seo"),
    best: score("best-practices"),
    issues: Object.keys(audits).filter(
      (k) =>
        audits[k].score === 0 &&
        ["color-contrast", "label", "image-alt", "button-name"].includes(k),
    ),
  };
}
const date = z
  .object({
    year: z.number().int(),
    month: z.number().int().min(1).max(12),
    day: z.number().int().min(1).max(31),
  })
  .transform((x) =>
    new Date(Date.UTC(x.year, x.month - 1, x.day)).toISOString().slice(0, 10),
  );
const crux = z.object({
  record: z.object({
    key: z.object({
      url: z.string().optional(),
      origin: z.string().optional(),
      formFactor: z.string(),
    }),
    collectionPeriod: z.object({ firstDate: date, lastDate: date }),
    metrics: z.record(z.string(), z.unknown()),
  }),
});
export async function fieldResult(
  url: string,
  device: "mobile" | "desktop",
  query: (body: Record<string, string>) => Promise<unknown>,
): Promise<Field | undefined> {
  const formFactor = device === "mobile" ? "PHONE" : "DESKTOP";
  for (const level of ["url", "origin"] as const) {
    const target = level === "url" ? url : new URL(url).origin;
    const raw = await query({ [level]: target, formFactor });
    if (raw === null) continue;
    const result = crux.safeParse(raw);
    if (!result.success) return;
    const { key, collectionPeriod, metrics } = result.data.record;
    if (key[level] !== target || key.formFactor !== formFactor) return;
    const get = (k: string) => {
      const v = z
        .object({
          percentiles: z.object({
            p75: z.union([value, z.string().regex(/^\d+(?:\.\d+)?$/)]),
          }),
        })
        .safeParse(metrics[k]);
      return v.success ? Number(v.data.percentiles.p75) : undefined;
    };
    return {
      level,
      from: collectionPeriod.firstDate,
      to: collectionPeriod.lastDate,
      lcp: get("largest_contentful_paint"),
      inp: get("interaction_to_next_paint"),
      cls: get("cumulative_layout_shift"),
    };
  }
}
type Grant = {
  owner: string;
  project: string;
  origin: string;
  scope: string;
  expires: number;
};
export async function inspectGoogle(
  grant: Grant,
  owner: string,
  project: string,
  url: string,
  post: (
    url: string,
    body: Record<string, string>,
    signal: AbortSignal,
  ) => Promise<Response>,
) {
  if (
    grant.owner !== owner ||
    grant.project !== project ||
    grant.origin !== new URL(normalize(url)).origin ||
    grant.expires <= Date.now() ||
    grant.scope !== "https://www.googleapis.com/auth/webmasters.readonly"
  )
    return;
  const response = await post(
    "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
    { siteUrl: grant.origin + "/", inspectionUrl: url },
    AbortSignal.timeout(6000),
  );
  if (!response.ok || response.redirected) return;
  const parsed = z
    .object({
      inspectionResult: z.object({
        indexStatusResult: z.object({
          verdict: z.string().max(40),
          lastCrawlTime: z.string().max(64).optional(),
        }),
      }),
    })
    .safeParse(JSON.parse(await bounded(response, 128000)));
  return parsed.success
    ? parsed.data.inspectionResult.indexStatusResult
    : undefined;
}
export const bingPortal = {
  url: "https://www.bing.com/webmasters/",
  aiPerformance: "portal-only",
  api: "unavailable",
} as const;

export type SearchSource = "inspection" | "analytics" | "bing";
type Traffic = {
  from: string;
  to: string;
  clicks: number;
  impressions: number;
};
export type SearchResult =
  { verdict: string; lastCrawlTime?: string } | Traffic;
const count = z.number().int().nonnegative().safe();
export function searchRequest(source: SearchSource, url: string, now: number) {
  const siteUrl = new URL(normalize(url)).origin + "/";
  const date = (days: number) =>
    new Date(now - days * 86400000).toISOString().slice(0, 10);
  const startDate = date(30),
    endDate = date(3);
  return {
    source,
    siteUrl,
    url,
    startDate,
    endDate,
    body:
      source === "analytics"
        ? {
            startDate,
            endDate,
            dimensions: ["page"],
            rowLimit: 1,
            dimensionFilterGroups: [
              {
                filters: [
                  { dimension: "page", operator: "equals", expression: url },
                ],
              },
            ],
          }
        : source === "inspection"
          ? { siteUrl, inspectionUrl: url }
          : { siteUrl },
  };
}
export function searchResult(
  request: ReturnType<typeof searchRequest>,
  raw: unknown,
): SearchResult | undefined {
  const { url, source, startDate: from, endDate: to } = request;
  if (source === "inspection") {
    const result = z
      .object({
        inspectionResult: z.object({
          indexStatusResult: z.object({
            verdict: z.enum([
              "VERDICT_UNSPECIFIED",
              "PASS",
              "PARTIAL",
              "FAIL",
              "NEUTRAL",
            ]),
            lastCrawlTime: z.string().datetime({ offset: true }).optional(),
          }),
        }),
      })
      .safeParse(raw);
    return result.success
      ? result.data.inspectionResult.indexStatusResult
      : undefined;
  }
  if (source === "analytics") {
    const result = z
      .object({
        rows: z
          .array(
            z.object({
              keys: z.tuple([z.literal(url)]),
              clicks: count,
              impressions: count,
            }),
          )
          .length(1),
      })
      .safeParse(raw);
    if (!result.success) return;
    const { clicks, impressions } = result.data.rows[0];
    return { from, to, clicks, impressions };
  }
  // GetPageStats is a list of top pages. Do not treat omission as zero.
  const result = z
    .object({
      d: z
        .array(
          z.object({
            Query: z.string(),
            Clicks: count,
            Impressions: count,
            Date: z.string(),
          }),
        )
        .max(5000),
    })
    .safeParse(raw);
  if (!result.success) return;
  const days = new Map<string, { clicks: number; impressions: number }>();
  for (const row of result.data.d) {
    if (row.Query !== url) continue;
    const stamp = /^\/Date\((\d{13})([+-]\d{4})?\)\/$/.exec(row.Date);
    if (!stamp) return;
    const offset = Number(stamp[2] || 0);
    const day = new Date(
      Number(stamp[1]) +
        (Math.trunc(offset / 100) * 60 + (offset % 100)) * 60000,
    )
      .toISOString()
      .slice(0, 10);
    if (day < from || day > to) continue;
    if (days.has(day)) return;
    days.set(day, { clicks: row.Clicks, impressions: row.Impressions });
  }
  const latest = [...days.keys()].sort().pop();
  if (latest) return { from: latest, to: latest, ...days.get(latest)! };
}
