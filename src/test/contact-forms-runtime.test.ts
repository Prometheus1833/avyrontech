// @vitest-environment node
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import type { DatabaseSync as SqliteDatabase, SQLInputValue } from "node:sqlite";
import { Hono } from "hono";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { contactRouter } from "../../cloudflare/workers/api/src/contact";
import type { AppBindings, Env } from "../../cloudflare/workers/api/src/types";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite") as typeof import("node:sqlite");

class Statement {
  values: SQLInputValue[] = [];
  constructor(readonly db: SqliteDatabase, readonly sql: string) {}
  bind(...values: SQLInputValue[]) { this.values = values; return this; }
  async first<T>() { return (this.db.prepare(this.sql).get(...this.values) ?? null) as T | null; }
  async all<T>() { return { results: this.db.prepare(this.sql).all(...this.values) as T[] }; }
  async run() { return { meta: this.db.prepare(this.sql).run(...this.values) }; }
}

describe("public free-example forms", () => {
  let db: SqliteDatabase;
  let app: Hono<AppBindings>;
  let env: Env;
  const executionCtx = {
    waitUntil: (_promise: Promise<unknown>) => undefined,
    passThroughOnException: () => undefined,
  } as ExecutionContext;

  beforeAll(() => {
    db = new DatabaseSync(":memory:");
    for (const file of readdirSync("cloudflare/d1/migrations").filter((name) => name.endsWith(".sql")).sort()) {
      db.exec(readFileSync(`cloudflare/d1/migrations/${file}`, "utf8"));
    }
    env = {
      DB: { prepare: (sql: string) => new Statement(db, sql) },
      FILES: { put: async () => undefined, delete: async () => undefined },
      PUBLIC_API_RATE_LIMITER: { limit: async () => ({ success: true }) },
    } as unknown as Env;
    app = new Hono<AppBindings>();
    app.route("/", contactRouter);
  });

  beforeEach(() => { db.exec("SAVEPOINT contact_test"); });
  afterEach(() => { db.exec("ROLLBACK TO contact_test; RELEASE contact_test"); });
  afterAll(() => db.close());

  it("persists the landing form before reporting an unavailable email notification", async () => {
    const form = new FormData();
    form.set("name", "Ana Popescu");
    form.set("business", "Atelier floral");
    form.set("phone", "0712345678");
    form.set("email", "ana@example.ro");
    form.set("description", "Doresc un exemplu gratuit.");

    const response = await app.request("https://avyron.test/api/contact/demo", { method: "POST", body: form }, env, executionCtx);
    const body = await response.json() as { saved: boolean; delivered: boolean; leadId: string };

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ saved: true, delivered: false });
    expect(db.prepare("SELECT source,email,delivery_status FROM leads WHERE id=?").get(body.leadId))
      .toMatchObject({ source: "website:cta-demo", email: "ana@example.ro", delivery_status: "failed" });
  });

  it("stores a service enquiry with its product and permits an email-only reply", async () => {
    const form = new FormData();
    form.set("name", "Ana Test");
    form.set("business", "Atelier floral");
    form.set("email", "services@example.test");
    form.set("product", "enquiry-online-store");
    form.set("description", "Doresc să migrez magazinul.");
    const response = await app.request("/api/contact/demo", { method: "POST", body: form }, env, executionCtx);
    const body = await response.json() as { leadId: string };
    expect(body).toMatchObject({ saved: true, delivered: false });
    expect(db.prepare("SELECT source,product,phone FROM leads WHERE id=?").get(body.leadId))
      .toEqual({ source: "website:enquiry-online-store", product: "enquiry-online-store", phone: "" });
  });

  it("rejects unknown service keys and incomplete optional phone numbers", async () => {
    const common = { name: "Ana Test", business: "Atelier floral" };
    for (const [email, product, phone, field] of [
      ["unknown@example.test", "enquiry-constructor", "0712345678", "product"],
      ["short@example.test", "enquiry-apps", "123", "phone"],
    ]) {
      const form = new FormData();
      for (const [key, value] of Object.entries({ ...common, email, product, phone })) form.set(key, value);
      const response = await app.request("/api/contact/demo", { method: "POST", body: form }, env, executionCtx);
      expect(response.status).toBe(400);
      expect(await response.json()).toMatchObject({ fields: [field] });
    }
    expect(db.prepare("SELECT COUNT(*) AS n FROM leads").get()).toEqual({ n: 0 });
  });

  it("records an email-only partnership proposal when the mail provider is unavailable", async () => {
    const form = new FormData();
    for (const [field, value] of Object.entries({
      name: "Ana Test", business: "Marketing", email: "partner@example.test",
      product: "avy-partner", description: "Propun un proiect comun pentru clienți.",
    })) form.set(field, value);
    const response = await app.request("https://avyron.test/api/contact/demo", { method: "POST", body: form }, env, executionCtx);
    const result = await response.json() as { leadId: string };
    expect(result).toMatchObject({ saved: true, delivered: false });
    expect(db.prepare("SELECT source,product,message FROM leads WHERE id=?").get(result.leadId))
      .toEqual({ source: "website:avy-partner", product: "avy-partner", message: form.get("description") });
  });

  it("exposes the public pause and refuses a new partner request before storing it",async()=>{
    db.exec("INSERT INTO users(id,email,password_hash,created_at,updated_at) VALUES('editor','editor@example.test','!',1,1)");
    const json=JSON.stringify({accepting:false,hours:48});
    db.prepare("INSERT INTO service_page_configs(page_key,revision,draft_json,updated_by,updated_at) VALUES('avy-partner-intake',1,?,'editor',1)").run(json);
    db.prepare("INSERT INTO service_page_versions(page_key,revision,content_json,actor_user_id,created_at) VALUES('avy-partner-intake',1,?,'editor',1)").run(json);
    db.exec("UPDATE service_page_configs SET published_revision=1 WHERE page_key='avy-partner-intake'");
    const settings=await app.request("/api/public/partner-intake",{},env);
    expect(await settings.json()).toEqual({accepting:false});
    const body=new FormData();
    for(const [key,value] of Object.entries({name:"Test Partner",email:"test@example.org",business:"Marketing",product:"avy-partner",description:"Propun colaborare."}))body.set(key,value);
    expect((await app.request("/api/contact/demo",{method:"POST",body},env,executionCtx)).status).toBe(409);
    expect(db.prepare("SELECT count(*) AS n FROM leads WHERE product='avy-partner'").get()).toEqual({n:0});
  });

  it("sends the proposal to the agency with the applicant as reply-to", async () => {
    const sent: { to: string; replyTo: string; subject: string; text: string }[] = [];
    const mailEnv = { ...env, SMTP_FROM: "sender@example.test", LEAD_TO: "team@example.test",
      TRANSACTIONAL_EMAIL: { send: async (message: typeof sent[number]) => {
        sent.push(message);
        return { messageId: "synthetic-mail" };
      } },
    } as unknown as Env;
    const form = new FormData();
    for (const [field, value] of Object.entries({
      name: "Ana Test", business: "Marketing", email: "partner@example.test",
      product: "avy-partner", description: "Propun un proiect comun pentru clienți.",
    })) form.set(field, value);
    const response = await app.request("https://avyron.test/api/contact/demo", { method: "POST", body: form }, mailEnv, executionCtx);
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ saved: true, delivered: true });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: mailEnv.LEAD_TO, replyTo: form.get("email"),
      subject: "Propunere de parteneriat AVY Partner — Ana Test (Marketing)", text: expect.stringContaining(String(form.get("description"))),
    });
  });

  it("stores the studio quote and selected configuration in the existing lead pipeline", async () => {
    const form = new FormData();
    const config = JSON.stringify({ service: "ambalaje-personalizate", options: { product: "Miere de tei" }, quantity: 250 });
    for (const [field, value] of Object.entries({
      name: "Ana Test", business: "Atelier Test", phone: "0712345678", email: "studio@example.test",
      product: "studio-quote-ambalaje-personalizate", config, description: "Etichetă pentru miere. Cantitate 250.",
    })) form.set(field, value);
    const response = await app.request("https://avyron.test/api/contact/demo", { method: "POST", body: form }, env, executionCtx);
    const result = await response.json() as { leadId: string; saved: boolean; delivered: boolean };
    expect(result).toMatchObject({ saved: true, delivered: false });
    expect(db.prepare("SELECT source,product,config_json FROM leads WHERE id=?").get(result.leadId)).toEqual({
      source: "website:studio-quote-ambalaje-personalizate", product: "studio-quote-ambalaje-personalizate", config_json: config,
    });
  });

  it("records the logo brief once when an email-only design request is retried", async () => {
    const form = new FormData();
    for (const [field, value] of Object.entries({
      name: "Ana Test", business: "Atelier floral", email: "studio@example.test",
      product: "studio-quote-logo-design", request_id: crypto.randomUUID(),
      description: "Logo pentru etichetele buchetelor și magazinul online.",
    })) form.set(field, value);
    const send = () => app.request("/api/contact/demo", { method: "POST", body: form }, env, executionCtx);
    const first = await (await send()).json() as { leadId: string };
    expect(first).toMatchObject({ saved: true, delivered: false });
    expect(await (await send()).json()).toMatchObject({ leadId: first.leadId, saved: true });
    expect(db.prepare("SELECT source, business, message FROM leads WHERE product=?").all("studio-quote-logo-design"))
      .toEqual([{ source: "website:studio-quote-logo-design", business: "Atelier floral", message: form.get("description") }]);
  });

  it("stores one print enquiry and sends one notification across a retry", async () => {
    let deliveries = 0;
    const mailEnv = {...env, SMTP_FROM:"sender@example.test", LEAD_TO:"team@example.test",
      TRANSACTIONAL_EMAIL:{send:async()=>{ deliveries++; return {messageId:"unit-test"}; }}
    } as unknown as Env;
    const body = new FormData();
    const config = {quantity:100, destination:"Iași", details:"Carton mat", format:"55 × 85 mm", preferences:{stock:"matte",sides:"duplex"}};
    for (const [key,value] of Object.entries({request_id:crypto.randomUUID(), product:"studio-print-carte-de-vizita",
      name:"Client Tipar",email:"client@example.test",config:JSON.stringify(config),description:"alt text",estimate:"99"})) body.set(key,value);
    const send = () => app.request("/api/contact/demo",{method:"POST",body},mailEnv,executionCtx);
    const first = await send();
    expect(first.status).toBe(201);
    const {leadId} = await first.json() as {leadId:string};
    const retry = await send();
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({leadId,saved:true,delivered:true});
    expect(deliveries).toBe(1);
    expect(db.prepare("SELECT config_json,estimate_ron,message FROM leads").all()).toEqual([{
      config_json:JSON.stringify(config),estimate_ron:null,message:expect.stringContaining("55 × 85 mm"),
    }]);
  });

  it.each([{quantity:99},{format:"20 × 60 mm"},{cardOwner:"private"},{preferences:{shape:"oval"}},{preferences:{sides:"unknown"}}])("rejects unapproved print configurations %j",async change=>{
    const body = new FormData();
    for(const [key,value] of Object.entries({request_id:crypto.randomUUID(),product:"studio-print-carte-de-vizita",name:"Client Test",email:"client@example.test",
      config:JSON.stringify({quantity:100,destination:"Iași",details:"",format:"90 × 50 mm",...change})})) body.set(key,value);
    const response = await app.request("/api/contact/demo",{method:"POST",body},env,executionCtx);
    expect(response.status).toBe(400);
    expect(db.prepare("SELECT COUNT(*) AS n FROM leads").get()).toEqual({n:0});
  });

  it("persists compact example requests in the staff inbox even when email is unavailable", async () => {
    const response = await app.request("https://avyron.test/api/contact/example", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email: "client@example.ro",
        phone: "0722333444",
        source_slug: "site-prezentare",
        source_category: "website",
        source_name: "Site de prezentare",
      }),
    }, env, executionCtx);
    const body = await response.json() as { saved: boolean; delivered: boolean; requestId: string };

    expect(response.status).toBe(202);
    expect(body).toMatchObject({ saved: true, delivered: false });
    expect(db.prepare("SELECT email,source_slug,delivery_status FROM example_requests WHERE id=?").get(body.requestId))
      .toMatchObject({ email: "client@example.ro", source_slug: "site-prezentare", delivery_status: "failed" });
  });
});
