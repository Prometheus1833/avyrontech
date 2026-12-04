// @vitest-environment node
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import type { SQLInputValue } from "node:sqlite";
import { expect, test, vi } from "vitest";
import { Hono } from "hono";
import { adapters } from "../../cloudflare/workers/api/src/fulfillment/providers";
import { productionPartner } from "../../cloudflare/workers/api/src/fulfillment/partner";
import { physicalRouter } from "../../cloudflare/workers/api/src/fulfillment/router";
import type { AppBindings, Env } from "../../cloudflare/workers/api/src/types";
import { pricePhysicalQuote, type QuoteInputs } from "../shared/studioPhysical";
const { DatabaseSync } = createRequire(import.meta.url)(
  "node:sqlite",
) as typeof import("node:sqlite");
const costs: QuoteInputs = {
  production: 10000,
  shipping: 1000,
  irrecoverableTax: 0,
  operations: 200,
  rework: 100,
  markupBps: 5000,
  fixedMarkup: 0,
  discount: 0,
  vatBps: 2000,
  feeBps: 200,
  fixedFee: 40,
  minimumBps: 1000,
};
test("prices the lot, applies fees to VAT-inclusive payment and guards discounted contribution", () => {
  expect(pricePhysicalQuote(costs)).toEqual({
    landed: 11000,
    net: 16500,
    vat: 3300,
    gross: 19800,
    paymentFee: 436,
    grossMargin: 5500,
    contribution: 4764,
    marginPassed: true,
  });
  expect(pricePhysicalQuote({ ...costs, discount: 4700 }).marginPassed).toBe(
    false,
  );
  expect(pricePhysicalQuote({ ...costs, minimumBps: 0, fixedFee: 4804 })).toMatchObject({ contribution: 0, marginPassed: false });
  expect(() => pricePhysicalQuote({ ...costs, production: 1.5 })).toThrow();
});
test("provider catalog routes use documented hosts, refuse redirects and screen destination and price tiers", async () => {
  const send = vi.fn<typeof fetch>();
  const json = (data: unknown) => new Response(JSON.stringify(data));
  send.mockResolvedValueOnce(json([{ catalogUid: "cards", title: "Cards" }]));
  expect(
    await adapters.gelato.listCatalog!(
      { STUDIO_GELATO_CATALOG_KEY: "test" },
      send,
    ),
  ).toEqual([{ key: "cards", label: "Cards" }]);
  expect(send.mock.calls[0]).toMatchObject([
    "https://product.gelatoapis.com/v3/catalogs",
    { redirect: "error", headers: { "X-API-KEY": "test" } },
  ]);
  send.mockResolvedValueOnce(
    json({
      productUid: "book",
      isPrintable: true,
      supportedCountries: ["RO"],
      notSupportedCountries: ["RO"],
    }),
  );
  expect(
    (
      await adapters.gelato.inspectProduct!(
        { STUDIO_GELATO_CATALOG_KEY: "test" },
        "book",
        send,
      )
    ).supportsRomania,
  ).toBe(false);
  send.mockResolvedValueOnce(
    json([
      {
        productUid: "book",
        country: "RO",
        currency: "EUR",
        quantity: 20,
        price: 112.5,
        pageCount: 32,
      },
      {
        productUid: "book",
        country: "US",
        currency: "USD",
        quantity: 10,
        price: 35,
        pageCount: 32,
      },
    ]),
  );
  expect(
    await adapters.gelato.pricesRO!(
      { STUDIO_GELATO_CATALOG_KEY: "test" },
      "book",
      32,
      send,
    ),
  ).toEqual([{ quantity: 20, price: 112.5, currency: "EUR" }]);
  send.mockResolvedValueOnce(json([{ slug: "ro" }]));
  expect(
    await adapters.printcom.destinationRO!(
      { STUDIO_PRINTCOM_STAGING_KEY: "test" },
      send,
    ),
  ).toBe(true);
  await expect(adapters.printcom.listCatalog!({}, send)).rejects.toThrow(
    "credential_missing",
  );
  expect(send).toHaveBeenCalledTimes(4);
  expect(adapters.printoteca.listCatalog).toBeUndefined();
  expect(adapters.printurionline.listCatalog).toBeUndefined();
});
test("technical lookups check the mapped print configuration and exact regional stock",async()=>{
  const send = vi.fn<typeof fetch>();
  const json = (body:unknown)=>new Response(JSON.stringify(body));
  send.mockResolvedValueOnce(json({properties:[{title:"Stock",locked:false,options:[{name:"Matte"}]}]}));
  expect(await adapters.printcom.getTechnicalDetails!({STUDIO_PRINTCOM_STAGING_KEY:"test"},"cards",send)).toEqual({kind:"configuration",groups:[{title:"Stock",locked:false,options:["Matte"]}]});
  expect(send.mock.calls[0]).toMatchObject(["https://api.stg.print.com/products/cards",{method:"GET",redirect:"error",headers:{Authorization:"PrintApiKey test"}}]);
  const stock = {productsAvailability:[{productUid:"book",availability:[{stockRegionUid:"EU",status:"non-stockable"}]}]};
  send.mockResolvedValueOnce(json(stock)).mockResolvedValueOnce(json(stock));
  expect(await adapters.gelato.getTechnicalDetails!({STUDIO_GELATO_CATALOG_KEY:"test"},"book",send)).toEqual({kind:"eu-stock",status:"non-stockable",replenishment:null});
  expect(send.mock.calls[1]).toMatchObject(["https://product.gelatoapis.com/v3/stock/region-availability",{method:"POST",body:JSON.stringify({products:["book"]})}]);
  await expect(adapters.gelato.getTechnicalDetails!({STUDIO_GELATO_CATALOG_KEY:"test"},"frame",send)).rejects.toThrow("stock_unverified");
});
test("admin rehearsals are isolated, idempotent, expire and record each successful state change once", async () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`PRAGMA foreign_keys=ON;
      CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,disabled_at INTEGER,email_verified INTEGER);
      CREATE TABLE commercial_catalog_codes(id TEXT PRIMARY KEY, entity_type TEXT, sku TEXT UNIQUE, accounting_code TEXT);
      INSERT INTO commercial_catalog_codes VALUES('catalog','product','TEST-PRODUCT','TEST-ART');
      CREATE TABLE agency_collaborators(id TEXT PRIMARY KEY,code TEXT,status TEXT,archived_at INTEGER,account_user_id TEXT,client_id TEXT);
      CREATE TABLE client_account_access(client_id TEXT,user_id TEXT);
      CREATE TABLE client_organizations(client_id TEXT,organization_id TEXT);
      CREATE TABLE organizations(id TEXT,status TEXT);
      CREATE TABLE organization_memberships(organization_id TEXT,user_id TEXT,status TEXT);
      CREATE TABLE user_roles(user_id TEXT,role TEXT);
      CREATE TABLE platform_principals(email TEXT,role TEXT,status TEXT);
      CREATE TABLE rate_limit_counters(scope_key TEXT,window_start INTEGER,count INTEGER,expires_at INTEGER,PRIMARY KEY(scope_key,window_start));
      INSERT INTO users VALUES('a','a',NULL,1),('b','b',NULL,1),('visitor','v',NULL,1);
      INSERT INTO user_roles VALUES('a','admin'),('b','admin');
      INSERT INTO platform_principals VALUES('a','platform_owner','active'),('b','superadmin','active');`);
    db.exec(
      readFileSync(
        "cloudflare/d1/migrations/0127_studio_physical_rehearsals.sql",
        "utf8",
      ),
    );
    db.exec(readFileSync("cloudflare/d1/migrations/0132_studio_supplier_qualification.sql","utf8"));
    const env = {
      DB: {
        prepare: (sql: string) => ({
          all: async () => ({ results: db.prepare(sql).all() }),
          bind: (...args: SQLInputValue[]) => ({
            first: async () => db.prepare(sql).get(...args),
            all: async () => ({ results: db.prepare(sql).all(...args) }),
            run: async () => ({ meta: db.prepare(sql).run(...args) }),
          }),
        }),
      },
    } as unknown as Env;
    const app = new Hono<AppBindings>();
    let actor = "visitor";
    app.use("*", async (c, next) => {
      c.set("userId", actor);
      await next();
    });
    app.route("/", physicalRouter);
    app.route("/", productionPartner);
    const call = (path: string, body?: unknown) =>
      app.request(
        "https://test.local/api/produse/admin/physical/" + path,
        body ? { method: "POST", body: JSON.stringify(body) } : {},
        env,
      );
    const id = crypto.randomUUID(),
      draft = {
        id,
        service: "carte-de-vizita",
        supplier: "gelato",
        quantity: 100,
        routing: {
          specification: "mat-v1",
          days: 5,
          quality: 90,
          incidentBps: 5,
          available: true,
          compatible: true,
          whiteLabel: true,
          destinationConfirmed: true,
        },
        costs,
      };
    expect((await call("rehearsals", draft)).status).toBe(403);
    expect((await call("variants/history")).status).toBe(403);
    actor = "a";
    const variant = {
      sku: "TEST-PRODUCT",
      supplier: "gelato",
      service: "carte-de-vizita",
      key: "test-mat",
      version: 0,
      supplierSku: "test-sku",
      material: "Carton sintetic",
      finish: "Mat",
      dimensions: "90x50",
      preset: "test-v1",
      evidence: "FIXTURE-001",
      stage: "documented",
    };
    expect(
      (await call("variants", { ...variant, sku: "unknown" })).status,
    ).toBe(409);
    expect((await call("variants", variant)).status).toBe(200);
    expect(await (await call("catalog/gelato", {})).json()).toEqual({items:[{key:"test-sku",label:"carte-de-vizita"}]});
    const qualification = {sku:variant.sku,supplier:variant.supplier,key:variant.key,revision:1};
    const queryQualification=(revision:number)=>"qualification?"+new URLSearchParams({...qualification,revision:String(revision)});
    const approve=(scope:string,revision:number,expected=0)=>call("qualification",{...qualification,revision,scope,decision:"approved",evidence:"FIXTURE-APPROVAL",expected,confirmed:true});
    actor="visitor";
    expect((await call(queryQualification(1))).status).toBe(403);
    expect((await call("suppliers")).status).toBe(403);
    expect((await approve("supplier",1)).status).toBe(403);
    actor="a";
    expect(await (await call(queryQualification(1))).json()).toMatchObject({qualified:false,checks:Array(4).fill({decision:"pending",revision:0})});
    expect((await approve("variant",1)).status).toBe(409);
    for(const scope of ["supplier","division","service"]) expect((await approve(scope,1)).status).toBe(200);
    expect((await approve("supplier",1)).status).toBe(409);
    const registry=await (await call("suppliers")).json() as {items:Record<string,unknown>[]};
    expect(registry.items).toHaveLength(4);
    expect(registry.items.find(row=>row.id==="gelato")).toMatchObject({technicalLookup:true,credentialConfigured:false,decision:"approved",productionOrders:false});
    expect(registry.items.find(row=>row.id==="printoteca")).toMatchObject({technicalLookup:false,credentialConfigured:null,decision:"pending",productionOrders:false});
    expect((await call("variants", variant)).status).toBe(409);
    expect(
      (await call("variants", { ...variant, version: 1, stage: "suspended" }))
        .status,
    ).toBe(200);
    expect(await (await call("catalog/gelato", {})).json()).toEqual({items:[]});
    const historyUrl = "variants/history?sku=TEST-PRODUCT&supplier=gelato&key=test-mat";
    expect(await (await call(historyUrl)).json()).toMatchObject({items:[{stage:"suspended",revision:2},{stage:"documented",revision:1}],next:null});
    expect(await (await call(historyUrl + "&before=2")).json()).toMatchObject({items:[{revision:1}]});
    expect((await call("variants?before=0")).status).toBe(400);
    expect((await call("catalog/gelato/test-sku/details",{})).status).toBe(409);
    expect((await call("rehearsals", { ...draft, quantity:99 })).status).toBe(400);
    expect(await (await call("variants")).json()).toMatchObject({
      items: [{ stage: "suspended", revision: 2, accounting_code: "TEST-ART" }],
    });

    expect((await call("variants",{...variant,version:2,stage:"sample_verified"})).status).toBe(200);
    expect((await call(queryQualification(2))).status).toBe(409);
    expect((await approve("variant",3)).status).toBe(200);
    expect(await (await call(queryQualification(3))).json()).toMatchObject({qualified:true});
    expect((await call("qualification",{...qualification,revision:3,scope:"supplier",decision:"suspended",evidence:"FIXTURE-SUSPENSION",expected:1,confirmed:true})).status).toBe(200);
    expect(await (await call(queryQualification(3))).json()).toMatchObject({qualified:false});
    expect((await call("variants",{...variant,version:3,stage:"documented"})).status).toBe(200);
    expect(await (await call(queryQualification(4))).json()).toMatchObject({checks:[{decision:"suspended"},{decision:"approved"},{decision:"approved"},{decision:"pending"}]});
    expect((await call("rehearsals", draft)).status).toBe(200);
    expect((await call("rehearsals", draft)).status).toBe(200);
    expect((await call("rehearsals", { ...draft, quantity: 101 })).status).toBe(
      409,
    );
    const step = { from: "quoted", to: "design_approved", revision: 0 };
    actor = "b";
    expect(await (await call("rehearsals")).json()).toEqual({ items: [] });
    expect((await call("rehearsals/" + id + "/step", step)).status).toBe(409);
    actor = "a";
    expect((await call("rehearsals/" + id + "/step", step)).status).toBe(200);
    expect((await call("rehearsals/" + id + "/step", step)).status).toBe(409);
    expect(
      db
        .prepare("SELECT count(*) n FROM studio_physical_rehearsal_events")
        .get()?.n,
    ).toBe(1);
    const blocked = crypto.randomUUID();
    await call("rehearsals", {
      ...draft,
      id: blocked,
      costs: { ...costs, discount: 4700 },
    });
    expect((await call("rehearsals/" + blocked + "/step", step)).status).toBe(
      409,
    );
    for (const [revision, from, to] of [
      [1, "design_approved", "preflight_passed"],
      [2, "preflight_passed", "payment_confirmed"],
      [3, "payment_confirmed", "production_approved"],
      [4, "production_approved", "submitted"],
    ]) {
      expect(
        (await call("rehearsals/" + id + "/step", { from, to, revision }))
          .status,
      ).toBe(200);
    }
    db.exec(
      "INSERT INTO agency_collaborators VALUES('contract','TEST','active',NULL,'visitor',NULL)",
    );
    expect(
      (
        await call("rehearsals/" + id + "/assign", {
          code: "TEST",
          confirmed: true,
        })
      ).status,
    ).toBe(200);
    const partner = () =>
      app.request(
        "https://test.local/api/collaborations/production/rehearsals",
        {},
        env,
      );
    actor = "b";
    expect(await (await partner()).json()).toEqual({ items: [] });
    actor = "visitor";
    expect(await (await partner()).json()).toEqual({
      items: [
        {
          id,
          service: draft.service,
          quantity: 100,
          state: "submitted",
          revision: 5,
        },
      ],
    });
    const worksheet = () =>
      app.request(
        "https://test.local/api/collaborations/production/rehearsals/" +
          id +
          "/worksheet",
        {},
        env,
      );
    const file = await worksheet();
    expect(file.headers.get("cache-control")).toContain("no-store");
    expect(await file.text()).toContain('"AVYRON-TEST"');
    actor = "b";
    expect((await worksheet()).status).toBe(404);
    actor = "visitor";
    const accept = () =>
      app.request(
        "https://test.local/api/collaborations/production/rehearsals/" + id,
        {
          method: "POST",
          body: JSON.stringify({ from: "submitted", revision: 5 }),
        },
        env,
      );
    expect((await accept()).status).toBe(200);
    expect((await accept()).status).toBe(409);
    db.exec("UPDATE agency_collaborators SET status='paused'");
    expect(await (await partner()).json()).toEqual({ items: [] });
    actor = "a";
    for (const [revision, from, to] of [
      [6, "accepted", "in_production"],
      [7, "in_production", "quality_control"],
      [8, "quality_control", "shipped"],
      [9, "shipped", "delivered"],
    ]) {
      expect(
        (await call("rehearsals/" + id + "/step", { from, to, revision }))
          .status,
      ).toBe(200);
    }
    const invoice = {
      currency: "EUR",
      actualMinor: 2300,
      ronPerUnitMicros: 5000000,
    };
    expect(
      await (await call("rehearsals/" + id + "/reconcile", invoice)).json(),
    ).toEqual({ deltaMinor: 500 });
    expect(
      (await call("rehearsals/" + id + "/reconcile", invoice)).status,
    ).toBe(200);
    expect(
      (
        await call("rehearsals/" + id + "/reconcile", {
          ...invoice,
          actualMinor: 2310,
        })
      ).status,
    ).toBe(409);
    const historyPath = "rehearsals/" + id + "/history";
    const history = await (await call(historyPath)).json();
    expect(history).toMatchObject({ estimated: 11000, actual: 11500, revision: 10 });
    expect(history.events.at(-1)).toEqual({ revision: 10, state: "delivered" });
    actor = "b";
    expect((await call(historyPath)).status).toBe(404);
    actor = "a";
    db.exec("UPDATE studio_physical_rehearsals SET created_at=1,expires_at=2");
    expect((await call(historyPath)).status).toBe(404);
    expect(await (await call("rehearsals")).json()).toEqual({ items: [] });
    expect(
      (
        await call("rehearsals/" + id + "/step", {
          from: "design_approved",
          to: "preflight_passed",
          revision: 1,
        })
      ).status,
    ).toBe(409);
  } finally {
    db.close();
  }
});

test("supplier ranking excludes expired or incompatible offers and uses domestic status only after cost, quality, days and incidents", async () => {
  const { rankRehearsals } = await import("../shared/studioPhysical");
  const row = {
    id: "base",
    assigned: 0,
    service: "carte-de-vizita",
    supplier: "gelato",
    quantity: 20,
    state: "quoted",
    revision: 0,
    expires_at: 100,
    result: pricePhysicalQuote(costs),
    routing: {
      specification: "90x50-mat-v1",
      days: 5,
      quality: 90,
      incidentBps: 10,
      compatible: true,
      available: true,
      whiteLabel: true,
      destinationConfirmed: true,
    },
  } as const;
  const local = { ...row, supplier: "printoteca", id: "domestic" } as const;
  const ranked = rankRehearsals(
    [
      row,
      local,
      { ...local, id: "expired", expires_at: 50 },
      {
        ...row,
        id: "wrong",
        routing: { ...row.routing, specification: "another" },
      },
      { ...row, id: "better", result: { ...row.result, landed: 1 } },
    ],
    row,
    5,
    90,
    50,
  );
  expect(ranked.map((r) => r.id)).toEqual(["better", "domestic", "base"]);
});
