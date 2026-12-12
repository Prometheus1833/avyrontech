// @vitest-environment node
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { bucketForType, dayKey, effectiveAccess } from "../../cloudflare/workers/api/src/produseShop";
import { revolutSignatureValid, stripeSignatureValid } from "../../cloudflare/workers/api/src/billingSignatures";
import { issueOblioInvoice } from "../../cloudflare/workers/api/src/invoicingOblio";
import { stripeEventModeMatches, stripePaymentConfirmed } from "../../cloudflare/workers/api/src/billing";
import { ITEMS } from "@/features/produse/data/items";
import { PLANS, PROGRESSION } from "@/features/produse/data/plans";

/**
 * Testele părții de comerț: aici se decid banii și accesul, deci fiecare regulă
 * din pagină („o a doua copiere în aceeași zi nu consumă”, „Studio coboară în
 * Pro după 60 de zile”, „plata nu merge fără chei”) are un test care cade dacă
 * cineva o schimbă din greșeală.
 */

const day = 86400000;

describe("limitele zilnice", () => {
  it("trimite fiecare tip de produs în coșul lui de limită", () => {
    expect(bucketForType("section")).toBe("sections");
    expect(bucketForType("template")).toBe("templates");
    // Restul tipurilor consumă din cota de componente — inclusiv cele noi.
    for (const type of ["component", "effect", "tool", "api", "doc", "logo", "necunoscut"]) {
      expect(bucketForType(type)).toBe("components");
    }
  });

  it("numără zilele după ora României, nu după UTC", () => {
    // 31 decembrie 22:30 UTC e deja 1 ianuarie la București.
    expect(dayKey(Date.UTC(2026, 11, 31, 22, 30))).toBe("2027-01-01");
    expect(dayKey(Date.UTC(2026, 5, 15, 12, 0))).toBe("2026-06-15");
  });
});

describe("progresia accesului", () => {
  const released = Date.UTC(2026, 0, 1);
  const studio = { access: "studio" as const, pro_at: released + 60 * day, free_at: released + 365 * day };
  const pro = { access: "pro" as const, pro_at: null, free_at: released + 365 * day };

  it("ține produsul Studio în Studio până la termen", () => {
    expect(effectiveAccess(studio, released + 59 * day)).toBe("studio");
    expect(effectiveAccess(studio, released + 61 * day)).toBe("pro");
  });

  it("coboară produsele în Free după un an", () => {
    expect(effectiveAccess(pro, released + 364 * day)).toBe("pro");
    expect(effectiveAccess(pro, released + 366 * day)).toBe("free");
    expect(effectiveAccess(studio, released + 366 * day)).toBe("free");
  });

  it("lasă produsele gratuite gratuite", () => {
    expect(effectiveAccess({ access: "free", pro_at: null, free_at: null }, Date.now())).toBe("free");
  });
});

describe("catalogul din D1", () => {
  const seed = readFileSync(resolve(__dirname, "../../cloudflare/d1/migrations/0033_produse_catalog_seed.sql"), "utf8");

  it("are un rând pentru fiecare produs din catalogul paginii", () => {
    for (const item of ITEMS) {
      expect(seed.includes(`('${item.slug}','${item.type}'`), `lipsește din migrare: ${item.slug}`).toBe(true);
    }
  });

  it("duce prețurile în bani, nu în lei", () => {
    const paid = ITEMS.find((item) => item.priceRon)!;
    expect(seed).toContain(`'${paid.slug}'`);
    expect(seed).toMatch(new RegExp(`'${paid.slug}'.*,${paid.priceRon! * 100},`));
  });

  it("ține limitele parteneriatelor identice cu cele afișate", () => {
    const db = new DatabaseSync(":memory:");
    try {
      const dir = resolve("cloudflare/d1/migrations");
      for (const file of readdirSync(dir).filter(file => file.endsWith(".sql")).sort()) db.exec(readFileSync(resolve(dir, file), "utf8"));
      for (const plan of PLANS) {
        expect(db.prepare("SELECT name,price_ron_cents,price_eur_cents,components_per_day,sections_per_day,templates_per_day FROM partnership_plans WHERE id=?").get(plan.id)).toEqual({
          name: plan.name, price_ron_cents: plan.priceRon * 100, price_eur_cents: plan.priceEur * 100,
          components_per_day: plan.limits.components, sections_per_day: plan.limits.sections, templates_per_day: plan.limits.templates,
        });
      }
    } finally { db.close(); }
  }, 30_000);

  it("calculează termenele de progresie din aceleași reguli ca pagina", () => {
    const studio = ITEMS.find((item) => item.access === "studio")!;
    const released = new Date(`${studio.released}T00:00:00Z`).getTime();
    expect(seed).toContain(`,${released + PROGRESSION.proAfterDays * day},${released + PROGRESSION.freeAfterDays * day},`);
  });
});

describe("semnătura Stripe", () => {
  const secret = "whsec_test_123";
  const payload = JSON.stringify({ id: "evt_1", type: "checkout.session.completed" });

  const sign = async (timestampSeconds: number) => {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${timestampSeconds}.${payload}`));
    return [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  };

  it("acceptă o semnătură validă și proaspătă", async () => {
    const now = Date.now();
    const seconds = Math.floor(now / 1000);
    expect(await stripeSignatureValid(secret, `t=${seconds},v1=${await sign(seconds)}`, payload, now)).toBe(true);
  });

  it("refuză semnătura greșită, corpul modificat și evenimentul vechi", async () => {
    const now = Date.now();
    const seconds = Math.floor(now / 1000);
    const valid = await sign(seconds);
    expect(await stripeSignatureValid(secret, `t=${seconds},v1=${"0".repeat(valid.length)}`, payload, now)).toBe(false);
    expect(await stripeSignatureValid(secret, `t=${seconds},v1=${valid}`, `${payload} `, now)).toBe(false);
    // Reluare la mai mult de 5 minute după emitere.
    expect(await stripeSignatureValid(secret, `t=${seconds - 400},v1=${await sign(seconds - 400)}`, payload, now)).toBe(false);
    expect(await stripeSignatureValid(secret, "fără semnătură", payload, now)).toBe(false);
  });
});

describe("confirmarea plății Stripe", () => {
  it("nu livrează abonamente ori plăți asincrone înainte de paid", () => {
    expect(stripePaymentConfirmed(undefined)).toBe(false);
    expect(stripePaymentConfirmed("unpaid")).toBe(false);
    expect(stripePaymentConfirmed("no_payment_required")).toBe(false);
    expect(stripePaymentConfirmed("paid")).toBe(true);
  });
  it("nu amestecă evenimentele test și live", () => {
    expect(stripeEventModeMatches("sk_test_example",false)).toBe(true);
    expect(stripeEventModeMatches("sk_test_example",true)).toBe(false);
    expect(stripeEventModeMatches("sk_live_example",false)).toBe(false);
    expect(stripeEventModeMatches("sk_live_example",true)).toBe(true);
    expect(stripeEventModeMatches(undefined,true)).toBe(false);
  });
});

describe("semnătura Revolut", () => {
  const secret = "revolut_webhook_test";
  const payload = JSON.stringify({ event: "ORDER_COMPLETED", order_id: "order-1" });
  const sign = async (timestamp: string) => {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`v1.${timestamp}.${payload}`));
    return [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  };
  it("acceptă semnături proaspete și refuză reluările vechi", async () => {
    const now = Date.now(), timestamp = String(Math.floor(now / 1000)), signature = await sign(timestamp);
    expect(await revolutSignatureValid(secret, timestamp, `v1=${signature}`, payload, now)).toBe(true);
    expect(await revolutSignatureValid(secret, String(Math.floor(now / 1000) - 400), `v1=${signature}`, payload, now)).toBe(false);
    expect(await revolutSignatureValid(secret, timestamp, `v1=${"0".repeat(64)}`, payload, now)).toBe(false);
  });
});

describe("facturarea Oblio", () => {
  afterEach(() => vi.unstubAllGlobals());
  const input = { orderId:"order-test", buyer:{name:"Client Test",email:"client@example.com"}, lines:[{name:"Abonament AVY",code:"sub-avy",quantity:1,unitPriceMinor:27000}], currency:"RON", issuedAt:Date.UTC(2026,8,24) };
  it("nu trimite nimic fără configurare completă", async () => {
    const fetchMock=vi.fn();vi.stubGlobal("fetch",fetchMock);
    expect(await issueOblioInvoice({} as never,input)).toEqual({issued:false,reason:"approval_required"});expect(fetchMock).not.toHaveBeenCalled();
  });
  it("nu emite cu secretele complete dacă aprobarea nu a fost activată explicit", async () => {
    const fetchMock=vi.fn();vi.stubGlobal("fetch",fetchMock);
    expect(await issueOblioInvoice({OBLIO_CLIENT_ID:"client",OBLIO_CLIENT_SECRET:"secret",OBLIO_CIF:"RO123",OBLIO_SERIES:"AVY",OBLIO_VAT_NAME:"Normala",OBLIO_VAT_PERCENTAGE:"21"} as never,input)).toEqual({issued:false,reason:"approval_required"});
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("folosește OAuth, idempotencyKey și emite numai cu răspuns valid", async () => {
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({access_token:"token"}),{status:200,headers:{"content-type":"application/json"}}))
      .mockResolvedValueOnce(new Response(JSON.stringify({data:{seriesName:"AVY",number:"1042",link:"https://www.oblio.eu/factura.pdf"}}),{status:200,headers:{"content-type":"application/json"}}));
    vi.stubGlobal("fetch",fetchMock);
    const env={OBLIO_CLIENT_ID:"client",OBLIO_CLIENT_SECRET:"secret",OBLIO_CIF:"RO123",OBLIO_SERIES:"AVY",OBLIO_VAT_NAME:"Normala",OBLIO_VAT_PERCENTAGE:"21",OBLIO_AUTO_ISSUE_ENABLED:"true"};
    const result=await issueOblioInvoice(env as never,input);expect(result).toMatchObject({issued:true,series:"AVY",number:"1042"});
    expect(fetchMock.mock.calls[0][0]).toBe("https://www.oblio.eu/api/authorize/token");
    const invoiceBody=JSON.parse(String(fetchMock.mock.calls[1][1]?.body));expect(invoiceBody).toMatchObject({cif:"RO123",orderNumber:"order-test",idempotencyKey:"avyron-order-test",sendEmail:false,products:[{code:"sub-avy",price:270,vatPercentage:21,vatIncluded:true,save:0}]});
  });
  it("păstrează totalul plătit printr-o linie de reducere valorică", async () => {
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({access_token:"token"}),{status:200}))
      .mockResolvedValueOnce(new Response(JSON.stringify({data:{seriesName:"AVY",number:"1043"}}),{status:200}));
    vi.stubGlobal("fetch",fetchMock);
    const env={OBLIO_CLIENT_ID:"client",OBLIO_CLIENT_SECRET:"secret",OBLIO_CIF:"RO123",OBLIO_SERIES:"AVY",OBLIO_VAT_NAME:"Normala",OBLIO_VAT_PERCENTAGE:"21",OBLIO_AUTO_ISSUE_ENABLED:"true"};
    await issueOblioInvoice(env as never,{...input,discountMinor:5400,discountLabel:"Reducere ANUALAVY20"});
    const products=JSON.parse(String(fetchMock.mock.calls[1][1]?.body)).products;
    expect(products[1]).toEqual({name:"Reducere ANUALAVY20",discountType:"valoric",discount:54,discountAllAbove:1});
  });
  it("folosește cota exactă pentru neplătitor, seria AVY și email dezactivat", async () => {
    const fetchMock=vi.fn().mockResolvedValueOnce(Response.json({access_token:"synthetic-token"})).mockResolvedValueOnce(Response.json({data:{seriesName:"AVY",number:"0001"}}));
    vi.stubGlobal("fetch",fetchMock);
    const env={OBLIO_CLIENT_ID:"synthetic",OBLIO_CLIENT_SECRET:"synthetic-secret",OBLIO_CIF:"123456",OBLIO_SERIES:"AVY",OBLIO_VAT_NAME:"Neplatitor TVA",OBLIO_VAT_PERCENTAGE:"0",OBLIO_AUTO_ISSUE_ENABLED:"true"};
    expect(await issueOblioInvoice(env as never,input)).toMatchObject({issued:true,series:"AVY",number:"0001"});
    expect(fetchMock.mock.calls[0][1].body).toBe("client_id=synthetic&client_secret=synthetic-secret");
    const payload=JSON.parse(String(fetchMock.mock.calls[1][1].body));
    expect(payload).toMatchObject({seriesName:"AVY",sendEmail:false,idempotencyKey:"avyron-order-test",products:[{vatName:"Neplatitor TVA",vatPercentage:0,save:0}]});
    expect(fetchMock.mock.calls[1][1].redirect).toBe("manual");
  });
  it("blochează o linie cu TVA nenul când firma este configurată neplătitoare", async () => {
    const fetchMock=vi.fn();vi.stubGlobal("fetch",fetchMock);
    const env={OBLIO_CLIENT_ID:"synthetic",OBLIO_CLIENT_SECRET:"synthetic-secret",OBLIO_CIF:"123456",OBLIO_SERIES:"AVY",OBLIO_VAT_NAME:"Neplatitor TVA",OBLIO_VAT_PERCENTAGE:"0",OBLIO_AUTO_ISSUE_ENABLED:"true"};
    expect(await issueOblioInvoice(env as never,{...input,lines:[{...input.lines[0],vatBasisPoints:2100}]})).toEqual({issued:false,reason:"invalid_vat"});
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("leagă încasarea confirmată de factură și folosește ziua fiscală din România", async () => {
    const fetchMock=vi.fn().mockResolvedValueOnce(Response.json({access_token:"synthetic-token"})).mockResolvedValueOnce(Response.json({data:{seriesName:"AVY",number:"0001"}}));
    vi.stubGlobal("fetch",fetchMock);
    const env={OBLIO_CLIENT_ID:"synthetic",OBLIO_CLIENT_SECRET:"synthetic-secret",OBLIO_CIF:"123456",OBLIO_SERIES:"AVY",OBLIO_VAT_NAME:"Neplatitor TVA",OBLIO_VAT_PERCENTAGE:"0",OBLIO_AUTO_ISSUE_ENABLED:"true"};
    const midnightBoundary=Date.UTC(2026,10,10,23,30);
    await issueOblioInvoice(env as never,{...input,issuedAt:midnightBoundary,payment:{reference:"pi_synthetic",amountMinor:27000,capturedAt:midnightBoundary}});
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body))).toMatchObject({issueDate:"2026-11-11",collectDate:"2026-11-11",collect:{type:"Card",documentNumber:"pi_synthetic",value:270}});
  });
  it("respinge o încasare care diferă de total înaintea oricărui apel extern", async () => {
    const fetchMock=vi.fn();vi.stubGlobal("fetch",fetchMock);
    const env={OBLIO_CLIENT_ID:"synthetic",OBLIO_CLIENT_SECRET:"synthetic-secret",OBLIO_CIF:"123456",OBLIO_SERIES:"AVY",OBLIO_VAT_NAME:"Neplatitor TVA",OBLIO_VAT_PERCENTAGE:"0",OBLIO_AUTO_ISSUE_ENABLED:"true"};
    expect(await issueOblioInvoice(env as never,{...input,payment:{reference:"pi_synthetic",amountMinor:1,capturedAt:input.issuedAt}})).toEqual({issued:false,reason:"invalid_payment"});
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("nu înregistrează în AVYRON o factură returnată într-o altă serie", async () => {
    const fetchMock=vi.fn().mockResolvedValueOnce(Response.json({access_token:"synthetic-token"})).mockResolvedValueOnce(Response.json({data:{seriesName:"CM",number:"0001"}}));
    vi.stubGlobal("fetch",fetchMock);
    const env={OBLIO_CLIENT_ID:"synthetic",OBLIO_CLIENT_SECRET:"synthetic-secret",OBLIO_CIF:"123456",OBLIO_SERIES:"AVY",OBLIO_VAT_NAME:"Neplatitor TVA",OBLIO_VAT_PERCENTAGE:"0",OBLIO_AUTO_ISSUE_ENABLED:"true"};
    expect(await issueOblioInvoice(env as never,input)).toMatchObject({issued:false,reason:"invoice_failed"});
  });
});
