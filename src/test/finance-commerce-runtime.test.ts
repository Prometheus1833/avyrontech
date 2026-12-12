import { serviceDocuments } from "../features/avyStudio/serviceDocuments";
// @vitest-environment node
import type { DatabaseSync as SqliteDatabase, SQLInputValue } from 'node:sqlite';
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { Hono } from 'hono';
import { afterEach, beforeEach, describe, expect, it,vi } from 'vitest';
import { createHmac, generateKeyPairSync, createHash, sign } from 'node:crypto';
import {unzipSync,strFromU8} from "fflate";
import {sendGuestWhatsApp} from "../../cloudflare/workers/api/src/guestWhatsApp";
import {travelChaptersRouter} from "../../cloudflare/workers/api/src/travelChapters";
import {guestDigitalRouter,sendGuestMail} from '../../cloudflare/workers/api/src/guestDigital';
import { avyCreditsRouter } from '../../cloudflare/workers/api/src/avyCredits';
import { financeRouter } from '../../cloudflare/workers/api/src/finance';
import { catalogCodesRouter } from '../../cloudflare/workers/api/src/catalogCodes';
import { productSalesRouter } from '../../cloudflare/workers/api/src/productSales';
import { produseShopRouter } from '../../cloudflare/workers/api/src/produseShop';
import { produseCheckoutRouter } from '../../cloudflare/workers/api/src/produseCheckoutV2';
import { nextCommercialIdentity } from '@/shared/commercialIdentity';
import { billingConfiguration, billingRouter, recordPaidOrder } from '../../cloudflare/workers/api/src/billing';
import { checkoutReceiptRouter, sendCheckoutReceipts } from "../../cloudflare/workers/api/src/checkoutReceipt";
import { checkoutCreditsRouter } from "../../cloudflare/workers/api/src/checkoutCredits";
import { checkoutOffersRouter } from "../../cloudflare/workers/api/src/checkoutOffers";
import { promotionsRouter } from '../../cloudflare/workers/api/src/promotions';
import type { Env } from '../../cloudflare/workers/api/src/types';
import {bouncerFixture,fixtureScannerSettings,malwareBucket} from './helpers/bouncerFixture';
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');
class Statement {
    values: SQLInputValue[] = [];
    constructor(readonly db: SqliteDatabase, readonly sql: string) { }
    bind(...v: SQLInputValue[]) { this.values = v; return this; }
    async first() { return this.db.prepare(this.sql).get(...this.values) || null; }
    async all() { return { results: this.db.prepare(this.sql).all(...this.values) }; }
    async run() { return { meta: this.db.prepare(this.sql).run(...this.values) }; }
}
describe('Financial configuration and product sales — actual handlers and all migrations', () => {
    let db: SqliteDatabase, app: Hono, actor: string, mfa: boolean, stamp: number;
    let creditSettlementEnv:Env;
    let mfaPolicy: string | undefined;
    let bucket:ReturnType<typeof malwareBucket>,scannerConfig:Record<string,string>;
    beforeEach(() => {
        db = new DatabaseSync(':memory:');
        for (const file of readdirSync('cloudflare/d1/migrations').filter(f => f.endsWith('.sql')).sort())
            db.exec(readFileSync(`cloudflare/d1/migrations/${file}`, 'utf8'));
        stamp = Date.now();
        for (const [id, email] of [['owner', 'prometheus@avyron.ro'], ['super', 'superadmin@example.test'], ['staff', 'staff@example.test'], ['client', 'client@example.test']]) {
            db.prepare('INSERT INTO users(id,email,password_hash,email_verified,created_at,updated_at) VALUES(?,?,?,1,?,?)').run(id, email, 'fixture', stamp, stamp);
            db.prepare('INSERT INTO user_roles VALUES(?,?)').run(id, ['owner', 'super'].includes(id) ? 'admin' : id === 'staff' ? 'staff' : 'user');
        }
        db.prepare("INSERT INTO platform_principals(email,role,status,created_at,updated_at) VALUES('superadmin@example.test','superadmin','active',?,?)").run(stamp,stamp);
        bucket=malwareBucket();scannerConfig={};
        actor = 'owner';
        mfa = true;
        mfaPolicy = undefined;
        const binding = { prepare: (sql: string) => new Statement(db, sql), batch: async (statements: Statement[]) => { db.exec('BEGIN'); try {
                const result = [];
                for (const s of statements)
                    result.push(/^SELECT/i.test(s.sql.trim()) ? await s.all() : await s.run());
                db.exec('COMMIT');
                return result;
            }
            catch (e) {
                db.exec('ROLLBACK');
                throw e;
            } } };
        creditSettlementEnv={DB:binding} as unknown as Env;
        app = new Hono();
        app.use('*', async (c, next) => { Object.assign(c.env, { DB: binding, FILES: bucket, ...scannerConfig, STRIPE_SECRET_KEY: 'sk_live_fixture', STRIPE_WEBHOOK_SECRET: 'fixture', STRIPE_ACCOUNT_ID: 'acct_fixture', APP_ENV: 'production', MFA_AUTH_ENABLED: mfaPolicy }); c.set('userId', actor); c.set('sessionId', 'registry-fixture'); c.set('roles', actor === 'client' ? ['user'] : actor === 'staff' ? ['staff'] : ['admin']); c.set('mfaVerified', mfa); await next(); });
        app.onError(e => { throw e; });
        app.route('/', travelChaptersRouter);
        app.route('/', guestDigitalRouter);
        app.route('/', avyCreditsRouter);
        app.route('/', financeRouter);
        app.route('/', catalogCodesRouter);
        app.route('/', productSalesRouter);
        app.route('/', produseCheckoutRouter);
        app.route('/', produseShopRouter);
        app.route('/', promotionsRouter);
        app.route('/', billingRouter);
        app.route('/', checkoutCreditsRouter);
        app.route('/', checkoutOffersRouter);
        app.route('/', checkoutReceiptRouter);
    });
    afterEach(() => {db.close();vi.unstubAllGlobals()});
    const request = (path: string, body: unknown, method = 'POST') => app.request(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }, {});
    it("settles only a signed AVYRON NETOPIA payment and creates one receipt and invoice record",async()=>{
      actor="client";
      const id=crypto.randomUUID();
      const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:2048});
      const env={NETOPIA_MODE:"live",NETOPIA_ENABLED:"true",NETOPIA_POS_SIGNATURE:"test-avyron",
        NETOPIA_API_KEY:"fixture",NETOPIA_IPN_PUBLIC_KEY:publicKey.export({format:"pem",type:"spki"}).toString()};
      const line={name:"Serviciu",quantity:1,lineTotalCents:7535,invoiceProvider:"oblio",type:"service"};
      db.prepare("INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,total_cents,status,created_at,updated_at) VALUES(?,'client',?,7535,7535,'quoted',?,?)").run(id,JSON.stringify([line]),stamp,stamp);
      let attempt="";
      const remote=vi.fn(async (url:string, init?:RequestInit)=>{
        if(url.endsWith("/v1/account")) return Response.json({id:"acct_fixture",charges_enabled:true});
        expect(url).toBe("https://secure.netopia-payments.com/payment/card/start");
        const body=JSON.parse(String(init?.body));
        expect(body.order.amount).toBe(75.35);
        expect(body.order.posSignature).toBe(env.NETOPIA_POS_SIGNATURE);
        attempt=body.order.orderID;
        return Response.json({payment:{ntpID:"ntp-fixture",paymentURL:"https://secure.netopia-payments.com/ui/card?p=fixture"}});
      });
      vi.stubGlobal("fetch",remote);
      const checkout=(provider:string)=>app.request("/api/billing/checkout",{method:"POST",
        headers:{"Content-Type":"application/json"},body:JSON.stringify({orderId:id,provider,netopiaBilling:{
          firstName:"Ana",lastName:"Test",city:"Iași",state:"Iași",details:"Strada Test 1",phone:"0712345678",postalCode:"700000"}})},env);
      expect((await checkout("netopia")).status).toBe(201);
      expect((await checkout("netopia")).status).toBe(200);
      expect((await checkout("stripe")).status).toBe(409);
      const event={order:{orderID:attempt,posSignature:env.NETOPIA_POS_SIGNATURE},
        payment:{amount:75.35,currency:"RON",status:3,ntpID:"ntp-fixture"}};
      const notify=(signed:typeof event,payload=signed,aud=env.NETOPIA_POS_SIGNATURE)=>{
        const header=Buffer.from(JSON.stringify({alg:"RS512"})).toString("base64url");
        const claims=Buffer.from(JSON.stringify({iss:"NETOPIA Payments",aud:[aud],exp:Date.now()/1000+60,
          sub:createHash("sha512").update(JSON.stringify(signed)).digest("base64")})).toString("base64url");
        const unsigned=header+"."+claims;
        const token=unsigned+"."+sign("RSA-SHA512",Buffer.from(unsigned),privateKey).toString("base64url");
        return app.request("/api/billing/webhooks/netopia",{method:"POST",headers:{"Verification-token":token},body:JSON.stringify(payload)},env);
      };
      const wrong={...event,payment:{...event.payment,amount:1}};
      expect((await notify(event,wrong)).status).toBe(401);
      expect((await notify(event,event,"different-pos")).status).toBe(401);
      expect((await notify(wrong)).status).toBe(409);
      expect(db.prepare("SELECT status FROM commerce_orders WHERE id=?").get(id)?.status).toBe("accepted");
      for(let i=0;i<2;i++) expect((await notify(event)).status).toBe(200);
      expect(db.prepare("SELECT count(*) n FROM financial_revenues WHERE netopia_reference='ntp-fixture' AND payment_processor='netopia'").get()?.n).toBe(1);
      expect(db.prepare("SELECT count(*) n FROM checkout_receipts WHERE order_id=?").get(id)?.n).toBe(1);
      expect(db.prepare("SELECT count(*) n FROM billing_invoices WHERE order_id=?").get(id)?.n).toBe(1);
    });
    it("protects the checkout settings and applies approved changes to the public page",async()=>{
      const root="/api/billing/admin/checkout";
      actor="client";expect((await app.request(root,{},{})).status).toBe(403);
      actor="owner";mfa=false;expect((await app.request(root,{},{})).status).toBe(403);
      mfa=true;const original=await (await app.request(root,{},{})).json() as {settings:Record<string,unknown>;revision:number};
      const value={revision:original.revision,settings:{...original.settings,title:"Coș proiect",stripe:false,recommendations:false}};
      expect((await request(root+"/settings",value,"PUT")).status).toBe(200);
      expect((await request(root+"/settings",value,"PUT")).status).toBe(409);
      expect(await (await app.request("/api/public/checkout-page",{},{})).json()).toEqual({title:"Coș proiect",intro:original.settings.intro,recommendations:false,netopia:false});
      expect((await request("/api/public/digital/checkout",{})).status).toBe(409);
    });
    it.each(["commerce","studio"])("saves, issues and requests delivery exactly once from the universal invoice editor for %s",async source=>{
      const root="/api/billing/admin/checkout/invoices/";
      const provider={OBLIO_AUTO_ISSUE_ENABLED:"true",OBLIO_SEND_EMAIL_ENABLED:"true",OBLIO_CLIENT_ID:"fixture",OBLIO_CLIENT_SECRET:"fixture",OBLIO_CIF:"fixture",OBLIO_SERIES:"AVY",OBLIO_VAT_NAME:"Neplatitor TVA",OBLIO_VAT_PERCENTAGE:"0"};
      const buyer={name:"Ana Editor",address:"Test 1",email:"billing@example.test",taxId:""};
      const item={sku:"fixture",name:"Configurare",quantity:7,lineTotalCents:7500,invoiceProvider:"manual"};
      let id="editor";
      if(source==="commerce"){
        db.prepare("INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,total_cents,status,created_at,updated_at) VALUES(?,'client',?,7500,7500,'paid',?,?)").run(id,JSON.stringify([item]),stamp,stamp);
        db.prepare("INSERT INTO billing_order_fulfillments(order_id,provider,provider_reference,created_at) VALUES(?,'stripe','pi_fixture',?)").run(id,stamp);
      }else{
        db.prepare("INSERT INTO guest_digital_orders(id,request_hash,item_key,product_name,sku,amount,lang,fields_json,license_terms,paid_at,email,created_at,invoice_provider,accounting_code,vat_basis_points) VALUES('editor','hash','logo','Logo','logo',7500,'ro','{}','terms',?,'buyer@example.test',?,'manual','LOGO',0)").run(stamp,stamp);
        db.prepare("INSERT INTO financial_revenues(id,revenue_type,service_name,status,currency,gross_amount_minor,amount_ron_minor,payment_date,payment_processor,payment_method,stripe_reference,source,created_at,updated_at) VALUES('guest-editor','digital_products','Logo','paid','RON',7500,7500,?,'stripe','card','pi_fixture','system_generated',?,?)").run(stamp,stamp,stamp);
        id="studio:editor";
      }
      const path=root+encodeURIComponent(id);
      const send=(suffix:string,body:unknown,method:string)=>app.request(path+suffix,{method,headers:{"content-type":"application/json"},body:JSON.stringify(body)},provider);
      const payloads:Record<string,unknown>[]=[];
      vi.stubGlobal("fetch",vi.fn(async (url:string,init:RequestInit)=>{
        if(url.endsWith("/authorize/token"))return Response.json({access_token:"test"});
        if(!url.endsWith("/docs/invoice"))throw Error("unexpected provider");
        payloads.push(JSON.parse(String(init.body)));return Response.json({data:{seriesName:"AVY",number:"002",link:"https://www.oblio.eu/test"}});
      }));
      const preview=await (await app.request(path,{},provider)).json() as {revision:number;settingsRevision:number};
      const draft={buyer,mentions:"Conform contractului",email:true,language:"EN"};
      const edits={draft,revision:0,settingsRevision:preview.settingsRevision};
      expect((await send("",edits,"PUT")).status).toBe(200);
      expect((await send("",edits,"PUT")).status).toBe(409);
      const approval={revision:1,settingsRevision:preview.settingsRevision,confirmed:true};
      const attempts=await Promise.all([send("/issue",approval,"POST"),send("/issue",approval,"POST")]);
      expect(attempts.map(r=>r.status)).toContain(200);
      await send("/issue",approval,"POST");
      expect(payloads).toHaveLength(1);
      if(source==="commerce")expect(payloads[0].products).toMatchObject([{quantity:4,price:10.71},{quantity:3,price:10.72}]);
      expect(payloads[0]).toMatchObject({language:"EN",mentions:draft.mentions,sendEmail:true,client:{name:buyer.name,email:buyer.email},collect:{value:75}});
      expect(await (await app.request(path,{},provider)).json()).toMatchObject({status:"issued",number:"002",locked:true,emailRequested:true,documentUrl:"https://www.oblio.eu/test"});
      expect((await send("",{...edits,revision:1},"PUT")).status).toBe(409);
    });
    it("locks an uncertain fiscal submission for reconciliation and never reissues on retry",async()=>{
      const provider={OBLIO_AUTO_ISSUE_ENABLED:"true",OBLIO_SEND_EMAIL_ENABLED:"true",OBLIO_CLIENT_ID:"fixture",OBLIO_CLIENT_SECRET:"fixture",OBLIO_CIF:"fixture",OBLIO_SERIES:"AVY",OBLIO_VAT_NAME:"Neplatitor TVA",OBLIO_VAT_PERCENTAGE:"0"};
      db.prepare("INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,total_cents,status,created_at,updated_at) VALUES('uncertain','client',?,200,200,'paid',?,?)").run(JSON.stringify([{name:"Test",lineTotalCents:200}]),stamp,stamp);
      db.prepare("INSERT INTO billing_order_fulfillments(order_id,provider,provider_reference,created_at) VALUES('uncertain','stripe','pi_Y',?)").run(stamp);
      const path="/api/billing/admin/checkout/invoices/uncertain";
      const {settingsRevision}=await (await app.request(path,{},provider)).json();
      const draft={buyer:{name:"Test Fiscal",email:"test@example.org",address:"Test 1",taxId:""},email:true,mentions:"",language:"RO"};
      expect((await request(path,{draft,revision:0,settingsRevision},"PUT")).status).toBe(200);
      let issues=0;vi.stubGlobal("fetch",vi.fn(async(url:string)=>{if(url.endsWith("/authorize/token"))return Response.json({access_token:"test"});issues++;throw Error("response unavailable")}));
      const submit=()=>app.request(path+"/issue",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({revision:1,settingsRevision,confirmed:true})},provider);
      expect((await submit()).status).toBe(409);expect((await submit()).status).toBe(409);expect(issues).toBe(1);
      expect(await (await app.request(path,{},provider)).json()).toMatchObject({status:"review",locked:true});
    });
    it("delivers registry files only for a valid CLI token and active session", async () => {
      actor = "client";
      const keys = new Map<string,string>();
      const kv = {put:(key:string,value:string)=>keys.set(key,value),get:(key:string)=>keys.get(key)};
      const env = {KV:kv};
      db.prepare("INSERT INTO sessions(id,user_id,created_at,last_seen_at,expires_at) VALUES('registry-fixture','client',?,?,?)").run(stamp,stamp,stamp+3600000);
      const issued = await app.request("/api/produse/account/registry-token",{method:"POST"},env);
      expect(issued.status).toBe(200);
      const {token} = await issued.json() as {token:string};
      const url="/api/produse/registry/buton-unda-refractie.json";
      const read=(credential:string)=>app.request(url,{headers:{Authorization:"Bearer "+credential}},env);
      expect((await read("")).status).toBe(401);
      expect((await read("a".repeat(64))).status).toBe(401);
      const file=await read(token);
      expect(file.status).toBe(200);
      expect(file.headers.get("Cache-Control")).toContain("no-store");
      expect(await file.json()).toMatchObject({name:"buton-unda-refractie",files:[{content:expect.any(String)}]});
      expect((await read(token)).status).toBe(200);
      expect(db.prepare("SELECT COUNT(*) AS n FROM product_copy_events WHERE user_id='client'").get()?.n).toBe(1);
      db.prepare("UPDATE sessions SET revoked_at=? WHERE id='registry-fixture'").run(stamp);
      expect((await read(token)).status).toBe(401);
    });
    const account = () => ({ name: 'Cont RON', institution: 'Bancă', internalAlias: 'Operațional', currency: 'RON', accountType: 'bank', ibanLast4: 'AB12', purpose: 'Operațiuni', status: 'active', expectedUpdatedAt: stamp, confirmed: true });
    const seedAccount = () => db.prepare("INSERT INTO financial_accounts(id,name,institution,currency,account_type,internal_alias,status,source,created_at,updated_at) VALUES('fixture','Nume','Bancă','RON','bank','Alias','needs_configuration','manual',?,?)").run(stamp, stamp);
    const sync = () => request('/api/finance/commercial-codes/sync', {});
    async function seedSale() { await sync(); const slug = 'logo-studio-3d'; db.prepare("UPDATE commercial_catalog_codes SET active=1,base_price_minor=7500,currency='RON',tax_status='verified',price_model='fixed',billing_cycle='one_time',invoice_provider='manual',updated_at=? WHERE entity_type='product' AND entity_key=?").run(stamp, slug); db.prepare("INSERT INTO product_sales_profiles VALUES(?,'Licență','Condiții licență confirmate pentru produsul de test.',1,'assisted','Livrare în fluxul dedicat Logo Studio 3D.','owner',?)").run(slug, stamp); return slug; }
    const activate = (slug: string) => request(`/api/produse/admin/sales/${slug}/activate`, { confirmed: true, expectedProductAt: db.prepare('SELECT updated_at FROM product_items WHERE slug=?').get(slug)!.updated_at, expectedCodeAt: db.prepare("SELECT updated_at FROM commercial_catalog_codes WHERE entity_type='product' AND entity_key=?").get(slug)!.updated_at, expectedProfileAt: stamp });
    it('reserves the registered travel agent budget only after activation and keeps journal text out of financial events',async()=>{
      actor="client";
      const run=vi.fn(async()=>({response:JSON.stringify({chapters:[{start:1,title:"Orașe"}]})}));
      const body={lang:"ro",consent:true,includeNotes:true,stops:[{place:"Iași",date:"2027-01-01",note:"private-journal-fixture"},{place:"Brașov",date:"2027-01-02"}]};
      const ask=()=>app.request("/api/studio/travel/chapters",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)},{AI:{run}});
      expect(db.prepare("SELECT status FROM financial_agent_provider_policies WHERE agent_slug='travel-chapters'").get()?.status).toBe("needs_configuration");
      expect((await ask()).status).toBe(503);expect(run).not.toHaveBeenCalled();
      db.exec("UPDATE financial_agent_provider_policies SET status='active',max_request_cost_minor=0,daily_budget_minor=0,monthly_budget_minor=0 WHERE agent_slug='travel-chapters'; UPDATE financial_provider_quotas SET quota_total=5000,quota_used=0,status='active',hard_stop_before_paid=1 WHERE vendor_id='fin_vendor_cloudflare_ai'");
      expect((await ask()).status).toBe(200);expect(run).toHaveBeenCalledTimes(1);
      const events=db.prepare("SELECT * FROM financial_usage_events WHERE agent_slug='travel-chapters'").all();
      expect(events.some(row=>row.decision==="allowed")).toBe(true);
      expect(JSON.stringify(events)).not.toContain("private-journal-fixture");
    });
    it("keeps all assisted Studio offers gated until an individual service passes commercial review", async () => {
      scannerConfig={RESEND_API_KEY:"test",GUEST_DIGITAL_SALES_ENABLED:"true",GUEST_DELIVERY_SECRET:"synthetic-guest-secret-for-a-local-fixture"};
      const rows=db.prepare("SELECT entity_key,base_price_minor,payment_status,tax_status FROM commercial_catalog_codes WHERE category='studio-assisted'").all();
      expect(rows.map(r=>r.entity_key).sort()).toEqual(Object.keys(serviceDocuments).map(key=>"studio-assisted-"+key).sort());
      expect(rows.every(r=>r.payment_status==="needs_configuration" && r.tax_status==="unverified" && !r.base_price_minor)).toBe(true);
      const key="studio-assisted-pasaport-locuinta";
      const route="/api/public/digital/offers/service-"+key;
      expect((await (await app.request(route,{},{})).json()).offer).toBeNull();
      db.prepare("UPDATE commercial_catalog_codes SET payment_status='active',tax_status='verified',invoice_provider='manual',base_price_minor=4500 WHERE entity_key=?").run(key);
      expect((await (await app.request(route,{},{})).json()).offer).toMatchObject({assisted:true,amount:4500,formats:["zip"]});
      const developmentKey="studio-assisted-pasaport-auto";
      db.prepare("UPDATE commercial_catalog_codes SET payment_status='active',tax_status='verified',invoice_provider='manual',base_price_minor=4500 WHERE entity_key=?").run(developmentKey);
      expect((await (await app.request("/api/public/digital/offers/service-"+developmentKey,{},{})).json()).offer).toBeNull();
    });
    it('delivers guest files only after a signed matched payment, sends once within quota and revokes on refund',async()=>{
      scannerConfig={RESEND_API_KEY:'test',GUEST_DIGITAL_SALES_ENABLED:'true',GUEST_DELIVERY_SECRET:'synthetic-guest-secret-for-a-local-fixture'};
      const item='carte-de-vizita',id=crypto.randomUUID(),base='/api/public/digital',sent:Array<{from:string;text:string}>=[],pending:Promise<unknown>[]=[];
      let link='',sessions=0;
      vi.stubGlobal('fetch',vi.fn(async(url:string,init?:RequestInit)=>{
        if(url.endsWith('/v1/account'))return Response.json({id:'acct_fixture',charges_enabled:true});
        if(url.endsWith('/checkout/sessions')){sessions++;link=new URLSearchParams(String(init?.body)).get('success_url')!;return Response.json({id:'cs_test_guest',url:'https://checkout.stripe.com/c/pay/synthetic'})}
        if(url==='https://api.resend.com/emails'){sent.push(JSON.parse(String(init?.body)));return Response.json({id:'mail-'+sent.length})}
        throw Error('Unexpected provider');
      }));
      const offer=async()=>(await app.request(base+'/offers/'+item,{},{})).json();
      expect((await offer()).offer).toBeNull();
      db.prepare("UPDATE commercial_catalog_codes SET payment_status='active',tax_status='verified',invoice_provider='manual',base_price_minor=2100 WHERE id=?").run('export-'+item);
      expect((await offer()).offer).toMatchObject({amount:2100,formats:['vcf','svg','html','back.svg']});
      const buy={key:id,item,revision:(await offer()).offer.revision,amount:2100,lang:'ro',terms:true,fields:{name:'Client Test',company:'Atelier & Co',email:'fixture@example.test',phone:'+40700000000'}};
      expect((await request(base+'/checkout',{...buy,amount:1})).status).toBe(409);
      expect((await request(base+'/checkout',buy)).status).toBe(200);
      expect((await request(base+'/checkout',buy)).status).toBe(200);expect(sessions).toBe(1);
      const token=new URL(link).hash.slice(1);
      expect((await request(base+'/delivery',{token,format:'vcf'})).status).toBe(202);
      expect((await request(base+'/delivery',{token:id+'.'+'0'.repeat(64)})).status).toBe(403);
      const session={id:'cs_test_guest',metadata:{avy_guest:id},client_reference_id:id,mode:'payment',payment_status:'paid',currency:'ron',amount_total:2100,payment_intent:'pi_guest',customer_details:{email:'fixture@example.test',name:'Client Test'}};
      const event=async(type:string,object:unknown,valid=true)=>{
        const payload=JSON.stringify({id:'evt_fixture_'+type,livemode:true,type,data:{object}}),t=Math.floor(Date.now()/1000);
        const sig=createHmac('sha256','fixture').update(t+'.'+payload).digest('hex');
        const res=await app.fetch(new Request('https://api.avyron.ro/api/billing/webhooks/stripe',{method:'POST',headers:{'stripe-signature':'t='+t+',v1='+(valid?sig:'bad')},body:payload}),{}, {waitUntil:(p:Promise<unknown>)=>pending.push(p),passThroughOnException(){}} as unknown as ExecutionContext);
        await Promise.all(pending);return res;
      };
      expect((await event('checkout.session.completed',session,false)).status).toBe(400);
      expect(sent).toHaveLength(0);
      expect((await event('checkout.session.completed',session)).status).toBe(200);
      expect((await event('checkout.session.completed',session)).status).toBe(200);
      expect(sent).toHaveLength(2);expect(sent[1].text).not.toContain(link);expect(sent[1]).not.toHaveProperty("attachments");expect(sent[0]).toMatchObject({from:'AVYRON <contact@avyron.ro>'});expect(sent[0].text).toContain(link);
      const att=sent[0] as unknown as {attachments:{filename:string;content:string}[]};
      expect(strFromU8(unzipSync(Buffer.from(att.attachments[0].content,'base64'))['carte-de-vizita.vcf'])).toContain('Client Test');
      expect(await (await request(base+'/delivery',{token,format:'vcf'})).text()).toContain('BEGIN:VCARD');
      expect(await (await request(base+'/delivery',{token,format:'svg'})).text()).toContain('Atelier &amp; Co');
      expect(await (await request(base+'/delivery',{token,format:'back.svg'})).text()).toContain('Atelier &amp; Co');
      expect(db.prepare("SELECT count(*) n FROM financial_revenues WHERE stripe_reference='pi_guest'").get()!.n).toBe(1);
      db.exec("WITH RECURSIVE seq(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM seq WHERE x<99) INSERT INTO guest_digital_mail_attempts(stamp) SELECT unixepoch()*1000 FROM seq");
      expect((await event('charge.refunded',{metadata:{avy_guest:id},payment_intent:'pi_guest',currency:'ron',refunded:true,amount_refunded:2100})).status).toBe(200);
      expect((await request(base+'/delivery',{token})).status).toBe(410);
      expect(sent).toHaveLength(2);
      db.exec("DELETE FROM guest_digital_mail_attempts; UPDATE guest_digital_mail SET next_at=0 WHERE stage='refund'");
      await sendGuestMail({...creditSettlementEnv,...scannerConfig,STRIPE_SECRET_KEY:'test',STRIPE_WEBHOOK_SECRET:'test',STRIPE_ACCOUNT_ID:'acct_fixture'} as Env);
      expect(sent).toHaveLength(3);expect(sent[2].text).toContain('Rambursarea');
    });
    it('keeps assisted deliveries private until staff supply a clean final ZIP, and queues WhatsApp only on consent',async()=>{
      const id=crypto.randomUUID(),id2=crypto.randomUUID();
      for(const [key,phone] of [[id,'+40700000000'],[id2,null]]){
        db.prepare("INSERT INTO guest_digital_orders(id,request_hash,item_key,product_name,sku,amount,lang,fields_json,license_terms,paid_at,email,created_at,invoice_provider,accounting_code,vat_basis_points,assisted,whatsapp,whatsapp_opted_at) VALUES(?,'fixture','service-logo-3d','Test','sku',1000,'ro',?,'',?,'fixture@example.test',?,'manual','SKU',0,1,?,?)").run(key,JSON.stringify({brief:'Brief de test'}),stamp,stamp,phone,phone?stamp:null);
        db.prepare("INSERT INTO guest_digital_mail(order_id,stage,next_at) VALUES(?,'received',0)").run(key);
      }
      expect(db.prepare('SELECT count(*) n FROM guest_digital_chat').get()!.n).toBe(1);
      const env={...creditSettlementEnv,GUEST_WHATSAPP_ENABLED:'true',GUEST_WHATSAPP_TOKEN:'fixture',GUEST_WHATSAPP_PHONE_ID:'123',GUEST_WHATSAPP_GRAPH_VERSION:'v23.0'} as Env;
      const meta=vi.fn(async()=>Response.json({messages:[{id:'wamid.test'}]}));vi.stubGlobal('fetch',meta);
      await sendGuestWhatsApp(env,async()=>'https://example.test/receipt');await sendGuestWhatsApp(env,async()=>'https://example.test/receipt');expect(meta).toHaveBeenCalledTimes(1);
      actor='client';expect((await app.request('/api/finance/guest-deliveries',{},{})).status).toBe(403);
      actor='owner';const response=await app.request('/api/finance/guest-deliveries',{},{});expect((await response.json()).rows).toHaveLength(2);
      db.prepare("UPDATE guest_digital_orders SET item_key='service-studio-assisted-pasaport-auto' WHERE id=?").run(id);
      for(const studio of ['all','pasaport-auto']){
        const filtered=await app.request('/api/finance/guest-deliveries?studio='+studio,{},{});
        expect((await filtered.json()).rows.map((r:{id:string})=>r.id)).toEqual([id]);
      }
      expect((await (await app.request('/api/finance/guest-deliveries?studio=colectare-documente',{},{})).json()).rows).toHaveLength(0);
      scannerConfig={...fixtureScannerSettings};bouncerFixture();
      const upload=async()=>{
        const form=new FormData();form.set('file',new File([new Uint8Array([0x50,0x4b,3,4,0,1])],'finish.zip',{type:'application/zip'}));
        return app.fetch(new Request('https://api.avyron.ro/api/finance/guest-deliveries/'+id+'/file',{method:'POST',body:form}),{}, {waitUntil(){},passThroughOnException(){}} as unknown as ExecutionContext);
      };
      expect((await upload()).status).toBe(200);expect((await upload()).status).toBe(409);
      expect(db.prepare("SELECT count(*) n FROM guest_digital_chat WHERE order_id=? AND stage='ready'").get(id)!.n).toBe(1);
      expect(db.prepare("SELECT delivered_by FROM guest_digital_orders WHERE id=?").get(id)!.delivered_by).toBe('owner');
    });
    it('keeps credit rewards off until configured, isolates wallets, and settles only once per confirmed payment',async()=>{
      const wallet='/api/commerce/avy-credits',admin='/api/finance/avy-credits';
      const get=async(path:string)=>(await app.request(path,{},{})).json();
      const initial=await get(wallet);
      expect(initial.rules).toEqual([]);expect(initial.packs.map((p:{units:number})=>p.units)).toEqual([100,525,1100,2875,6000,12500]);
      expect(initial.packs.every((p:{ready:number})=>!p.ready)).toBe(true);
      const rule={channel:'referral',enabled:true,sponsor:10,buyer:5,minimum:1000,limit:1,revision:1};
      const order={pack:'avy-credit-100',units:100,price:1000,code:'',key:crypto.randomUUID()};
      expect((await request(wallet+'/orders',order)).status).toBe(409);
      expect((await request(admin,rule,'PUT')).status).toBe(200);
      expect((await request(admin,rule,'PUT')).status).toBe(409);
      const {code}=await (await request(wallet+'/code',{})).json();
      actor='client';expect((await request(admin,rule,'PUT')).status).toBe(403);
      db.exec("UPDATE commercial_catalog_codes SET payment_status='active',tax_status='verified' WHERE id='avy-credit-100'");
      const purchase=await request(wallet+'/orders',{...order,code});
      expect(purchase.status).toBe(201);const {orderId}=await purchase.json();
      expect((await request('/api/billing/checkout',{orderId,provider:'revolut'})).status).toBe(503);
      expect((await request(wallet+'/orders',{...order,code})).status).toBe(200);
      expect((await get(wallet)).available).toBe(0);
      const orderRow=db.prepare('SELECT * FROM commerce_orders WHERE id=?').get(orderId) as unknown as Parameters<typeof recordPaidOrder>[1]['order'];
      const settlement={provider:'stripe' as const,providerReference:'fixture-charge',order:orderRow};
      expect((await recordPaidOrder(creditSettlementEnv,settlement)).replay).toBe(false);
      expect((await recordPaidOrder(creditSettlementEnv,settlement)).replay).toBe(true);
      expect(db.prepare("SELECT count(*) n FROM financial_revenues WHERE stripe_reference='fixture-charge'").get()!.n).toBe(1);
      expect(db.prepare("SELECT count(*) n FROM billing_invoices WHERE order_id=?").get(orderId)!.n).toBe(1);
      expect((await get(wallet)).available).toBe(105);
      expect((await request(wallet+'/orders',{...order,code,key:crypto.randomUUID()})).status).toBe(409);
      const lookup='/api/finance/credit-activity?reference='+orderId;
      expect((await app.request(lookup,{},{})).status).toBe(403);
      actor='owner';expect(await get(lookup)).toMatchObject({account:'client',available:105});
      actor='owner';expect((await get(wallet)).available).toBe(10);
      expect((await request(wallet+'/orders',{...order,code,key:crypto.randomUUID()})).status).toBe(409);
      expect((await get(admin)).totals).toHaveLength(2);
    });
    it('rewards an active linked partner only on the configured pack and within the sponsor limit',async()=>{
      const wallet='/api/commerce/avy-credits';
      db.prepare("INSERT INTO documents(id,number,scope,created_by,created_at,updated_at) VALUES('contract','TEST-1','internal','owner',?,?)").run(stamp,stamp);
      db.prepare("INSERT INTO agency_collaborators(id,code,name,category,relationship,status,account_user_id,document_id,created_by,created_at,updated_at) VALUES('partner','PARTNER1','Fixture','other','partner','paused','staff','contract','owner',?,?)").run(stamp,stamp);
      db.exec("UPDATE commercial_catalog_codes SET payment_status='active',tax_status='verified' WHERE id IN ('avy-credit-100','avy-credit-525')");
      expect((await request('/api/finance/avy-credits',{channel:'partner',enabled:true,sponsor:15,buyer:0,minimum:0,limit:1,pack:'avy-credit-525',revision:1},'PUT')).status).toBe(200);
      actor='client';
      const pack={pack:'avy-credit-525',units:525,price:5000,key:crypto.randomUUID(),code:'PARTNER1'};
      expect((await request(wallet+'/orders',pack)).status).toBe(409);
      db.exec("UPDATE agency_collaborators SET status='active' WHERE id='partner'");
      expect((await request(wallet+'/orders',{...pack,pack:'avy-credit-100',units:100,price:1000})).status).toBe(409);
      const response=await request(wallet+'/orders',pack);expect(response.status).toBe(201);
      const {orderId}=await response.json();
      db.prepare("INSERT INTO billing_order_fulfillments VALUES(?,'stripe','partner-charge',?)").run(orderId,stamp);
      db.prepare("UPDATE commerce_orders SET status='paid' WHERE id=?").run(orderId);
      expect(db.prepare("SELECT delta FROM avy_credit_ledger WHERE user_id='staff' AND kind='partner'").get()!.delta).toBe(15);
      actor='super';expect((await request(wallet+'/orders',{...pack,key:crypto.randomUUID()})).status).toBe(409);
    });
    it('settles exact decimal AVY amounts once, grants access and keeps the remaining fraction spendable',async()=>{
      const slug=await seedSale(),id=crypto.randomUUID();
      actor="client";
      db.prepare("INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,total_cents,status,created_at,updated_at) VALUES(?,'client',?,7535,7535,'requested',?,?)").run(id,JSON.stringify([{sku:"approved-product",type:"product",productSlug:slug,name:"Produs",lineTotalCents:7535}]),stamp,stamp);
      const pay=(orderId:string,expectedMinor:number)=>app.request("/api/commerce/checkout-credits",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({orderId,expectedMinor})},{},{waitUntil:()=>{},passThroughOnException(){}} as unknown as ExecutionContext);
      expect((await pay(id,7535)).status).toBe(409);
      db.prepare("INSERT INTO avy_credit_ledger(user_id,kind,delta,reference,created_at) VALUES('client','plan',80,'fixture-plan',?)").run(stamp);
      expect((await pay(id,7500)).status).toBe(409);
      expect((await pay(id,7535)).status).toBe(201);
      expect((await pay(id,7535)).status).toBe(200);
      const wallet=await (await app.request("/api/commerce/avy-credits",{},{ })).json();
      expect(wallet.available).toBe(4.65);
      expect(wallet.history.find((i:{kind:string})=>i.kind==="use").delta).toBe(-75.35);
      expect(db.prepare("SELECT count(*) n FROM product_entitlements WHERE user_id='client' AND slug=?").get(slug)!.n).toBe(1);
      expect(db.prepare("SELECT count(*) n FROM financial_revenues").get()!.n).toBe(0);
      const receipt=db.prepare("SELECT email,receipt_token FROM checkout_receipts WHERE order_id=?").get(id)!;
      expect(receipt.email).toBe("client@example.test");
      expect((await app.request("/api/public/order-receipt/"+id+"/summary",{headers:{"X-Checkout-Token":String(receipt.receipt_token)}},{})).status).toBe(200);
      const send=vi.fn(async()=>Response.json({id:"mail-fixture"}));vi.stubGlobal("fetch",send);
      await sendCheckoutReceipts({...creditSettlementEnv,RESEND_API_KEY:"fixture"},id);
      await sendCheckoutReceipts({...creditSettlementEnv,RESEND_API_KEY:"fixture"},id);
      expect(send).toHaveBeenCalledTimes(1);
      expect(JSON.parse(String((send.mock.calls as unknown as [string,RequestInit][])[0][1].body))).toMatchObject({to:["client@example.test"],bcc:["avyrontech@gmail.com"]});
      const next=crypto.randomUUID();
      db.prepare("INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,total_cents,status,created_at,updated_at) VALUES(?,'client','[{}]',465,465,'quoted',?,?)").run(next,stamp,stamp);
      expect((await pay(next,465)).status).toBe(201);
      expect((await (await app.request("/api/commerce/avy-credits",{},{ })).json()).available).toBe(0);
    });

    it.each(["payment","subscription"])("creates an isolated guest order and resumes only its matching Stripe session in %s mode",async mode=>{
      const base="/api/public/checkout",token="a".repeat(64),sku=mode==="payment"?"website-starter":"sub-site-plus",items=[{sku,quantity:1,...(mode==="subscription"?{period:"monthly"}:{})}];
      db.prepare("UPDATE commercial_catalog_codes SET active=1,tax_status='verified',payment_status='active',price_model='fixed',billing_cycle=?,base_price_minor=49000 WHERE sku=?").run(mode==="payment"?"one_time":"monthly",sku);
      const guest=(path:string,body?:unknown,credential=token)=>app.request(base+path,{method:body?"POST":"GET",headers:{"content-type":"application/json","X-Checkout-Token":credential},body:body?JSON.stringify(body):undefined},{});
      const quote=await (await guest("/quote",{items})).json();
      expect(quote.quote.totalCents).toBe(49000);
      const payload={items,clientRequestId:"e".repeat(64),expectedTotal:49000,contact:{name:"Client Test",email:"client@example.test"}};
      expect((await guest("/orders",{...payload,expectedTotal:1})).status).toBe(409);
      const res=await guest("/orders",payload);expect(res.status).toBe(201);const {order}=await res.json();
      expect((await (await guest("/orders",payload)).json()).order.id).toBe(order.id);
      expect((await guest("/orders/"+order.id,undefined,"b".repeat(64))).status).toBe(404);
      const owner=db.prepare("SELECT user_id FROM commerce_orders WHERE id=?").get(order.id)!.user_id;
      expect(owner).not.toBe("client");
      let sessions=0;
      vi.stubGlobal("fetch",vi.fn(async(url:string,init?:RequestInit)=>{
        if(url.endsWith("/v1/account"))return Response.json({id:"acct_fixture",charges_enabled:true});
        if(url.endsWith("/v1/customers")){expect(new URLSearchParams(String(init?.body)).get("email")).toBe("client@example.test");return Response.json({id:"cus_fixture"})}
        if(url.endsWith("/checkout/sessions")){sessions++;const form=new URLSearchParams(String(init?.body));expect(form.get("success_url")).toContain("/checkout?order=");expect(form.get("mode")).toBe(mode);if(mode==="subscription")expect(form.get("line_items[0][price_data][recurring][interval]")).toBe("month");return Response.json({id:"cs_fixture",url:"https://checkout.stripe.com/c/pay/fixture"})}
        throw Error("Unexpected provider");
      }));
      expect((await guest("/pay",{orderId:order.id,provider:"stripe"})).status).toBe(201);
      expect((await guest("/pay",{orderId:order.id,provider:"stripe"})).status).toBe(200);
      expect(sessions).toBe(1);
      const event={id:"evt_hub",livemode:true,type:"checkout.session.completed",data:{object:{id:"cs_fixture",mode,...(mode==="subscription"?{subscription:"sub_hub"}:{}),client_reference_id:order.id,metadata:{user_id:owner},currency:"ron",amount_total:49000,payment_status:"paid",payment_intent:"pi_hub"}}};
      const confirm=(value:unknown)=>{const payloadText=JSON.stringify(value),time=Math.floor(Date.now()/1000),signature=createHmac("sha256","fixture").update(time+"."+payloadText).digest("hex");
      return app.request("/api/billing/webhooks/stripe",{method:"POST",headers:{"stripe-signature":"t="+time+",v1="+signature},body:payloadText},{});};
      expect((await confirm(event)).status).toBe(200);expect((await confirm(event)).status).toBe(200);
      expect(db.prepare("SELECT count(*) n FROM financial_revenues WHERE stripe_reference='pi_hub'").get()!.n).toBe(1);
      expect(db.prepare("SELECT email FROM checkout_receipts WHERE order_id=?").get(order.id)!.email).toBe("client@example.test");
      if(mode==="subscription"){
        const renewal={id:"evt_hub_cycle",livemode:true,type:"invoice.paid",data:{object:{id:"in_hub",billing_reason:"subscription_cycle",subscription:"sub_hub",amount_paid:49000,currency:"ron",payment_intent:"pi_hub_cycle"}}};
        expect((await confirm(renewal)).status).toBe(200);
        expect((await confirm(renewal)).status).toBe(200);
        expect(db.prepare("SELECT count(*) n FROM financial_revenues WHERE stripe_reference='pi_hub_cycle'").get()!.n).toBe(1);
        expect(db.prepare("SELECT email FROM checkout_receipts WHERE order_id='stripe-invoice-in_hub'").get()!.email).toBe("client@example.test");
      }
    });
    it("binds a staff-created offer to its recipient and uses the approved fiscal record",async()=>{
      const code=db.prepare("SELECT id FROM commercial_catalog_codes WHERE entity_type='service' AND entity_key='website-starter'").get()!.id;
      db.prepare("UPDATE commercial_catalog_codes SET payment_status='active',tax_status='verified',billing_cycle='one_time',invoice_provider='manual' WHERE id=?").run(code);
      const payload={key:crypto.randomUUID(),catalogId:code,email:"client@example.test",name:"Client",title:"Audit individual",amount:12345};
      const response=await request("/api/finance/checkout-offers",payload);
      expect(response.status).toBe(200);const url=(await response.json()).url;
      expect((await (await request("/api/finance/checkout-offers",payload)).json()).url).toBe(url);
      const id=new URL(url).searchParams.get("order");
      expect(db.prepare("SELECT user_id,total_cents FROM commerce_orders WHERE id=?").get(id)).toMatchObject({user_id:"client",total_cents:12345});
      actor="client";expect((await request("/api/finance/checkout-offers",payload)).status).toBe(403);
      actor="owner";const guest=await request("/api/finance/checkout-offers",{...payload,key:crypto.randomUUID(),email:"guest@example.test"});
      expect(new URL((await guest.json()).url).hash).toMatch(/^#offer=[a-f0-9]{64}$/);
    });
    it("redeems a multi-line staff quote with a single discount while preserving guest and account access", async () => {
      const articles = ["premium-website", "blog-profesional"].map((key) =>
        String(
          db
            .prepare(
              "SELECT id FROM commercial_catalog_codes WHERE entity_key=?",
            )
            .get(key)!.id,
        ),
      );
      db.prepare(
        "UPDATE commercial_catalog_codes SET billing_cycle='unreviewed',tax_status='unverified' WHERE id IN (?,?)",
      ).run(...articles);
      const lines = articles.map((catalogId, i) => ({
        catalogId,
        amount: i === 0 ? 145000 : 15000,
      }));
      const root = "/api/finance/checkout-offers";
      const token = "3".repeat(64),
        headers = {
          "X-Checkout-Token": token,
          "Content-Type": "application/json",
        };
      const lookup = (code: string) =>
        app.request(
          "/api/public/checkout/offer-code",
          { method: "POST", headers, body: JSON.stringify({ code }) },
          {},
        );
      for (const known of [true, false]) {
        const body = {
          name: "Client Test",
          email: known ? "client@example.test" : "guest-offer@example.test",
          key: crypto.randomUUID(),
          lines,
          discountPercent: 15,
        };
        actor = "owner";
        const response = await request(root, body);
        expect(response.status).toBe(200);
        const saved = await response.json();
        expect(saved.readyForPayment).toBe(false);
        expect(saved.code).toMatch(/^AVY(-[A-F0-9]{4}){6}$/);
        expect(await (await request(root, body)).json()).toEqual(saved);
        expect(
          (await request(root, { ...body, discountPercent: 10 })).status,
        ).toBe(409);
        const found = await lookup(saved.code.toLowerCase());
        expect(found.status).toBe(200);
        const { orderId, token: guestToken } = await found.json();
        expect(
          (
            await app.request(
              "/api/public/checkout/orders/" + orderId,
              { headers },
              {},
            )
          ).status,
        ).toBe(404);
        actor = "client";
        const detail = known
          ? await app.request("/api/commerce/orders/" + orderId, {}, {})
          : await app.request(
              "/api/public/checkout/orders/" + orderId,
              { headers: { "X-Checkout-Token": guestToken } },
              {},
            );
        expect(detail.status).toBe(200);
        const { order } = await detail.json();
        expect(order).toMatchObject({
          requires_manual_quote: 1,
          subtotal_cents: 160000,
          discount_cents: 24000,
          total_cents: 136000,
        });
        expect(
          JSON.parse(order.items_json).map((i: { sku: string }) => i.sku),
        ).toEqual(["AVY-SRV-WEB-001", "AVY-SRV-BLG-001"]);
        if (known) expect(guestToken).toBeNull();
        else expect(guestToken).toMatch(/^[a-f0-9]{64}$/);
      }
      expect((await lookup("AVY-invalid")).status).toBe(400);
      expect((await lookup("AVY-" + "0".repeat(24))).status).toBe(404);
    });
    it("charges the discounted total for a validated private offer at the Stripe boundary", async () => {
      const lines = ["premium-website", "blog-profesional"].map((key, i) => {
        const id = String(
          db
            .prepare(
              "SELECT id FROM commercial_catalog_codes WHERE entity_key=?",
            )
            .get(key)!.id,
        );
        db.prepare(
          "UPDATE commercial_catalog_codes SET billing_cycle='one_time',tax_status='verified',payment_status='active',invoice_provider='manual' WHERE id=?",
        ).run(id);
        return { catalogId: id, amount: i === 0 ? 145000 : 150000 };
      });
      const { url, readyForPayment } = await (
        await request("/api/finance/checkout-offers", {
          key: crypto.randomUUID(),
          lines,
          discountPercent: 10,
          name: "Invitat",
          email: "offer-guest@example.test",
        })
      ).json();
      expect(readyForPayment).toBe(true);
      const link = new URL(url),
        token = link.hash.slice("#offer=".length),
        orderId = link.searchParams.get("order");
      let sessions = 0;
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string, init?: RequestInit) => {
          if (url.endsWith("/v1/account"))
            return Response.json({ id: "acct_fixture", charges_enabled: true });
          if (url.endsWith("/v1/customers"))
            return Response.json({ id: "cus_fixture" });
          if (url.endsWith("/checkout/sessions")) {
            sessions++;
            const fields = new URLSearchParams(String(init?.body));
            expect(fields.get("line_items[0][price_data][unit_amount]")).toBe(
              "130500",
            );
            expect(fields.get("line_items[1][price_data][unit_amount]")).toBe(
              "135000",
            );
            return Response.json({
              id: "cs_fixture",
              url: "https://checkout.stripe.com/c/pay/fixture",
            });
          }
          throw Error("Unexpected provider call");
        }),
      );
      const pay = await app.request(
        "/api/public/checkout/pay",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "X-Checkout-Token": token,
          },
          body: JSON.stringify({ orderId, provider: "stripe" }),
        },
        {},
      );
      expect(pay.status).toBe(201);
      expect(sessions).toBe(1);
    });
    it('uses the same approved annual plan for checkout and its configured credit benefit',async()=>{
      await sync(); const id=String(db.prepare("SELECT id FROM commercial_catalog_codes WHERE entity_key='studio-plan-pro'").get()!.id);
      expect((await request('/api/produse/account/checkout',{kind:'plan',id:'pro'})).status).toBe(404);
      db.prepare("UPDATE commercial_catalog_codes SET tax_status='verified',invoice_provider='manual',updated_at=? WHERE id=?").run(stamp,id);
      const route='/api/finance/commercial-codes/'+id+'/activate';
      expect((await request(route,{updatedAt:stamp})).status).toBe(409);
      db.prepare("INSERT INTO financial_provider_connections(id,provider,status,capabilities_json,created_at,updated_at) VALUES('connection','stripe','connected','[]',?,?)").run(stamp,stamp);
      expect((await request(route,{updatedAt:stamp})).status).toBe(200);
      expect((await request('/api/finance/avy-credits',{kind:'plan',id,previous:0,units:25},'PUT')).status).toBe(200);
      const plan=db.prepare("SELECT * FROM avy_product_plan_offers WHERE id='pro'").get()!;
      db.prepare("INSERT INTO commerce_orders(id,user_id,items_json,subtotal_cents,total_cents,created_at,updated_at) VALUES('annual','client',?,?,?,?,?)").run(JSON.stringify([{kind:'plan',sku:plan.sku}]),plan.price_ron_cents,plan.price_ron_cents,stamp,stamp);
      expect((await request('/api/finance/avy-credits',{kind:'plan',id,previous:25,units:40},'PUT')).status).toBe(200);
      db.prepare("INSERT INTO billing_order_fulfillments VALUES('annual','stripe','annual-charge',?)").run(stamp);
      db.exec("UPDATE commerce_orders SET status='paid' WHERE id='annual'");
      expect(db.prepare("SELECT delta FROM avy_credit_ledger WHERE reference='annual' AND kind='plan'").get()!.delta).toBe(25);
    });
    it('allows a platform Super Admin to configure and activate an internal account', async () => { seedAccount(); actor = 'super'; const res = await request('/api/finance/accounts/fixture', account(), 'PATCH'); expect(res.status).toBe(200); expect(db.prepare("SELECT status FROM financial_accounts WHERE id='fixture'").get()!.status).toBe('active'); expect(db.prepare("SELECT count(*) n FROM financial_audit_events WHERE action='finance.accounts.update'").get()!.n).toBe(1); });
    it.each(['staff', 'client'])('denies account and product mutations to %s', async (who) => { seedAccount(); actor = who; expect((await request('/api/finance/accounts/fixture', account(), 'PATCH')).status).toBe(403); expect((await request('/api/produse/admin/sales/logo-studio-3d', {}, 'PUT')).status).toBe(403); });
    it('keeps MFA required for financial and sales writes', async () => { seedAccount(); mfa = false; expect((await request('/api/finance/accounts/fixture', account(), 'PATCH')).status).toBe(403); expect((await request('/api/produse/admin/sales/logo-studio-3d', {}, 'PUT')).status).toBe(403); });
    it('honors the explicit MFA exception for authorized finance and sales while retaining RBAC', async () => {
      seedAccount(); mfa = false; mfaPolicy = 'false';
      expect((await request('/api/finance/accounts/fixture', account(), 'PATCH')).status).toBe(200);
      const slug = await seedSale();
      const body = { licenseName: 'Licență', licenseTerms: 'Condiții confirmate pentru produs, care păstrează drepturile terților.', licenseApproved: true, deliveryMode: 'assisted', deliveryInstructions: 'Livrare în fluxul dedicat pentru Logo Studio.', expectedUpdatedAt: stamp };
      expect((await request(`/api/produse/admin/sales/${slug}`, body, 'PUT')).status).toBe(200);
      actor = 'client';
      expect((await request('/api/finance/accounts/fixture', account(), 'PATCH')).status).toBe(403);
      expect((await request(`/api/produse/admin/sales/${slug}`, body, 'PUT')).status).toBe(403);
    });
    it('keeps billing verification fail-closed except for the explicit disabled policy, without external calls', async () => {
      mfa = false;
      for (const policy of [undefined, 'true', 'invalid']) {
        mfaPolicy = policy;
        expect((await request('/api/billing/admin/connections/unsupported/verify', {})).status).toBe(403);
      }
      mfaPolicy = 'false';
      expect((await request('/api/billing/admin/connections/unsupported/verify', {})).status).toBe(404);
      actor = 'client';
      expect((await request('/api/billing/admin/connections/unsupported/verify', {})).status).toBe(403);
    });
    it('requires granular billing permissions and observes their revocation immediately', async () => {
      mfa = false; mfaPolicy = 'false'; actor = 'staff';
      expect((await app.request('/api/billing/admin/status', {}, {})).status).toBe(403);
      expect((await request('/api/billing/admin/invoices/order-1/retry', {})).status).toBe(403);
      db.prepare("INSERT INTO user_capabilities(id,user_id,capability,reason,created_at) VALUES('billing-read','staff','finance.read','Release fixture',?),('billing-write','staff','finance.write','Release fixture',?)").run(stamp,stamp);
      const response = await app.request('/api/billing/admin/status', {}, {});
      expect(response.status).toBe(200);
      expect((await response.json()).security).toMatchObject({mfaVerified:false,mfaSatisfied:true,canVerify:false});
      expect((await request('/api/billing/admin/invoices/order-1/retry', {})).status).toBe(409);
      db.prepare("UPDATE user_capabilities SET revoked_at=? WHERE user_id='staff'").run(stamp);
      expect((await app.request('/api/billing/admin/status', {}, {})).status).toBe(403);
      expect((await request('/api/billing/admin/invoices/order-1/retry', {})).status).toBe(403);
    });
    it('rejects stale versions, duplicate aliases and secret/card fields without changing data', async () => { seedAccount(); expect((await request('/api/finance/accounts/fixture', { ...account(), expectedUpdatedAt: stamp - 1 }, 'PATCH')).status).toBe(409); expect((await request('/api/finance/accounts/fixture', { ...account(), cardNumber: '1234' }, 'PATCH')).status).toBe(400); expect((await request('/api/finance/accounts/fixture', { ...account(), internalAlias: 'AVYRON RON' }, 'PATCH')).status).toBe(409); expect(db.prepare("SELECT status FROM financial_accounts WHERE id='fixture'").get()!.status).toBe('needs_configuration'); });
    it('archives records while retaining transaction references and audit', async () => { seedAccount(); expect((await request('/api/finance/accounts/fixture', { ...account(), status: 'archived' }, 'PATCH')).status).toBe(200); expect(db.prepare("SELECT archived_at FROM financial_accounts WHERE id='fixture'").get()!.archived_at).toBeTruthy(); expect((await (await app.request('/api/finance/accounts', {}, {})).json()).accounts.some((r: {
        id: string;
    }) => r.id === 'fixture')).toBe(false); });
    it('completes missing identities idempotently without modifying reviewed codes or prices', async () => { expect((await sync()).status).toBe(200); const before = db.prepare('SELECT sku,accounting_code,base_price_minor FROM commercial_catalog_codes ORDER BY id').all(); const second = await (await sync()).json(); expect(second.created).toBe(0); expect(second.completed).toBe(0); expect(db.prepare('SELECT sku,accounting_code,base_price_minor FROM commercial_catalog_codes ORDER BY id').all()).toEqual(before); expect(db.prepare("SELECT accounting_code FROM commercial_catalog_codes WHERE entity_type='service' AND entity_key='premium-website'").get()!.accounting_code).toBe('AVS001'); expect(db.prepare("SELECT count(*) n FROM commercial_catalog_codes WHERE entity_type='product' AND accounting_code LIKE 'AVD%' AND sku IS NOT NULL").get()!.n).toBe(87); });
    it("înregistrează cererea Social Media Manager și păstrează prețul și codul după activarea facturării", async () => {
      actor = "client";
      const items = [{ sku: "sub-social-growth", quantity: 1, period: "monthly", serviceKey: "social-media-manager" }];
      const pending = await request("/api/commerce/quote", { items });
      expect(pending.status).toBe(200);
      expect((await pending.json()).quote.requiresManualQuote).toBe(true);
      const order = await request("/api/commerce/orders", { items });
      expect(order.status).toBeLessThan(300);
      const stored = db.prepare("SELECT requires_manual_quote,items_json FROM commerce_orders WHERE user_id='client'").get()!;
      expect(stored.requires_manual_quote).toBe(1);
      expect(JSON.parse(String(stored.items_json))[0]).toMatchObject({ sku: "sub-social-growth", period: "monthly" });
      db.exec("UPDATE commercial_catalog_codes SET payment_status='active',tax_status='verified',invoice_provider='manual' WHERE sku='sub-social-growth'");
      const quote = await request("/api/commerce/quote", { items });
      expect((await quote.json()).quote).toMatchObject({ requiresManualQuote: false, totalCents: 69900 });
    });
    it("serves the current service price and billing cycle without reviving withdrawn prices", async () => {
      actor = "client";
      const readServices = async () => {
        const response = await app.request("/api/commerce/catalog", {}, {});
        expect(response.status).toBe(200);
        const { services } = await response.json();
        return services;
      };
      expect(await readServices()).toEqual(expect.arrayContaining([
        expect.objectContaining({ key: "premium-website", priceMinor: 145_000, priceModel: "starting_at", billingCycle: "one_time" }),
        expect.objectContaining({ key: "sub-seo-essential", priceMinor: 69_000, priceModel: "fixed", billingCycle: "monthly" }),
      ]));
      db.exec(`UPDATE commercial_catalog_codes SET base_price_minor=75000,currency='EUR',price_model='fixed',billing_cycle='monthly' WHERE entity_key='premium-website';
        UPDATE commercial_catalog_codes SET base_price_minor=NULL,price_model='quote' WHERE entity_key='sub-seo-essential';
        UPDATE commercial_catalog_codes SET active=0 WHERE entity_key='ads-setup'`);
      const services = await readServices();
      expect(services).toEqual(expect.arrayContaining([
        expect.objectContaining({ key: "premium-website", priceMinor: 75_000, currency: "EUR", priceModel: "fixed", billingCycle: "monthly" }),
        expect.objectContaining({ key: "sub-seo-essential", priceMinor: null, priceModel: "quote", billingCycle: "monthly" }),
      ]));
      expect(services).not.toEqual(expect.arrayContaining([expect.objectContaining({ key: "ads-setup" })]));
    });
    it('keeps masked method identity and revision available for editing',async()=>{
      seedAccount();db.prepare("INSERT INTO financial_payment_methods(id,account_id,provider,alias,last4,currency,purpose,status,created_at,updated_at) VALUES('method','fixture','Bancă','Card','1234','RON','Operațiuni','inactive',?,?)").run(stamp,stamp);
      const response=await app.request('/api/finance/accounts',{},{}),body=await response.json();
      expect(body.methods[0]).toMatchObject({id:'method',status:'inactive',updated_at:stamp,last4:'1234',display:'•••• 1234'});
      expect((await request('/api/finance/payment-methods/method',{provider:'Bancă',alias:'Card',accountId:'fixture',last4:'1234',currency:'RON',purpose:'Operațiuni',status:'active',expectedUpdatedAt:stamp,confirmed:true},'PATCH')).status).toBe(200);
      expect(db.prepare("SELECT status FROM financial_payment_methods WHERE id='method'").get()!.status).toBe('active');
    });
    it('reads a bounded code journal, keeps registry-only records, and denies staff/client access', async () => {
      await sync();
      const response=await app.request('/api/finance/commercial-codes/journal',{},{});
      const journal=await response.json();
      expect(response.status).toBe(200);expect(journal.data.length).toBeLessThanOrEqual(40);expect(journal.data[0]).toHaveProperty('entity_key');
      expect(JSON.stringify(journal)).not.toContain('actor_user_id');expect(JSON.stringify(journal)).not.toContain('before_json');
      expect((await app.request('/api/finance/commercial-codes/journal?offset=-1',{},{})).status).toBe(400);
      for (const who of ['staff','client']) {actor=who;expect((await app.request('/api/finance/commercial-codes/journal',{},{})).status).toBe(403);expect((await sync()).status).toBe(403);}
    });
    it('completes future gaps once and preserves their identity on retry', async () => {
      db.exec("UPDATE commercial_catalog_codes SET sku=NULL,accounting_code=NULL WHERE entity_type='product' AND entity_key='logo-studio-3d'");
      expect((await(await sync()).json()).completed).toBe(1);
      const before=db.prepare("SELECT sku,accounting_code FROM commercial_catalog_codes WHERE entity_type='product' AND entity_key='logo-studio-3d'").get();
      const retry=await(await sync()).json();expect(retry.created).toBe(0);expect(retry.completed).toBe(0);
      expect(db.prepare("SELECT sku,accounting_code FROM commercial_catalog_codes WHERE entity_type='product' AND entity_key='logo-studio-3d'").get()).toEqual(before);
    });
    it('also completes bespoke registry records that are absent from the public catalogue', async () => {
      db.exec("INSERT INTO commercial_catalog_codes(id,entity_type,entity_key,display_name,category,sku,accounting_code,base_price_minor,created_at,updated_at) VALUES('bespoke','service','bespoke-service','Bespoke','custom','KEEP-BESPOKE',NULL,12345,1,1)");
      expect((await(await sync()).json()).completed).toBe(1);
      expect(db.prepare("SELECT sku,accounting_code,base_price_minor FROM commercial_catalog_codes WHERE id='bespoke'").get()).toMatchObject({sku:'KEEP-BESPOKE',accounting_code:expect.stringMatching(/^AVS/),base_price_minor:12345});
    });
    it('preserves existing SKU while filling an article code', async () => { await sync(); db.prepare("UPDATE commercial_catalog_codes SET accounting_code=NULL,sku='KEEP-LEGACY' WHERE entity_type='product' AND entity_key='logo-studio-3d'").run(); expect((await (await sync()).json()).completed).toBe(1); expect(db.prepare("SELECT sku,accounting_code FROM commercial_catalog_codes WHERE sku='KEEP-LEGACY'").get()).toMatchObject({ sku: 'KEEP-LEGACY', accounting_code: expect.stringMatching(/^AVD\d+$/) }); });
    it('reports actual missing conditions and exposes no R2 object keys', async () => { const response = await app.request('/api/produse/admin/sales/readiness', {}, {}), data = await response.json(); expect(response.status).toBe(200); expect(data.data).toHaveLength(87); expect(data.data.some((r: {
        checks: {
            ok: boolean;
        }[];
    }) => r.checks.every(c => c.ok))).toBe(false); expect(JSON.stringify(data)).not.toContain('r2_key'); });
    it('requires a verified real processor before activation', async () => { const slug = await seedSale(); const res = await activate(slug); expect(res.status).toBe(409); expect((await res.json()).error.code).toBe('verified_provider_required'); });
    it('activates complete assisted Logo Studio sales with a fresh provider record', async () => { const slug = await seedSale(); db.prepare("INSERT INTO financial_provider_connections(id,provider,status,capabilities_json,created_at,updated_at) VALUES('connection','stripe','connected','[]',?,?)").run(stamp, stamp); expect((await activate(slug)).status).toBe(200); expect(db.prepare("SELECT payment_status FROM commercial_catalog_codes WHERE entity_key=? AND entity_type='product'").get(slug)!.payment_status).toBe('active'); });
    it('rejects obsolete provider proof and download versions without verified objects', async () => { const slug = await seedSale(); db.prepare("INSERT INTO financial_provider_connections(id,provider,status,capabilities_json,created_at,updated_at) VALUES('connection','stripe','connected','[]',?,?)").run(stamp - 90000000, stamp - 90000000); expect((await activate(slug)).status).toBe(409); db.prepare("UPDATE financial_provider_connections SET updated_at=?").run(stamp); db.prepare("UPDATE product_sales_profiles SET delivery_mode='download'").run(); db.prepare("INSERT INTO product_versions VALUES('v',?,'1.0.0','private/key','hash',123,'',?)").run(slug, stamp); expect((await (await activate(slug)).json()).error.code).toBe('delivery_not_verified'); });
    it('editing licence revokes sale activation and enforces CAS', async () => { const slug = await seedSale(); db.prepare("UPDATE commercial_catalog_codes SET payment_status='active' WHERE entity_key=?").run(slug); const body = { licenseName: 'Licență', licenseTerms: 'Condiții confirmate pentru produs, care păstrează drepturile terților.', licenseApproved: true, deliveryMode: 'assisted', deliveryInstructions: 'Livrare în fluxul dedicat pentru Logo Studio.', expectedUpdatedAt: stamp }; expect((await request(`/api/produse/admin/sales/${slug}`, body, 'PUT')).status).toBe(200); expect(db.prepare("SELECT payment_status FROM commercial_catalog_codes WHERE entity_key=?").get(slug)!.payment_status).toBe('needs_configuration'); expect((await request(`/api/produse/admin/sales/${slug}`, body, 'PUT')).status).toBe(409); });
    it('verifies external packages before registration and activates only the clean real object',async()=>{
      const slug=await seedSale();scannerConfig={...fixtureScannerSettings};bouncerFixture();
      db.prepare("UPDATE product_sales_profiles SET delivery_mode='download' WHERE slug=?").run(slug);
      const form=new FormData();form.set('version','1.0.0');form.set('file',new File([new Uint8Array([0x50,0x4b,3,4,1,2,3,4])],'fixture.zip',{type:'application/zip'}));
      const response=await app.request(`/api/produse/admin/sales/${slug}/package`,{method:'POST',body:form},{});expect(response.status).toBe(200);
      expect(db.prepare('SELECT count(*) n FROM product_versions WHERE slug=?').get(slug)!.n).toBe(1);
      db.prepare("INSERT INTO financial_provider_connections(id,provider,status,capabilities_json,created_at,updated_at) VALUES('connection','stripe','connected','[]',?,?)").run(stamp,stamp);
      expect((await activate(slug)).status).toBe(200);
      db.prepare("INSERT INTO product_entitlements(id,user_id,slug,source,granted_at) VALUES('client-access','client',?,'grant',?)").run(slug,stamp);
      actor='client';const download=await app.request(`/api/produse/account/download/${slug}`,{},{});expect(download.status).toBe(200);expect(download.headers.get('cache-control')).toBe('private, no-store');expect(new Uint8Array(await download.arrayBuffer())).toEqual(new Uint8Array([0x50,0x4b,3,4,1,2,3,4]));
      db.prepare("UPDATE product_entitlements SET revoked_at=? WHERE id='client-access'").run(stamp);expect((await app.request(`/api/produse/account/download/${slug}`,{},{})).status).toBe(402);
    });
    it.each(['pending','malicious','suspicious'] as const)('never registers an external %s package',async verdict=>{
      const slug=await seedSale();scannerConfig={...fixtureScannerSettings};bouncerFixture(verdict);const form=new FormData();form.set('version','1.0.0');form.set('file',new File([new Uint8Array([0x50,0x4b,3,4,1])],'fixture.zip',{type:'application/zip'}));
      const response=await app.request(`/api/produse/admin/sales/${slug}/package`,{method:'POST',body:form},{});expect(response.status).not.toBe(200);expect(db.prepare('SELECT count(*) n FROM product_versions WHERE slug=?').get(slug)!.n).toBe(0);
    });
    it('legacy checkout cannot sell a draft or an unconfigured digital item', async () => { expect((await request('/api/produse/account/checkout', { kind: 'item', id: 'logo-studio-3d', provider: 'stripe' })).status).toBe(404); expect(db.prepare('SELECT count(*) n FROM commerce_orders').get()!.n).toBe(0); });
    it('configuration returns only field names and presence flags, never credentials', () => { const data = billingConfiguration({ STRIPE_SECRET_KEY: 'secret_value', STRIPE_ACCOUNT_ID: 'account_value' } as Env); expect(JSON.stringify(data)).not.toContain('secret_value'); expect(JSON.stringify(data)).not.toContain('account_value'); expect(data.stripe.fields.find(f => f.name === 'STRIPE_SECRET_KEY')?.configured).toBe(true); });
});
it('allocates new codes without renaming existing identities or colliding with used articles', () => { expect(nextCommercialIdentity('service', 'premium-website', 'presence', [])).toEqual({ sku: 'AVY-SRV-WEB-001', accounting_code: 'AVS001' }); expect(nextCommercialIdentity('product', 'new', 'effect', [{ sku: 'old', accounting_code: 'AVD0099' }])).toEqual({ sku: 'AVY-DIG-3DE-0100', accounting_code: 'AVD0100' }); });
