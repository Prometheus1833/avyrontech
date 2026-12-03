import { z } from "zod";
import type { Env } from "../types";
import { readJsonBodyUpTo } from "../requestBody";
import type { Supplier } from "../../../../../src/shared/studioPhysical";

export type CatalogEntry = { key: string; label: string };
type Settings = Pick<
  Env,
  "STUDIO_GELATO_CATALOG_KEY" | "STUDIO_PRINTCOM_STAGING_KEY"
>;
type PriceTier = { quantity: number; price: number; currency: string };
type Adapter = {
  destinationRO?: (env: Settings, send: typeof fetch) => Promise<boolean>;
  pricesRO?: (
    env: Settings,
    sku: string,
    pages: number | undefined,
    send: typeof fetch,
  ) => Promise<PriceTier[]>;
  getTechnicalDetails?: (
    env: Settings,
    sku: string,
    send: typeof fetch,
  ) => Promise<
    | {
        kind: "configuration";
        groups: { title: string; locked: boolean; options: string[] }[];
      }
    | { kind: "eu-stock"; status: string; replenishment: string | null }
  >;
  channel: "partner" | "csv" | "api";
  listCatalog?: (env: Settings, send: typeof fetch) => Promise<CatalogEntry[]>;
  inspectProduct?: (
    env: Settings,
    sku: string,
    send: typeof fetch,
  ) => Promise<{ sku: string; printable: boolean; supportsRomania: boolean }>;
};

async function read(
  url: string,
  header: string,
  credential: string | undefined,
  send: typeof fetch,
  payload?: { products: string[] },
) {
  if (!credential) throw new Error("credential_missing");
  const response = await send(url, {
    method: payload ? "POST" : "GET",
    body: payload ? JSON.stringify(payload) : undefined,
    headers: {
      [header]: credential,
      accept: "application/json",
      ...(payload ? { "Content-Type": "application/json" } : {}),
    },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error("provider_unavailable");
  }
  const parsed = await readJsonBodyUpTo(response, 2 * 1024 * 1024);
  if (!parsed.ok) throw new Error("provider_response_invalid");
  return parsed.value;
}
const code = z.string().min(1).max(250);
const supplierSku = z.string().regex(/^[A-Za-z0-9_-]{1,250}$/);
const gelato: Adapter = {
  async getTechnicalDetails(env, sku, send) {
    supplierSku.parse(sku);
    const raw = await read(
      "https://product.gelatoapis.com/v3/stock/region-availability",
      "X-API-KEY",
      env.STUDIO_GELATO_CATALOG_KEY,
      send,
      { products: [sku] },
    );
    const result = z
      .object({
        productsAvailability: z.array(
          z.object({
            productUid: code,
            availability: z.array(
              z.object({
                stockRegionUid: code,
                status: code,
                replenishmentDate: z
                  .string()
                  .regex(/^\d{4}-\d{2}-\d{2}$/)
                  .nullish(),
              }),
            ),
          }),
        ),
      })
      .parse(raw);
    const matches = result.productsAvailability
      .filter((p) => p.productUid === sku)
      .flatMap((p) => p.availability.filter((a) => a.stockRegionUid === "EU"));
    if (matches.length !== 1) throw Error("stock_unverified");
    const status = z
      .enum([
        "in-stock",
        "out-of-stock",
        "out-of-stock-replenishable",
        "non-stockable",
        "not-supported",
      ])
      .parse(matches[0].status);
    return {
      kind: "eu-stock",
      status,
      replenishment: matches[0].replenishmentDate ?? null,
    };
  },
  channel: "api",
  async listCatalog(env, send) {
    const data = await read(
      "https://product.gelatoapis.com/v3/catalogs",
      "X-API-KEY",
      env.STUDIO_GELATO_CATALOG_KEY,
      send,
    );
    return z
      .array(z.object({ catalogUid: code, title: code }))
      .parse(data)
      .map((p) => ({ key: p.catalogUid, label: p.title }));
  },
  async pricesRO(env, sku, pages, send) {
    if (
      !/^[a-zA-Z0-9_-]{1,250}$/.test(sku) ||
      (pages !== undefined &&
        (!Number.isInteger(pages) || pages < 1 || pages > 2000))
    )
      throw new Error("invalid_specification");
    const query = new URLSearchParams({ country: "RO", currency: "EUR" });
    if (pages !== undefined) query.set("pageCount", String(pages));
    const data = await read(
      "https://product.gelatoapis.com/v3/products/" + sku + "/prices?" + query,
      "X-API-KEY",
      env.STUDIO_GELATO_CATALOG_KEY,
      send,
    );
    const tiers = z
      .array(
        z.object({
          productUid: code,
          country: code,
          currency: code,
          quantity: z.number().int().positive(),
          price: z.number().finite().nonnegative(),
          pageCount: z.number().int().nullish(),
        }),
      )
      .parse(data);
    return tiers
      .filter(
        (t) =>
          t.productUid === sku &&
          t.country === "RO" &&
          t.currency === "EUR" &&
          (t.pageCount ?? undefined) === pages,
      )
      .map(({ quantity, price, currency }) => ({ quantity, price, currency }));
  },
  async inspectProduct(env, sku, send) {
    if (!/^[a-zA-Z0-9_-]{1,250}$/.test(sku)) throw new Error("invalid_sku");
    const data = await read(
      "https://product.gelatoapis.com/v3/products/" + sku,
      "X-API-KEY",
      env.STUDIO_GELATO_CATALOG_KEY,
      send,
    );
    const p = z
      .object({
        productUid: code,
        isPrintable: z.boolean(),
        supportedCountries: z.array(code),
        notSupportedCountries: z.array(code),
      })
      .parse(data);
    if (p.productUid !== sku) throw new Error("provider_response_invalid");
    return {
      sku,
      printable: p.isPrintable,
      supportsRomania:
        p.supportedCountries.includes("RO") &&
        !p.notSupportedCountries.includes("RO"),
    };
  },
};
const printcom: Adapter = {
  async getTechnicalDetails(env, sku, send) {
    supplierSku.parse(sku);
    const key = env.STUDIO_PRINTCOM_STAGING_KEY;
    const raw = await read(
      "https://api.stg.print.com/products/" + encodeURIComponent(sku),
      "Authorization",
      key && "PrintApiKey " + key,
      send,
    );
    const result = z
      .object({
        properties: z.array(
          z.object({
            title: code,
            locked: z.boolean(),
            options: z.array(z.object({ name: code })),
          }),
        ),
      })
      .parse(raw);
    return {
      kind: "configuration",
      groups: result.properties.map((p) => ({
        title: p.title,
        locked: p.locked,
        options: p.options.map((o) => o.name),
      })),
    };
  },
  channel: "api",
  async destinationRO(env, send) {
    const key = env.STUDIO_PRINTCOM_STAGING_KEY;
    const data = await read(
      "https://api.stg.print.com/shipping/shippable-countries",
      "Authorization",
      key && "PrintApiKey " + key,
      send,
    );
    const country = z.object({ slug: code });
    const rows = z.union([z.array(country), country]).parse(data);
    return (Array.isArray(rows) ? rows : [rows]).some((c) =>
      ["ro", "romania"].includes(c.slug.toLowerCase()),
    );
  },
  async listCatalog(env, send) {
    const key = env.STUDIO_PRINTCOM_STAGING_KEY;
    const data = await read(
      "https://api.stg.print.com/products",
      "Authorization",
      key && "PrintApiKey " + key,
      send,
    );
    const row = z.object({ sku: code, titleSingle: code });
    const parsed = z
      .union([z.array(row), z.object({ items: z.union([z.array(row), row]) })])
      .parse(data);
    const items = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.items)
        ? parsed.items
        : [parsed.items];
    return items.map((p) => ({ key: p.sku, label: p.titleSingle }));
  },
};
const printurionline: Adapter = { channel: "partner" };
const printoteca: Adapter = { channel: "csv" };
export const adapters: Record<Supplier, Adapter> = {
  printcom,
  gelato,
  printurionline,
  printoteca,
};
