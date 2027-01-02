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
