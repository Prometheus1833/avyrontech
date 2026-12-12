// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { Hono } from "hono";
import { migratedDatabaseFixture } from "./helpers/migratedDatabase";
import { complianceRouter } from "../../cloudflare/workers/api/src/complianceAudit";
import { evidence } from "../../cloudflare/workers/api/src/complianceEvidence";
import {
  previewReport,
  publicPage,
  type AuditTicket,
} from "../shared/complianceAudit";
import type { AppBindings } from "../../cloudflare/workers/api/src/types";

const address = "https://brand.ro/";
const psi = {
  lighthouseResult: {
    finalUrl: address,
    categories: {
      performance: { score: 0.9, auditRefs: [] },
      accessibility: { score: 0.65, auditRefs: [{ id: "color-contrast" }] },
      seo: { score: 1, auditRefs: [] },
    },
    audits: {
      "color-contrast": {
        title: "Contrast insuficient",
        description: "Ajustează culorile.",
        score: 0,
        scoreDisplayMode: "binary",
        details: {
          items: [
            { node: { selector: ".primary" } },
            { node: { selector: ".secondary" } },
          ],
        },
      },
    },
  },
  loadingExperience: {
    id: address,
    metrics: {
      LARGEST_CONTENTFUL_PAINT_MS: { percentile: 4800, category: "SLOW" },
      INTERACTION_TO_NEXT_PAINT: { percentile: 180, category: "FAST" },
      CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 7, category: "FAST" },
    },
  },
};
describe("compliance audit evidence", () => {
  it("normalizes bare hosts and same-origin paths and rejects private or credential-bearing inputs", () => {
    expect(publicPage(" brand.ro ")).toBe(address);
    expect(publicPage("/shop", address)).toBe(address + "shop");
    for (const v of [
      "localhost",
      "http://127.0.0.1",
      "https://[::1]",
      "https://user@site.ro",
      "https://site.ro:8443",
      "https://site.ro/?token=x",
      "//other.ro",
      "ftp://site.ro",
      "https://brand.ro\\@other.ro",
      "https://site.internal",
    ])
      expect(() => publicPage(v, address)).toThrow();
  });
  it("keeps field observations distinct from lab and previews a bounded evidence sample", () => {
    const page = evidence(address, "ro", psi, {
      messages: [{ type: "error", message: "HTML error", lastLine: 41 }],
    });
    expect(page.vitals[2].value).toBe("0.07");
    expect(page.scores.field).toBe(67);
    const preview = previewReport({
      pages: [page],
      lang: "ro",
      summary: "",
      at: 1,
    });
    expect(preview.counts).toEqual({ urgent: 2, moderate: 1, improvements: 3 });
    expect(JSON.stringify(preview)).not.toContain(".secondary");
    expect(page.findings[0].locations).toContain(".secondary");
    expect(preview.pages[0]).not.toHaveProperty("checks");
    expect(
      evidence(
        address,
        "ro",
        {
          ...psi,
          loadingExperience: {
            ...psi.loadingExperience,
            origin_fallback: true,
          },
        },
        null,
      ).scores.field,
    ).toBeNull();
    expect(
      evidence(address, "ro", null, {
        messages: [{ type: "non-document-error", message: "403" }],
      }).html,
    ).toBe(false);
  });
});
describe("public scan to paid report", () => {
  const fixture = migratedDatabaseFixture();
  let db: DatabaseSync, app: Hono<AppBindings>, actor: string;
  function statement(sql: string) {
    let args: SQLInputValue[] = [];
    return {
      bind(...v: SQLInputValue[]) {
        args = v;
        return this;
      },
      first: async () => db.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...args) }),
      run: async () => ({ meta: db.prepare(sql).run(...args) }),
    };
  }
  beforeEach(() => {
    db = fixture();
    actor = "client1";
    for (const id of ["client1", "client2"])
      db.prepare(
        "INSERT INTO users(id,email,password_hash,email_verified,created_at,updated_at) VALUES(?,?,?,1,1,1)",
      ).run(id, id + "@example.test", "synthetic");
    const DB = {
      prepare: statement,
      batch: async (stmts: ReturnType<typeof statement>[]) => {
        db.exec("BEGIN");
        try {
          for (const s of stmts) await s.run();
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      },
    };
    app = new Hono<AppBindings>();
    app.use("*", async (c, next) => {
      Object.assign(c.env, {
        DB,
        TURNSTILE_SECRET: "synthetic",
        TURNSTILE_ALLOWED_HOSTNAMES: "brand.ro",
      });
      c.set("userId", actor);
      await next();
    });
    app.route("/", complianceRouter);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (raw: string) => {
        const u = new URL(String(raw));
        if (u.hostname === "challenges.cloudflare.com")
          return Response.json({
            success: true,
            action: "compliance-scan",
            hostname: "brand.ro",
          });
        if (u.hostname === "www.googleapis.com") return Response.json(psi);
        if (u.hostname === "validator.w3.org")
          return Response.json({ messages: [] });
        if (u.hostname === "api.microlink.io")
          return Response.json({
            status: "success",
            statusCode: 200,
            data: { url: address, pageTitle: "Brand" },
          });
        throw Error("unexpected provider");
      }),
    );
  });
  afterEach(() => {
    db.close();
    vi.unstubAllGlobals();
  });
  function req(path: string, data?: unknown, method = data ? "POST" : "GET") {
    return app.request(
      path,
      {
        method,
        headers: { "Content-Type": "application/json" },
        body: data ? JSON.stringify(data) : undefined,
      },
      {},
    );
  }
  const scan = {
    url: address,
    pages: [],
    token: "synthetic",
    company_url: "",
    lang: "ro",
  };
  it("keeps the report private, locks price and ownership, and survives repeated orders", async () => {
    expect(await (await req("/api/public/compliance/offer")).json()).toEqual({
      maxPages: 3,
      price: 19900,
    });
    const response = await req("/api/public/compliance/scan", scan);
    expect(response.status).toBe(201);
    const { id, receipt, preview } = (await response.json()) as AuditTicket;
    expect(preview.summary).toContain("Brand");
    const path = "/api/compliance/account/" + id;
    expect(
      (await req("/api/public/compliance/" + id + "/prepare", { receipt }))
        .status,
    ).toBe(200);
    expect((await req(path)).status).toBe(404);
    expect(
      (await req(path + "/claim", { receipt: "0".repeat(64) })).status,
    ).toBe(404);
    expect((await req(path + "/claim", { receipt })).status).toBe(200);
    expect(await (await req(path)).json()).toMatchObject({
      report: null,
      price: 19900,
    });
    expect((await req(path + "/order", { price: 1 })).status).toBe(409);
    for (let i = 0; i < 2; i++)
      expect(
        await (await req(path + "/order", { price: 19900 })).json(),
      ).toEqual({ orderId: id });
    expect(
      db
        .prepare(
          "SELECT count(*) n FROM commerce_orders WHERE id=? AND total_cents=19900",
        )
        .get(id)?.n,
    ).toBe(1);
    db.prepare(
      "INSERT INTO billing_order_fulfillments(order_id,provider,provider_reference,created_at) VALUES(?,'stripe','synthetic',1)",
    ).run(id);
    db.prepare("UPDATE commerce_orders SET status='paid' WHERE id=?").run(id);
    expect(JSON.stringify(await (await req(path)).json())).toContain(
      ".secondary",
    );
    db.prepare(
      "UPDATE checkout_receipts SET refunded_at=2 WHERE order_id=?",
    ).run(id);
    expect(await (await req(path)).json()).toMatchObject({ report: null });
    actor = "client2";
    expect((await req(path)).status).toBe(404);
    expect((await req(path + "/claim", { receipt })).status).toBe(404);
    expect((await req(path + "/order", { price: 19900 })).status).toBe(409);
  });
  it("returns measured DOM checks on Google quota exhaustion and keeps partial scans free", async () => {
    const providers = fetch;
    vi.stubGlobal("fetch", async (raw: string) =>
      new URL(raw).hostname === "www.googleapis.com"
        ? new Response(null, { status: 429 })
        : providers(raw),
    );
    const result = await req("/api/public/compliance/scan", scan);
    expect(result.status).toBe(201);
    const ticket = (await result.json()) as AuditTicket;
    expect(ticket.price).toBe(0);
    expect(ticket.preview.pages[0]).toMatchObject({
      structure: true,
      lab: false,
      checked: 7,
      scores: { field: null, lab: null },
    });
    expect(
      ticket.preview.sections.find((s) => s.area === "access")?.basis,
    ).toBe("DOM");
    const path = "/api/compliance/account/" + ticket.id;
    expect(
      (await req(path + "/claim", { receipt: ticket.receipt })).status,
    ).toBe(200);
    expect((await req(path + "/order", { price: 19900 })).status).toBe(409);
  });
  it("rejects foreign pages and honeypots before contacting a provider", async () => {
    for (const input of [
      { ...scan, pages: ["https://other.ro/"] },
      { ...scan, company_url: "bot" },
    ])
      expect((await req("/api/public/compliance/scan", input)).status).toBe(
        400,
      );
    expect(fetch).not.toHaveBeenCalled();
  });
});
