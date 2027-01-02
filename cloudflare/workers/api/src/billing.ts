import { verifiedCheckout, type CheckoutContext } from "./webmetry/activation";
import { annualMarker, annualInvoice, applyAnnualInvoice, reviewCharge, reconcilePeriods } from "./webmetry/commerce";
import { netopiaBuyer, netopiaConfigured, netopiaStatus, startNetopia, verifyNetopiaIpn, type NetopiaBuyer } from "./netopia";
import { boundedBody,changeAudit,checkoutAccess,draftSchema,orderPipeline,readInvoiceDraft,readOperations,settingsSchema,stripeCheckoutOpen,version } from "./checkoutOperations";
import type { InvoicePreview } from "../../../../src/shared/checkoutOperations";
import { sendCheckoutReceipts } from "./checkoutReceipt";
import {guestRoot} from "./checkoutGuest";
import {settleGuest,sendGuestMail,refundGuest} from "./guestDigital";
import {readTextUpTo} from "./metadata";
import {clientPortalConfiguration} from "./billingPortal";
import { listClientRecurring, prepareNativeRecurring, recurringOrderContext, recurringOrderAuthorized, recurringProviderContext, confirmNativeCheckout, linkNativeRenewal, syncNativeProvider, advanceNativePaidPeriod, reconcileNativeBilling, validateNativeRenewal, stripePeriod, releaseUnstartedRecurring } from "./billingRecurring";
import { financialMfaSatisfied } from "./mfaPolicy";
import { isWebsiteSubscription, confirmWebsiteCheckout, recordWebsitePeriod, syncWebsiteSubscriptionStatus, websiteOrderContext, websiteOrderAuthorized, linkWebsiteRenewalOrder, reconcileWebsiteBilling } from "./websiteSubscriptionBilling";
import { Hono, type Context } from "hono";
import { z } from "zod";
import type { AppBindings, Env } from "./types";
import { issueOblioInvoice } from "./invoicingOblio";
import { revolutSignatureValid, stripeSignatureValid } from "./billingSignatures";
import { mfaAuthEnabled } from "./authPolicy";
import { FINANCIAL_PROVIDER_PLAYBOOKS, financialSyncPhase, type FinancialConnectionRecord, type FinancialProviderKey } from "./providerSyncPolicy";
import { listAccountPaymentMethods } from "./billingMethods";
import { hasCapability, platformRoleForUser } from "./authorization";
import { checkRateLimit } from "./antispam";
import { verifyFinancialConnection } from "./financialConnectionVerification";
import { billingSyncState, syncBillingReferences } from "./billingProviderSync";
import { checkStripeAccount } from "./stripeAccount";

export const billingRouter = new Hono<AppBindings>();
const REVOLUT_VERSION = "2026-08-17";
type Provider = "stripe" | "revolut" | "netopia";
type StudioInvoiceSource={buyer:{name:string;email:string;address:string;taxId:string};reference:string|null;paid:number|null;invoiceNumber:string|null};
type OrderRow = { studio?:StudioInvoiceSource; id:string; user_id:string; items_json:string; total_cents:number; currency:string; requires_manual_quote:number; status:string; promotion_code:string|null };
type StoredItem = { sku?:string; type?:string; kind?:"plan"|"item"; id?:string; name?:string; quantity?:number; period?:"monthly"|"annual"; lineTotalCents?:number; unitPriceCents?:number; taxId?:string|null; accountingCode?:string|null; serviceKey?:string|null; productSlug?:string|null;invoiceProvider?:string|null;vatBasisPoints?:number;unitLabel?:string };

const checkoutSchema = z.object({ orderId:z.string().uuid(), provider:z.enum(["stripe","revolut","netopia"]),netopiaBilling:netopiaBuyer.optional(), savePaymentMethod:z.boolean().optional().default(false),returnToCheckout:z.boolean().optional() }).strict();
const profileSchema = z.object({
  entityType:z.enum(["individual","company"]).nullable().optional(), legalName:z.string().trim().max(160).nullable().optional(),
  taxId:z.string().trim().max(24).nullable().optional(), registrationNumber:z.string().trim().max(40).nullable().optional(),
  address:z.string().trim().max(240).nullable().optional(), city:z.string().trim().max(80).nullable().optional(),
  county:z.string().trim().max(80).nullable().optional(), countryCode:z.string().trim().length(2).default("RO"),
  invoiceEmail:z.string().email().max(254).nullable().optional(), automaticCharging:z.boolean().default(false),
  defaultProvider:z.enum(["stripe","revolut","netopia"]).nullable().optional(),
}).strict();

const stripeForm=(fields:Record<string,string|number|boolean|undefined>)=>{const body=new URLSearchParams();for(const [key,value] of Object.entries(fields))if(value!==undefined&&value!=="")body.set(key,String(value));return body;};
export const providerCapabilities=(env:Env)=>({
  stripe:{enabled:Boolean(env.STRIPE_SECRET_KEY?.trim()&&env.STRIPE_WEBHOOK_SECRET?.trim()&&env.STRIPE_ACCOUNT_ID?.trim()&&(env.APP_ENV!=="production"||/^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY??""))),oneTime:true,subscriptions:true,savedMethods:true,customerPortal:true},
  revolut:{enabled:Boolean(env.REVOLUT_MERCHANT_SECRET_KEY?.trim()&&env.REVOLUT_MERCHANT_WEBHOOK_SECRET?.trim()),oneTime:true,subscriptions:true,savedMethods:true,customerPortal:false},
  oblio:{enabled:env.OBLIO_AUTO_ISSUE_ENABLED==="true"&&Boolean(env.OBLIO_CLIENT_ID?.trim()&&env.OBLIO_CLIENT_SECRET?.trim()&&env.OBLIO_CIF?.trim()&&env.OBLIO_SERIES?.trim()&&env.OBLIO_VAT_NAME?.trim()&&env.OBLIO_VAT_PERCENTAGE?.trim()),configured:Boolean(env.OBLIO_CLIENT_ID?.trim()&&env.OBLIO_CLIENT_SECRET?.trim()&&env.OBLIO_CIF?.trim()&&env.OBLIO_SERIES?.trim()),invoices:true},
  netopia:{enabled:env.NETOPIA_ENABLED==="true" && netopiaConfigured(env),configured:netopiaConfigured(env),oneTime:true,subscriptions:false,savedMethods:false},
});
export function billingConfiguration(env:Env){
  const present=(key:keyof Env)=>typeof env[key]==='string'&&Boolean((env[key] as string).trim());
  const fields={netopia:['NETOPIA_MODE','NETOPIA_POS_SIGNATURE','NETOPIA_API_KEY','NETOPIA_IPN_PUBLIC_KEY'],stripe:['STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','STRIPE_ACCOUNT_ID'],oblio:['OBLIO_CLIENT_ID','OBLIO_CLIENT_SECRET','OBLIO_CIF','OBLIO_SERIES','OBLIO_VAT_NAME','OBLIO_VAT_PERCENTAGE'],revolut_merchant:['REVOLUT_MERCHANT_SECRET_KEY','REVOLUT_MERCHANT_WEBHOOK_SECRET']} as const;
  return Object.fromEntries(Object.entries(fields).map(([provider,keys])=>[provider,{fields:keys.map(key=>({name:key,configured:present(key)})),automaticIssue:provider==='oblio'?env.OBLIO_AUTO_ISSUE_ENABLED==='true':null}]));
}
const stripeHeaders=(env:Env,idempotencyKey?:string)=>{const headers:Record<string,string>={authorization:`Bearer ${env.STRIPE_SECRET_KEY!.trim()}`,"content-type":"application/x-www-form-urlencoded"};if(env.STRIPE_API_VERSION?.trim())headers["stripe-version"]=env.STRIPE_API_VERSION.trim();if(idempotencyKey)headers["Idempotency-Key"]=idempotencyKey;return headers;};
const revolutHeaders=(env:Env,idempotencyKey?:string)=>({authorization:`Bearer ${env.REVOLUT_MERCHANT_SECRET_KEY!.trim()}`,"content-type":"application/json","Revolut-Api-Version":env.REVOLUT_MERCHANT_API_VERSION?.trim()||REVOLUT_VERSION,...(idempotencyKey?{"Idempotency-Key":idempotencyKey}:{})});
const revolutRoot=(env:Env)=>(env.REVOLUT_MERCHANT_API_URL?.trim()||"https://merchant.revolut.com/api").replace(/\/+$/,"");

async function getOrder(db:D1Database,orderId:string,userId?:string){return db.prepare(`SELECT id,user_id,items_json,total_cents,currency,requires_manual_quote,status,promotion_code FROM commerce_orders WHERE id=?${userId?" AND user_id=?":""}`).bind(...(userId?[orderId,userId]:[orderId])).first<OrderRow>();}
function orderItems(order:OrderRow):StoredItem[]{try{return JSON.parse(order.items_json) as StoredItem[];}catch{return[];}}
function orderDescription(items:StoredItem[]){return items.map((item)=>item.name||item.sku||item.id).filter(Boolean).join(", ").slice(0,180)||"Comandă AVYRON";}
function subscriptionItem(items:StoredItem[]){return items.length===1&&items[0]?.type==="subscription"&&items[0].sku&&items[0].period?items[0]:null;}
function orderRevenueType(items: StoredItem[]) {
  if (subscriptionItem(items)) return "subscriptions";
  const website = (item: StoredItem) => item.serviceKey === "premium-website" || item.type === "website" || item.type === "package" && item.sku?.startsWith("website-");
  if (items.length && items.every(website)) return "website_development";
  return items.some(item => website(item) || item.type === "service" || item.type === "custom" || item.type === "package")
    ? "digital_services"
    : "digital_products";
}
export const checkoutBillingCompatible=(items:StoredItem[])=>!items.some((item)=>item.type==="subscription")||Boolean(subscriptionItem(items));
function stripeSubscriptionStatus(status:string,eventType?:string){
  if(eventType==="customer.subscription.deleted")return "cancelled";
  return ({trialing:"trialing",active:"active",past_due:"past_due",paused:"paused",canceled:"cancelled",unpaid:"past_due",incomplete_expired:"expired"} as Record<string,string>)[status]||"incomplete";
}
function revolutSubscriptionStatus(status:string){return ({active:"active",overdue:"past_due",finished:"expired",cancelled:"cancelled",pending:"incomplete"} as Record<string,string>)[status]||"incomplete";}
export const stripePaymentConfirmed=(paymentStatus:string|undefined)=>paymentStatus==="paid";
export function stripeEventModeMatches(secretKey:string|undefined,livemode:boolean|undefined){
  const key=secretKey?.trim()||"";
  if(key.startsWith("sk_live_")||key.startsWith("rk_live_"))return livemode===true;
  if(key.startsWith("sk_test_")||key.startsWith("rk_test_"))return livemode===false;
  return false;
}
async function setWebhookStatus(env:Env,provider:Provider,eventId:string,status:"processed"|"ignored"|"failed",errorCode?:string){
  await env.DB.prepare("UPDATE billing_webhook_events SET status=?,error_code=?,processed_at=? WHERE provider=? AND provider_event_id=?").bind(status,errorCode??null,Date.now(),provider,eventId).run();
}

async function ensureStripeCustomer(env:Env,userId:string,email:string){
  const existing=await env.DB.prepare("SELECT provider_customer_id FROM billing_customers WHERE user_id=? AND provider='stripe'").bind(userId).first<{provider_customer_id:string}>();
  if(existing)return existing.provider_customer_id;
  const response=await fetch("https://api.stripe.com/v1/customers",{method:"POST",redirect:"manual",signal:AbortSignal.timeout(6000),headers:stripeHeaders(env,`avyron-customer-${userId}`),body:stripeForm({email,"metadata[user_id]":userId})});
  if(!response.ok)throw new Error(`stripe_customer_${response.status}`);
  const customer=await response.json() as {id:string};const timestamp=Date.now();
  await env.DB.prepare("INSERT OR IGNORE INTO billing_customers(id,user_id,provider,provider_customer_id,email,created_at,updated_at) VALUES (?,?,'stripe',?,?,?,?)").bind(crypto.randomUUID(),userId,customer.id,email,timestamp,timestamp).run();
  return customer.id;
}
async function allowStripeMethodRedisplay(env:Env,methodId:string,expectedCustomer:string){
  const methodResponse=await fetch(`https://api.stripe.com/v1/payment_methods/${encodeURIComponent(methodId)}`,{headers:stripeHeaders(env)});
  if(!methodResponse.ok)throw new Error("stripe_method_lookup_failed");
  const method=await methodResponse.json() as {customer?:string|null};
  if(method.customer!==expectedCustomer)throw new Error("stripe_method_customer_mismatch");
  const response=await fetch(`https://api.stripe.com/v1/payment_methods/${encodeURIComponent(methodId)}`,{
    method:"POST",headers:stripeHeaders(env,`avyron-redisplay-${methodId}`),body:stripeForm({allow_redisplay:"always"}),
  });
  if(!response.ok)throw new Error("stripe_method_update_failed");
}
async function saveCheckoutStripeMethod(env:Env,userId:string,paymentIntentId:string){
  const customer=await env.DB.prepare("SELECT provider_customer_id FROM billing_customers WHERE user_id=? AND provider='stripe'").bind(userId).first<{provider_customer_id:string}>();
  if(!customer)throw new Error("stripe_customer_missing");
  const response=await fetch(`https://api.stripe.com/v1/payment_intents/${encodeURIComponent(paymentIntentId)}`,{headers:stripeHeaders(env)});
  if(!response.ok)throw new Error("stripe_intent_lookup_failed");
  const intent=await response.json() as {customer?:string|null;payment_method?:string|null};
  if(intent.customer!==customer.provider_customer_id||!intent.payment_method)throw new Error("stripe_intent_customer_mismatch");
  await allowStripeMethodRedisplay(env,intent.payment_method,customer.provider_customer_id);
}
async function ensureRevolutCustomer(env:Env,userId:string,email:string,name?:string|null){
  const existing=await env.DB.prepare("SELECT provider_customer_id FROM billing_customers WHERE user_id=? AND provider='revolut'").bind(userId).first<{provider_customer_id:string}>();
  if(existing)return existing.provider_customer_id;
  const response=await fetch(`${revolutRoot(env)}/customers`,{method:"POST",headers:revolutHeaders(env),body:JSON.stringify({email,...(name?{full_name:name}:{})})});
  if(!response.ok)throw new Error(`revolut_customer_${response.status}`);
  const customer=await response.json() as {id:string};const timestamp=Date.now();
  await env.DB.prepare("INSERT OR IGNORE INTO billing_customers(id,user_id,provider,provider_customer_id,email,created_at,updated_at) VALUES (?,?,'revolut',?,?,?,?)").bind(crypto.randomUUID(),userId,customer.id,email,timestamp,timestamp).run();
  return customer.id;
}

export function stripeCheckoutFields(order:OrderRow,items:StoredItem[],customer:string,save:boolean,appUrl:string,returnToCheckout:boolean,agreement?:Awaited<ReturnType<typeof recurringOrderContext>>,webmetry?:{run:string;lang:"en"|"ro"}){
  const recurring=subscriptionItem(items);
  const fields:Record<string,string|number|boolean|undefined>={mode:recurring?"subscription":"payment",customer,client_reference_id:order.id,"payment_method_types[0]":"card",
    success_url:returnToCheckout ? `${appUrl}/checkout?order=${order.id}&plata=verificare` : `${appUrl}/profil?tab=payments&plata=verificare&order=${order.id}`,
    cancel_url:returnToCheckout ? `${appUrl}/checkout?order=${order.id}` : `${appUrl}/profil?tab=payments&plata=anulata&order=${order.id}`,
    "metadata[order_id]":order.id,"metadata[user_id]":order.user_id,
    ...(recurring?{"subscription_data[metadata][order_id]":order.id,"subscription_data[metadata][user_id]":order.user_id,"subscription_data[metadata][sku]":recurring.sku,"subscription_data[metadata][period]":recurring.period}:save?{"payment_intent_data[setup_future_usage]":"off_session"}:{})};
  if(returnToCheckout && !recurring)fields["payment_intent_data[metadata][checkout_order]"]=order.id;
  if(agreement?.first_charge_at){
    if(agreement.first_charge_at>Date.now()+48*60*60*1000) fields["subscription_data[trial_end]"]=Math.floor(agreement.first_charge_at/1000);
    else { fields["subscription_data[billing_cycle_anchor]"]=Math.floor(agreement.first_charge_at/1000); fields["subscription_data[proration_behavior]"]="none"; }
    fields.payment_method_collection="always";
  }
  const lineAmounts=items.map((item)=>Number(item.lineTotalCents||0));
  const subtotal=lineAmounts.reduce((sum,amount)=>sum+amount,0);
  const allocatedAmounts=items.map((_,index)=>index===items.length-1?order.total_cents-lineAmounts.slice(0,-1).reduce((sum,amount)=>sum+Math.floor((amount/subtotal)*order.total_cents),0):Math.floor((lineAmounts[index]/subtotal)*order.total_cents));
  const checkoutItems=items.length>0&&lineAmounts.every((amount)=>Number.isInteger(amount)&&amount>0)&&allocatedAmounts.every((amount)=>Number.isInteger(amount)&&amount>0)
    ?items.map((item,index)=>({name:item.quantity&&item.quantity>1?`${item.name||item.sku||"Element AVYRON"} × ${item.quantity}`:item.name||item.sku||"Element AVYRON",amount:allocatedAmounts[index]}))
    :[{name:orderDescription(items),amount:order.total_cents}];
  checkoutItems.forEach((item,index)=>{
    const amount=item.amount;
    fields[`line_items[${index}][quantity]`]=1;
    fields[`line_items[${index}][price_data][currency]`]=order.currency.toLowerCase();
    fields[`line_items[${index}][price_data][unit_amount]`]=amount;
    fields[`line_items[${index}][price_data][product_data][name]`]=item.name;
    if(recurring)fields[`line_items[${index}][price_data][recurring][interval]`]=recurring.period==="annual"?"year":"month";
  });
  if(webmetry){
    const base="https://webmetry.avyron.ro"+(webmetry.lang==="en"?"/en":"")+"/report/"+encodeURIComponent(webmetry.run);
    fields.success_url=base+"?checkout=return";
    fields.cancel_url=base+"?checkout=cancel";
    fields.locale=webmetry.lang;
    fields["metadata[sku]"]=items[0].sku;
    if(!recurring)fields["payment_intent_data[metadata][checkout_order]"]=order.id;
  }
  return fields;
}
async function createStripeCheckout(env:Env,order:OrderRow,items:StoredItem[],email:string,save:boolean,appUrl:string,attemptKey:string,returnToCheckout=false,webmetry?:CheckoutContext){
  const recurring=subscriptionItem(items);const customer=await ensureStripeCustomer(env,order.user_id,email);
  const agreement=await recurringOrderContext(env,order.id);
  const fields=stripeCheckoutFields(order,items,customer,save,appUrl,returnToCheckout,agreement,webmetry);
  const response=await fetch("https://api.stripe.com/v1/checkout/sessions",{method:"POST",redirect:"manual",signal:AbortSignal.timeout(10000),headers:stripeHeaders(env,`avyron-checkout-${attemptKey}`),body:stripeForm(fields)});
  if(!response.ok)throw new Error(`stripe_checkout_${response.status}`);const session=await response.json() as {id:string;url?:string;livemode?:boolean};
  if(webmetry&&(session.livemode!==false||!session.id.startsWith("cs_test_")||!session.url||new URL(session.url).origin!=="https://checkout.stripe.com"))throw Error("webmetry_test_checkout_required");
  return {providerId:session.id,url:session.url??null,mode:recurring?"subscription" as const:"payment" as const};
}

async function createRevolutCheckout(env:Env,order:OrderRow,items:StoredItem[],email:string,name:string|null,appUrl:string,attemptKey:string){
  const recurring=subscriptionItem(items);
  if(!recurring){
    const customerId=await ensureRevolutCustomer(env,order.user_id,email,name);
    const response=await fetch(`${revolutRoot(env)}/orders`,{method:"POST",headers:revolutHeaders(env,attemptKey),body:JSON.stringify({amount:order.total_cents,currency:order.currency.toUpperCase(),capture_mode:"automatic",merchant_order_data:{reference:order.id,description:orderDescription(items)},merchant_order_ext_ref:order.id,customer:{id:customerId},redirect_url:`${appUrl}/profil?tab=orders&plata=verificare&order=${order.id}`,metadata:{order_id:order.id,user_id:order.user_id}})});
    if(!response.ok)throw new Error(`revolut_checkout_${response.status}`);const created=await response.json() as {id:string;checkout_url?:string};
    return {providerId:created.id,url:created.checkout_url??null,mode:"payment" as const};
  }
  const mapping=await env.DB.prepare("SELECT provider_variation_id FROM billing_provider_products WHERE sku=? AND provider='revolut' AND period=? AND active=1").bind(recurring.sku,recurring.period).first<{provider_variation_id:string|null}>();
  if(!mapping?.provider_variation_id)throw new Error("revolut_plan_unconfigured");
  const customerId=await ensureRevolutCustomer(env,order.user_id,email,name);
  const response=await fetch(`${revolutRoot(env)}/subscriptions`,{method:"POST",headers:revolutHeaders(env,attemptKey),body:JSON.stringify({plan_variation_id:mapping.provider_variation_id,customer_id:customerId,setup_order_redirect_url:`${appUrl}/profil?tab=subscriptions&plata=verificare&order=${order.id}`,external_reference:order.id})});
  if(!response.ok)throw new Error(`revolut_subscription_${response.status}`);const subscription=await response.json() as {id:string;setup_order_id?:string};
  if(!subscription.setup_order_id)throw new Error("revolut_setup_order_missing");
  const setup=await fetch(`${revolutRoot(env)}/orders/${subscription.setup_order_id}`,{headers:revolutHeaders(env)});if(!setup.ok)throw new Error(`revolut_setup_order_${setup.status}`);
  const setupOrder=await setup.json() as {checkout_url?:string};const timestamp=Date.now();
  await env.DB.prepare("INSERT OR IGNORE INTO billing_subscriptions(id,user_id,order_id,provider,provider_subscription_id,sku,status,period,amount_minor,currency,created_at,updated_at) VALUES (?,?,?,'revolut',?,?,'incomplete',?,?,?,?,?)").bind(crypto.randomUUID(),order.user_id,order.id,subscription.id,recurring.sku,recurring.period,order.total_cents,order.currency,timestamp,timestamp).run();
  return {providerId:subscription.setup_order_id,url:setupOrder.checkout_url??null,mode:"subscription" as const};
}

async function expireCheckoutBeforeReplacement(env:Env,provider:Provider,sessionId:string){
  if(provider!=="stripe")return false;
  try{
    const path=`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`;
    const expired=await fetch(path+"/expire",{method:"POST",headers:stripeHeaders(env),signal:AbortSignal.timeout(10000),redirect: "manual"});
    if(expired.ok)return (JSON.parse(await readTextUpTo(expired,262144)) as {status?:string}).status==="expired";
    const current=await fetch(path,{headers:stripeHeaders(env),signal:AbortSignal.timeout(10000),redirect: "manual"});
    return current.ok&&(JSON.parse(await readTextUpTo(current,262144)) as {status?:string}).status==="expired";
  }catch{return false;}
}

export async function createWebmetryCheckout(c:Context<AppBindings>,orderId:string){
  const result=await createCheckoutForOrder(c,{orderId,provider:"stripe",savePaymentMethod:false},true);
  if(!("url" in result.body)||!result.body.url)return;
  const url=new URL(result.body.url);
  if(url.origin==="https://checkout.stripe.com"&&!url.username&&!url.password&&url.pathname.startsWith("/c/pay/cs_test_"))return url.href;
}
export async function createCheckoutForOrder(c:Context<AppBindings>,input:{orderId:string;provider:Provider;netopiaBilling?:NetopiaBuyer;savePaymentMethod?:boolean;returnToCheckout?:boolean},webmetryRequest=false){
  const userId=c.get("userId");const order=await getOrder(c.env.DB,input.orderId,userId);
  if(!order)return {status:404 as const,body:{error:{code:"unknown_order"}}};
  const webmetry=webmetryRequest&&input.provider==="stripe"?await verifiedCheckout(c.env,order):undefined;
  if(!webmetry&&(webmetryRequest||orderItems(order).some(i=>i.sku?.startsWith("webmetry-"))))return {status:409 as const,body:{error:{code:"webmetry_sales_disabled"}}};
  if(isWebsiteSubscription(order.items_json)&&input.provider!=="stripe")return {status:409 as const,body:{error:{code:"website_subscription_provider_required"}}};
  if(!await websiteOrderAuthorized(c.env,order))return {status:409 as const,body:{error:{code:"website_context_and_terms_required"}}};
  if(order.requires_manual_quote||order.total_cents<=0)return {status:409 as const,body:{error:{code:"manual_quote_required"}}};
  if(!checkoutBillingCompatible(orderItems(order)))return {status:409 as const,body:{error:{code:"mixed_billing_requires_separate_orders"}}};
  if(order.status==="cancelled")return {status:409 as const,body:{error:{code:"order_cancelled"}}};
  if(!await recurringOrderAuthorized(c.env,order.id,userId))return {status:409 as const,body:{error:{code:"recurring_agreement_requires_review"}}};
  const nativeAgreement=await recurringOrderContext(c.env,order.id);
  if(nativeAgreement&&await c.env.DB.prepare("SELECT 1 FROM billing_subscriptions WHERE order_id=? AND status NOT IN('cancelled','expired')").bind(order.id).first())return {status:409 as const,body:{error:{code:"recurring_already_authorized"}}};
  if(nativeAgreement&&input.provider!=="stripe")return {status:409 as const,body:{error:{code:"recurring_stripe_required"}}};
  if(order.status==="paid")return {status:409 as const,body:{error:{code:"order_already_paid"}}};
  const firstItem=orderItems(order)[0];
  if (input.provider === "netopia" && !["requested","quoted","accepted"].includes(order.status))
    return {status:409 as const,body:{error:{code:"order_not_payable"}}};
  if (input.provider === "netopia" && (order.currency !== "RON" || orderItems(order).some(i => i.type === "subscription" || i.period === "annual" || i.period === "monthly") || input.savePaymentMethod))
    return {status:409 as const,body:{error:{code:"netopia_one_time_ron_only"}}};
  if(firstItem?.type==="avy_credits"){
    const offer=await c.env.DB.prepare(`SELECT 1 FROM avy_credit_orders o JOIN avy_credit_catalog p ON p.catalog_id=o.pack_id WHERE o.order_id=? AND p.ready=1 AND p.units=o.units AND p.base_price_minor=o.price_minor AND p.base_price_minor=? AND p.invoice_provider IS ? AND p.vat_basis_points IS ? AND p.accounting_code IS ? AND p.sku=?`).bind(order.id,order.total_cents,firstItem.invoiceProvider??null,firstItem.vatBasisPoints??null,firstItem.accountingCode??null,firstItem.sku??"").first();
    if(!offer)return {status:409 as const,body:{error:{code:"credit_offer_changed",message:"Condițiile pachetului s-au schimbat. Verifică oferta din portofel."}}};
  }
  if(!providerCapabilities(c.env)[input.provider].enabled)return {status:503 as const,body:{error:{code:"provider_unconfigured",provider:input.provider}}};
  if(input.provider==="stripe"){
    const identity=await checkStripeAccount(c.env);
    if(!identity.ok)return {status:503 as const,body:{error:{code:identity.code,provider:"stripe"}}};
    if(!await stripeCheckoutOpen(c.env))return {status:409 as const,body:{error:{code:"stripe_checkout_paused",message:"Plățile noi prin Stripe sunt suspendate temporar."}}};
    if(!identity.chargesEnabled)return {status:503 as const,body:{error:{code:"stripe_charges_disabled",provider:"stripe"}}};
  }
  const otherProvider=await c.env.DB.prepare("SELECT provider FROM billing_checkout_sessions WHERE order_id=? AND provider<>? AND status IN ('created','pending') AND (provider='netopia' OR ?='netopia' OR created_at>?) LIMIT 1").bind(order.id,input.provider,input.provider,Date.now()-24*60*60*1000).first<{provider:string}>();
  if(otherProvider)return {status:409 as const,body:{error:{code:"checkout_already_active",provider:otherProvider.provider}}};
  const pending=await c.env.DB.prepare("SELECT id FROM billing_checkout_sessions WHERE order_id=? AND provider=? AND status='pending' LIMIT 1").bind(order.id,input.provider).first();
  if(pending)return {status:409 as const,body:{error:{code:"payment_pending",provider:input.provider}}};
  const existing=await c.env.DB.prepare("SELECT provider_session_id,checkout_url,mode,amount_minor,currency,save_payment_method,created_at FROM billing_checkout_sessions WHERE order_id=? AND provider=? AND status='created' ORDER BY created_at DESC LIMIT 1").bind(order.id,input.provider).first<{provider_session_id:string;checkout_url:string|null;mode:"payment"|"subscription";amount_minor:number;currency:string;save_payment_method:number;created_at:number}>();
  if(existing?.checkout_url&&existing.amount_minor===order.total_cents&&existing.currency===order.currency&&Date.now()-existing.created_at<23*60*60*1000){
    if(input.provider==="stripe"&&existing.mode==="payment"&&Boolean(existing.save_payment_method)!==Boolean(input.savePaymentMethod))return {status:409 as const,body:{error:{code:"checkout_preference_locked",provider:input.provider}}};
    return {status:200 as const,body:{orderId:order.id,provider:input.provider,mode:existing.mode,url:existing.checkout_url,amountMinor:order.total_cents,currency:order.currency}};
  }
  if(existing&&!await expireCheckoutBeforeReplacement(c.env,input.provider,existing.provider_session_id))return {status:409 as const,body:{error:{code:"checkout_verification_required",provider:input.provider}}};
  if(existing)await c.env.DB.prepare("UPDATE billing_checkout_sessions SET status='expired',updated_at=? WHERE provider=? AND provider_session_id=? AND status='created'").bind(Date.now(),input.provider,existing.provider_session_id).run();
  const user=await c.env.DB.prepare("SELECT u.email,COALESCE(p.company_name,p.display_name,u.email) AS name FROM users u LEFT JOIN profiles p ON p.id=u.id WHERE u.id=?").bind(userId).first<{email:string;name:string|null}>();
  if(!user?.email)return {status:409 as const,body:{error:{code:"billing_identity_missing"}}};
  const guest = userId.startsWith("guest-");
  const profile = guest ? await c.env.DB.prepare("SELECT invoice_email FROM billing_profiles WHERE user_id=?").bind(userId).first<{invoice_email:string}>() : null;
  if (guest && !profile?.invoice_email) return {status:409 as const,body:{error:{code:"billing_identity_missing"}}};
  const origin=c.req.header("Origin");
  const appUrl=(guest || input.returnToCheckout) && origin && ["https://avyron.ro","https://www.avyron.ro","https://app.avyron.ro"].includes(origin) ? origin : (c.env.APP_URL||"https://avyron.ro").replace(/\/+$/,"");const items=orderItems(order);
  if (input.provider === "netopia" && !input.netopiaBilling) return {status:400 as const,body:{error:{code:"billing_identity_missing"}}};
  await c.env.DB.prepare("INSERT OR IGNORE INTO checkout_tenders(order_id,tender) VALUES(?,'card')").bind(order.id).run();
  if (!await c.env.DB.prepare("SELECT 1 FROM checkout_tenders WHERE order_id=? AND tender='card'").bind(order.id).first()) return {status:409 as const,body:{error:{code:"order_already_paid"}}};
  // Claim the processor before either remote API can create a payment session.
  // An ambiguous start remains bound to that processor until it is reconciled.
  const claim = await c.env.DB.prepare(`INSERT INTO checkout_card_processors(order_id,card_provider,claimed_at) VALUES(?,?,?)
    ON CONFLICT(order_id) DO UPDATE SET card_provider=excluded.card_provider,claimed_at=excluded.claimed_at WHERE (card_provider=excluded.card_provider OR
      (EXISTS(SELECT 1 FROM billing_checkout_sessions WHERE order_id=? AND provider=card_provider AND updated_at>=checkout_card_processors.claimed_at AND checkout_card_processors.claimed_at<excluded.claimed_at-60000)
       AND NOT EXISTS(SELECT 1 FROM billing_checkout_sessions WHERE order_id=? AND provider=card_provider AND status IN('created','pending','paid'))))`)
    .bind(order.id,input.provider,Date.now(),order.id,order.id).run();
  if (!claim.meta.changes) return {status:409 as const,body:{error:{code:"checkout_already_active"}}};
  if (input.provider === "netopia") {
    const attempt = crypto.randomUUID(), now = Date.now();
    const reserved = await c.env.DB.prepare(`INSERT INTO billing_checkout_sessions
      (id,user_id,order_id,provider,provider_session_id,mode,status,amount_minor,currency,created_at,updated_at)
      SELECT ?,?,?,'netopia',?,'payment','pending',?,?,?,? WHERE NOT EXISTS(
      SELECT 1 FROM billing_checkout_sessions WHERE order_id=? AND status IN ('created','pending','paid'))`)
      .bind(attempt,userId,order.id,attempt,order.total_cents,order.currency,now,now,order.id).run();
    if (!reserved.meta.changes) return {status:409 as const,body:{error:{code:"payment_pending"}}};
    try {
      const session = await startNetopia(c.env,{attempt,orderId:order.id,amount:order.total_cents,
        description:orderDescription(items),email:profile?.invoice_email || user.email,buyer:input.netopiaBilling!,appUrl});
      await c.env.DB.batch([
        c.env.DB.prepare("UPDATE billing_checkout_sessions SET provider_session_id=?,checkout_url=?,status='created',updated_at=? WHERE id=? AND status='pending'").bind(session.id,session.url,Date.now(),attempt),
        c.env.DB.prepare("UPDATE commerce_orders SET status='accepted',updated_at=? WHERE id=? AND status IN('requested','quoted')").bind(Date.now(),order.id),
      ]);
      return {status:201 as const,body:{orderId:order.id,provider:input.provider,mode:"payment",url:session.url,amountMinor:order.total_cents,currency:order.currency}};
    } catch (error) {
      if (error instanceof Error && error.message === "netopia_authorization_rejected")
        await c.env.DB.prepare("UPDATE billing_checkout_sessions SET status='failed',updated_at=? WHERE id=? AND status='pending'").bind(Date.now(),attempt).run();
      return {status:502 as const,body:{error:{code:"checkout_provider_failed",provider:input.provider}}};
    }
  }
  let checkout:{providerId:string;url:string|null;mode:"payment"|"subscription"};
  const attemptKey=existing?`${order.id}-${existing.created_at}`:order.id;
  try{checkout=input.provider==="stripe"?await createStripeCheckout(c.env,order,items,profile?.invoice_email || user.email,input.savePaymentMethod===true,appUrl,attemptKey,guest || input.returnToCheckout,webmetry):await createRevolutCheckout(c.env,order,items,user.email,user.name,appUrl,attemptKey);}catch(error){const code=error instanceof Error?error.message:"provider_error";const safeCode=code==="revolut_plan_unconfigured"?code:"checkout_provider_failed";return {status:(code==="revolut_plan_unconfigured"?409:502) as 409|502,body:{error:{code:safeCode,provider:input.provider}}};}
  if(existing?.provider_session_id===checkout.providerId)return {status:409 as const,body:{error:{code:"checkout_expired_at_provider",provider:input.provider}}};
  const timestamp=Date.now();try{await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO billing_checkout_sessions(id,user_id,order_id,provider,provider_session_id,mode,status,amount_minor,currency,checkout_url,save_payment_method,created_at,updated_at) VALUES (?,?,?,?,?,?,'created',?,?,?,?,?,?)").bind(crypto.randomUUID(),userId,order.id,input.provider,checkout.providerId,checkout.mode,order.total_cents,order.currency,checkout.url,input.savePaymentMethod===false?0:1,timestamp,timestamp),
    c.env.DB.prepare("UPDATE commerce_orders SET status='accepted',updated_at=? WHERE id=? AND status IN ('requested','quoted','accepted')").bind(timestamp,order.id),
  ]);}catch(error){
    const concurrent=await c.env.DB.prepare("SELECT checkout_url,mode FROM billing_checkout_sessions WHERE provider=? AND provider_session_id=? AND order_id=?").bind(input.provider,checkout.providerId,order.id).first<{checkout_url:string|null;mode:"payment"|"subscription"}>();
    if(concurrent?.checkout_url)return {status:200 as const,body:{orderId:order.id,provider:input.provider,mode:concurrent.mode,url:concurrent.checkout_url,amountMinor:order.total_cents,currency:order.currency}};
    const active=await c.env.DB.prepare("SELECT provider FROM billing_checkout_sessions WHERE order_id=? AND status IN('created','pending') LIMIT 1").bind(order.id).first<{provider:string}>();
    if(active)return {status:409 as const,body:{error:{code:"checkout_already_active",provider:active.provider}}};
    throw error;
  }
  return {status:201 as const,body:{orderId:order.id,provider:input.provider,mode:checkout.mode,url:checkout.url,amountMinor:order.total_cents,currency:order.currency}};
}

billingRouter.get("/api/billing/config",(c)=>{
  const providers=providerCapabilities(c.env);
  return c.json({providers,preferred:providers.stripe.enabled?"stripe":providers.revolut.enabled?"revolut":null});
});
billingRouter.post(guestRoot + "/pay", async c=>{
 const parsed=checkoutSchema.safeParse(await c.req.json().catch(()=>null));
 if(!parsed.success || parsed.data.provider!=="stripe" || !c.get("userId")?.startsWith("guest-")) return c.json({error:{code:"invalid_request"}},400);
 const result=await createCheckoutForOrder(c,{...parsed.data,savePaymentMethod:false}); return c.json(result.body,result.status);
});

billingRouter.post("/api/billing/checkout",async(c)=>{const parsed=checkoutSchema.safeParse(await c.req.json().catch(()=>null));if(!parsed.success)return c.json({error:{code:"invalid_request"}},400);const result=await createCheckoutForOrder(c,parsed.data);return c.json(result.body,result.status);});

billingRouter.get("/api/billing/recurring",async c=>c.json(await listClientRecurring(c.env,c.get("userId"),providerCapabilities(c.env).stripe.enabled)));
billingRouter.post("/api/billing/recurring/:id/checkout",async c=>{
  const parsed=z.object({revision:z.number().int().positive(),quoteHash:z.string().regex(/^[a-f0-9]{64}$/),confirmed:z.literal(true)}).strict().safeParse(await c.req.json().catch(()=>null));
  if(!parsed.success)return c.json({error:{code:"recurring_confirmation_required"}},400);
  if(!providerCapabilities(c.env).stripe.enabled)return c.json({error:{code:"provider_unconfigured",provider:"stripe"}},503);
  const prepared=await prepareNativeRecurring(c,c.req.param("id"),parsed.data.revision,parsed.data.quoteHash);
  if("error" in prepared)return c.json({error:{code:prepared.error}},prepared.status);
  const result=await createCheckoutForOrder(c,{orderId:prepared.orderId,provider:"stripe",savePaymentMethod:true});if(result.status>=400)await releaseUnstartedRecurring(c.env,prepared.orderId);return c.json(result.body,result.status);
});

billingRouter.get("/api/billing/payment-methods",async(c)=>c.json(await listAccountPaymentMethods(c.env,c.get("userId"))));

billingRouter.get("/api/billing/account",async(c)=>{
  const userId=c.get("userId");
  try{const [profile,methods,subscriptions,invoices,revolutPlans]=await Promise.all([
    c.env.DB.prepare("SELECT entity_type,legal_name,tax_id,registration_number,address,city,county,country_code,invoice_email,automatic_charging,default_provider FROM billing_profiles WHERE user_id=?").bind(userId).first(),
    c.env.DB.prepare("SELECT id,provider,type,brand,last4,expiry_month,expiry_year,is_default,status FROM billing_payment_methods WHERE user_id=? AND status='active' ORDER BY is_default DESC,created_at DESC").bind(userId).all(),
    c.env.DB.prepare("SELECT id,order_id,provider,sku,status,period,amount_minor,currency,current_period_start,current_period_end,cancel_at_period_end,created_at FROM billing_subscriptions WHERE user_id=? ORDER BY created_at DESC").bind(userId).all(),
    c.env.DB.prepare("SELECT id,order_id,provider,series,number,status,currency,total_minor,document_url,issued_at,created_at FROM billing_invoices WHERE user_id=? ORDER BY created_at DESC").bind(userId).all(),
    c.env.DB.prepare("SELECT sku,period FROM billing_provider_products WHERE provider='revolut' AND active=1 AND provider_variation_id IS NOT NULL").all<{sku:string;period:string}>(),
  ]);return c.json({profile,methods:methods.results,subscriptions:subscriptions.results,invoices:invoices.results,revolutPlans:revolutPlans.results,providers:providerCapabilities(c.env)});}catch(error){if(/no such table: billing_/i.test(String(error)))return c.json({error:{code:"billing_migration_pending"}},503);throw error;}
});

billingRouter.put("/api/billing/profile",async(c)=>{
  const parsed=profileSchema.safeParse(await c.req.json().catch(()=>null));if(!parsed.success)return c.json({error:{code:"invalid_billing_profile"}},400);
  const value=parsed.data,timestamp=Date.now();
  await c.env.DB.prepare(`INSERT INTO billing_profiles(user_id,entity_type,legal_name,tax_id,registration_number,address,city,county,country_code,invoice_email,automatic_charging,default_provider,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET entity_type=excluded.entity_type,legal_name=excluded.legal_name,tax_id=excluded.tax_id,registration_number=excluded.registration_number,address=excluded.address,city=excluded.city,county=excluded.county,country_code=excluded.country_code,invoice_email=excluded.invoice_email,automatic_charging=excluded.automatic_charging,default_provider=excluded.default_provider,updated_at=excluded.updated_at`)
    .bind(c.get("userId"),value.entityType??null,value.legalName??null,value.taxId??null,value.registrationNumber??null,value.address??null,value.city??null,value.county??null,value.countryCode,value.invoiceEmail??null,value.automaticCharging?1:0,value.defaultProvider??null,timestamp,timestamp).run();
  return c.json({ok:true});
});

billingRouter.post("/api/billing/payment-methods/setup",async(c)=>{
  const body=await c.req.json().catch(()=>({})) as {provider?:unknown};
  if(body.provider!=="stripe")return c.json({error:{code:"setup_requires_supported_provider"}},409);
  if(!providerCapabilities(c.env).stripe.enabled)return c.json({error:{code:"provider_unconfigured",provider:"stripe"}},503);
  const identity=await checkStripeAccount(c.env);if(!identity.ok)return c.json({error:{code:identity.code,provider:"stripe"}},503);
  const userId=c.get("userId"),user=await c.env.DB.prepare("SELECT email FROM users WHERE id=?").bind(userId).first<{email:string}>();
  if(!user)return c.json({error:{code:"billing_identity_missing"}},409);
  const rate=await checkRateLimit(c.env.DB,[{key:`billing-card-setup:${c.get("userId")}`,limit:12,windowSec:3600}]);if(!rate.ok)return c.json({error:{code:"rate_limited"}},429);
  const customer=await ensureStripeCustomer(c.env,userId,user.email),appUrl=(c.env.APP_URL||"https://avyron.ro").replace(/\/+$/,"");
  const response=await fetch("https://api.stripe.com/v1/checkout/sessions",{method:"POST",headers:stripeHeaders(c.env),body:stripeForm({mode:"setup",customer,success_url:`${appUrl}/profil?tab=payments&billingView=settings&metoda=salvata`,cancel_url:`${appUrl}/profil?tab=payments&billingView=settings&metoda=anulata`,"payment_method_types[0]":"card","metadata[user_id]":userId})});
  if(!response.ok)return c.json({error:{code:"setup_provider_failed"}},502);
  const session=await response.json() as {id?:string;url?:string};
  if(!session.id||!session.url)return c.json({error:{code:"setup_provider_invalid_response"}},502);
  const timestamp=Date.now();
  await c.env.DB.prepare("INSERT INTO billing_method_setup_sessions(id,user_id,provider,provider_session_id,provider_customer_id,status,consented_at,updated_at) VALUES (?,?,'stripe',?,?,'created',?,?)")
    .bind(crypto.randomUUID(),userId,session.id,customer,timestamp,timestamp).run();
  return c.json({url:session.url},201);
});

billingRouter.post("/api/billing/portal",async(c)=>{
  if(!providerCapabilities(c.env).stripe.enabled)return c.json({error:{code:"provider_unconfigured",provider:"stripe"}},503);
  const identity=await checkStripeAccount(c.env);if(!identity.ok)return c.json({error:{code:identity.code,provider:"stripe"}},503);
  const customer=await c.env.DB.prepare("SELECT provider_customer_id FROM billing_customers WHERE user_id=? AND provider='stripe'").bind(c.get("userId")).first<{provider_customer_id:string}>();
  if(!customer)return c.json({error:{code:"stripe_customer_missing"}},404);const appUrl=(c.env.APP_URL||"https://avyron.ro").replace(/\/+$/,"");
  let configuration:string;
  try{configuration=await clientPortalConfiguration(c.env,`${appUrl}/profil?tab=payments`);}catch{return c.json({error:{code:"portal_configuration_required",message:"Portalul Stripe necesită verificarea configurației de carduri și anulare. Poți folosi în continuare oprirea reînnoirii din abonament."}},409);}
  const response=await fetch("https://api.stripe.com/v1/billing_portal/sessions",{method:"POST",headers:stripeHeaders(c.env),body:stripeForm({customer:customer.provider_customer_id,configuration,return_url:`${appUrl}/profil?tab=payments&billingView=settings`})});
  if(!response.ok)return c.json({error:{code:"portal_provider_failed"}},502);const session=await response.json() as {url?:string};return c.json({url:session.url??null},201);
});

export async function recordPaidOrder(env:Env,input:{provider:Provider;providerReference:string;order:OrderRow;subscriptionId?:string|null}){
  const timestamp=Date.now();if(input.order.status==="paid")return {replay:true,invoiced:false};
  const items=orderItems(input.order),recurring=subscriptionItem(items),referenceColumn=input.provider==="stripe"?"stripe_reference":input.provider==="netopia"?"netopia_reference":"revolut_reference";
  const websiteContext=isWebsiteSubscription(input.order.items_json)?await websiteOrderContext(env,input.order.id):null;
  const nativeContext=await recurringOrderContext(env,input.order.id);
  if(isWebsiteSubscription(input.order.items_json)&&!websiteContext)throw new Error("website_order_assignment_missing");
  const statements=[
    env.DB.prepare("INSERT INTO billing_order_fulfillments(order_id,provider,provider_reference,created_at) VALUES (?,?,?,?)").bind(input.order.id,input.provider,input.providerReference,timestamp),
    env.DB.prepare("UPDATE commerce_orders SET status='paid',updated_at=? WHERE id=? AND status!='paid'").bind(timestamp,input.order.id),
    env.DB.prepare(`INSERT INTO financial_revenues(id,client_id,project_id,revenue_type,service_name,status,currency,gross_amount_minor,amount_ron_minor,payment_date,payment_processor,payment_method,${referenceColumn},notes,source,created_at,updated_at) VALUES (?,?,?,?,?,'paid',?,?,?,?,?,'card',?,'Plată confirmată de webhook','system_generated',?,?)`)
      .bind(crypto.randomUUID(),websiteContext?.client_id||nativeContext?.client_id||null,websiteContext?.project_id||nativeContext?.project_id||null,orderRevenueType(items),orderDescription(items),input.order.currency,input.order.total_cents,input.order.currency.toUpperCase()==="RON"?input.order.total_cents:null,timestamp,input.provider,input.providerReference,timestamp,timestamp),
    env.DB.prepare("UPDATE billing_checkout_sessions SET status='paid',updated_at=? WHERE order_id=? AND provider=? AND status!='paid' AND (provider<>'netopia' OR provider_session_id=?)").bind(timestamp,input.order.id,input.provider,input.providerReference),
  ];
  if(input.subscriptionId&&recurring&&input.provider==="stripe")statements.push(env.DB.prepare("INSERT OR IGNORE INTO billing_subscriptions(id,user_id,order_id,provider,provider_subscription_id,sku,status,period,amount_minor,currency,created_at,updated_at) VALUES (?,?,?,'stripe',?,?,'active',?,?,?,?,?)").bind(crypto.randomUUID(),input.order.user_id,input.order.id,input.subscriptionId,recurring.sku,recurring.period,input.order.total_cents,input.order.currency,timestamp,timestamp));
  const legacy=items[0];
  if(items.length===1&&(legacy?.kind==="plan"||legacy?.kind==="item")&&legacy.id)statements.push(legacy.kind==="plan"
    ?env.DB.prepare("INSERT OR IGNORE INTO product_entitlements(id,user_id,slug,plan,source,order_id,granted_at,expires_at) VALUES (?,?,NULL,?,'purchase',?,?,?)").bind(crypto.randomUUID(),input.order.user_id,legacy.id,input.order.id,timestamp,timestamp+365*86400000)
    :env.DB.prepare("INSERT OR IGNORE INTO product_entitlements(id,user_id,slug,plan,source,order_id,granted_at,expires_at) VALUES (?,?,?,NULL,'purchase',?,?,NULL)").bind(crypto.randomUUID(),input.order.user_id,legacy.id,input.order.id,timestamp));
  for(const item of items)if(item.type==="product"&&item.productSlug&&item.sku!=="custom-request")statements.push(env.DB.prepare("INSERT OR IGNORE INTO product_entitlements(id,user_id,slug,plan,source,order_id,granted_at,expires_at) VALUES (?,?,?,NULL,'purchase',?,?,NULL)").bind(crypto.randomUUID(),input.order.user_id,item.productSlug,input.order.id,timestamp));
  try{await env.DB.batch(statements);}catch(error){
    const fulfilled=await env.DB.prepare("SELECT order_id FROM billing_order_fulfillments WHERE order_id=?").bind(input.order.id).first();
    const current=await getOrder(env.DB,input.order.id);
    if(fulfilled&&current?.status==="paid")return {replay:true,invoiced:false};
    throw error;
  }
  const invoiced=await syncOblioInvoiceForOrder(env,input.order);
  return {replay:false,invoiced};
}

async function editorOrder(env: Env, id: string): Promise<OrderRow | null> {
  if (!id.startsWith("studio:")) {
    return env.DB.prepare(`SELECT o.id,o.user_id,o.items_json,o.total_cents,o.currency,o.requires_manual_quote,s.status,o.promotion_code
      FROM commerce_orders o JOIN checkout_invoice_sources s ON s.id=o.id WHERE o.id=?`).bind(id).first<OrderRow>();
  }
  const row = await env.DB.prepare(
    `SELECT g.product_name,g.sku,g.amount,g.accounting_code,g.vat_basis_points,g.billing_json,g.email,g.paid_at,g.revoked_at,
 r.stripe_reference,r.invoice_number FROM guest_digital_orders g LEFT JOIN financial_revenues r ON r.id='guest-'||g.id WHERE g.id=?`,
  )
    .bind(id.slice(7))
    .first<{
      product_name: string;
      sku: string;
      amount: number;
      accounting_code: string;
      vat_basis_points: number;
      billing_json: string | null;
      email: string | null;
      paid_at: number | null;
      revoked_at: number | null;
      stripe_reference: string | null;
      invoice_number: string | null;
    }>();
  if (!row) return null;
  const billing = JSON.parse(row.billing_json || "{}") as {
    name?: string;
    address?: Record<string, string>;
    tax_ids?: { value: string }[];
  };
  return {
    id,
    user_id: "",
    status: row.revoked_at ? "cancelled" : row.paid_at ? "paid" : "requested",
    currency: "RON",
    requires_manual_quote: 0,
    promotion_code: null,
    total_cents: row.amount,
    items_json: JSON.stringify([
      {
        name: row.product_name,
        sku: row.sku,
        accountingCode: row.accounting_code,
        invoiceProvider: "manual",
        quantity: 1,
        vatBasisPoints: row.vat_basis_points,
        lineTotalCents: row.amount,
      },
    ]),
    studio: {
      buyer: {
        name: billing.name || "",
        address: ["line1", "line2", "city", "state", "postal_code", "country"]
          .map((k) => billing.address?.[k])
          .filter(Boolean)
          .join(", "),
        taxId: billing.tax_ids?.[0]?.value || "",
        email: row.email || "",
      },
      reference: row.stripe_reference,
      paid: row.paid_at,
      invoiceNumber: row.invoice_number,
    },
  };
}

async function invoicePrerequisites(env: Env, order: OrderRow) {
  const prior = await env.DB.prepare(
    "SELECT status FROM billing_invoices WHERE order_id=? AND provider='oblio'",
  )
    .bind(order.id)
    .first<{ status: string }>();

  const otherInvoice = await env.DB.prepare(
    "SELECT 1 FROM billing_invoices WHERE order_id=? AND provider!='oblio' AND status='issued' LIMIT 1",
  )
    .bind(order.id)
    .first();
  const revenueInvoice =
    order.studio?.invoiceNumber ||
    (await env.DB.prepare(
      "SELECT 1 FROM financial_revenues revenue WHERE EXISTS (SELECT 1 FROM billing_order_fulfillments fulfillment WHERE fulfillment.order_id=? AND ((fulfillment.provider='stripe' AND fulfillment.provider_reference=revenue.stripe_reference) OR (fulfillment.provider='revolut' AND fulfillment.provider_reference=revenue.revolut_reference) OR (fulfillment.provider='netopia' AND fulfillment.provider_reference=revenue.netopia_reference))) AND invoice_number IS NOT NULL AND invoice_number!='' AND archived_at IS NULL LIMIT 1",
    )
      .bind(order.id)
      .first());
  const timestamp = Date.now(),
    items = orderItems(order);
  const fulfillment =
    order.studio?.reference && order.studio.paid
      ? {
          provider_reference: order.studio.reference,
          created_at: order.studio.paid,
        }
      : await env.DB.prepare(
          "SELECT provider_reference,created_at FROM billing_order_fulfillments WHERE order_id=?",
        )
          .bind(order.id)
          .first<{ provider_reference: string; created_at: number }>();
  const identity = await env.DB.prepare(
    "SELECT COALESCE(bp.invoice_email,u.email) AS email,COALESCE(bp.legal_name,p.company_name,p.display_name,u.email) AS name,COALESCE(bp.tax_id,p.cui) AS tax_id,COALESCE(bp.address,p.address) AS address,COALESCE(bp.entity_type,p.entity_type,'individual') AS entity_type FROM users u LEFT JOIN profiles p ON p.id=u.id LEFT JOIN billing_profiles bp ON bp.user_id=u.id WHERE u.id=?",
  )
    .bind(order.user_id)
    .first<{
      email: string;
      name: string;
      tax_id: string | null;
      address: string | null;
      entity_type: string;
    }>();
  const websiteInvoiceContext = isWebsiteSubscription(order.items_json)
    ? await websiteOrderContext(env, order.id)
    : null;
  const nativeInvoiceContext = await recurringOrderContext(env, order.id);
  const checkoutBuyer = await env.DB.prepare(
    "SELECT name,email,tax_id AS taxId,address FROM checkout_order_contacts WHERE order_id=?",
  )
    .bind(order.id)
    .first<{
      name: string;
      email: string;
      taxId: string | null;
      address: string;
    }>();
  const acceptedBuyer = nativeInvoiceContext
    ? (
        JSON.parse(nativeInvoiceContext.snapshot_json) as {
          buyer: {
            name: string;
            email: string;
            taxId: string | null;
            address: string;
          };
        }
      ).buyer
    : websiteInvoiceContext
      ? (JSON.parse(websiteInvoiceContext.buyer_snapshot_json) as {
          name: string;
          email: string;
          taxId: string | null;
          address: string;
        })
      : order.studio?.buyer || checkoutBuyer;
  const lines = items.flatMap((item) => {
    const quantity = item.quantity || 1;
    const total = item.lineTotalCents ?? (item.unitPriceCents != null ? item.unitPriceCents * quantity : order.total_cents);
    const unitPriceMinor = Math.floor(total / quantity);
    const remainder = total % quantity;
    const line = { name: item.name || item.sku || item.id || "Serviciu AVYRON", code: item.accountingCode || item.sku || item.id,
      unitLabel: item.unitLabel, vatBasisPoints: item.vatBasisPoints, unitPriceMinor, quantity: quantity - remainder };
    // Oblio accepts unit prices. Split the final cents between units to retain the exact approved line total.
    return remainder ? [line, {...line, unitPriceMinor:unitPriceMinor + 1,quantity:remainder}] : [line];
  });
  const grossMinor = lines.reduce(
    (sum, line) => sum + line.unitPriceMinor * line.quantity,
    0,
  );
  const [config, edit] = await Promise.all([
    readOperations(env),
    readInvoiceDraft(env, order.id),
  ]);
  const options = edit.draft || config.settings;
  const invoiceInput = {
    orderId: order.id,
    language: options.language,
    mentions: options.mentions,
    emailDocument: options.email,
    buyer: edit.draft?.buyer ||
      acceptedBuyer || {
        name: identity?.name || identity?.email || "Client AVYRON",
        email: identity?.email,
        taxId: identity?.tax_id,
        address: identity?.address,
      },
    lines,
    discountMinor: Math.max(0, grossMinor - order.total_cents),
    discountLabel: order.promotion_code
      ? `Reducere ${order.promotion_code}`
      : "Reducere aplicată",
    currency: order.currency,
    issuedAt: timestamp,
    ...(fulfillment
      ? {
          payment: {
            reference: fulfillment.provider_reference,
            amountMinor: order.total_cents,
            capturedAt: fulfillment.created_at,
          },
        }
      : {}),
  };
  return {
    prior,
    otherInvoice,
    revenueInvoice,
    timestamp,
    items,
    fulfillment,
    identity,
    acceptedBuyer,
    lines,
    grossMinor,
    invoiceInput,
    config,
    edit,
  };
}

type InvoiceApproval = { revision: number; settingsRevision: number };
async function syncOblioInvoiceForOrder(
  env: Env,
  order: OrderRow,
  approval?: InvoiceApproval,
) {
  const {
    prior,
    otherInvoice,
    revenueInvoice,
    timestamp,
    items,
    fulfillment,
    identity,
    acceptedBuyer,
    grossMinor,
    invoiceInput,
    config,
    edit,
  } = await invoicePrerequisites(env, order);
  if (prior?.status === "issued") return true;
  let invoice:
    | Awaited<ReturnType<typeof issueOblioInvoice>>
    | {
        issued: false;
        reason:
          | "manual_invoice_exists"
          | "manual_invoice_required"
          | "invoice_amount_mismatch"
          | "billing_identity_incomplete"
          | "payment_confirmation_required"
          | "staff_review_required";
      };
  if (!approval && items.some((item) => item.invoiceProvider === "manual"))
    invoice = { issued: false, reason: "manual_invoice_required" };
  else if (otherInvoice || revenueInvoice)
    invoice = { issued: false, reason: "manual_invoice_exists" };
  else if (grossMinor < order.total_cents)
    invoice = { issued: false, reason: "invoice_amount_mismatch" };
  else if (config.settings.review && !approval)
    invoice = { issued: false, reason: "staff_review_required" };
  else if (
    providerCapabilities(env).oblio.enabled &&
    !fulfillment &&
    !(
      approval &&
      (await env.DB.prepare(
        "SELECT 1 FROM checkout_credit_payments WHERE order_id=?",
      )
        .bind(order.id)
        .first())
    )
  )
    invoice = { issued: false, reason: "payment_confirmation_required" };
  else if (
    providerCapabilities(env).oblio.enabled &&
    (!invoiceInput.buyer.name?.trim() ||
      invoiceInput.buyer.name.includes("@") ||
      !invoiceInput.buyer.address?.trim() ||
      !invoiceInput.buyer.email?.trim() ||
      (!acceptedBuyer &&
        identity?.entity_type !== "individual" &&
        !invoiceInput.buyer.taxId?.trim()))
  )
    invoice = { issued: false, reason: "billing_identity_incomplete" };
  else if (!providerCapabilities(env).oblio.enabled)
    invoice = await issueOblioInvoice(env, invoiceInput);
  else {
    const expected = approval || {
      revision: edit.revision,
      settingsRevision: config.revision,
    };
    if (
      approval &&
      invoiceInput.emailDocument &&
      env.OBLIO_SEND_EMAIL_ENABLED !== "true"
    )
      return false;
    if (
      expected.revision !== edit.revision ||
      expected.settingsRevision !== config.revision
    )
      return false;
    const claim = await env.DB.prepare(
      `INSERT OR IGNORE INTO checkout_invoice_submissions(order_id,payload,state,email_requested,created_at)
      SELECT ?,?,'submitting',?,? WHERE (SELECT revision FROM checkout_operations WHERE id=1)=? AND COALESCE((SELECT revision FROM checkout_invoice_drafts WHERE order_id=?),0)=?
      AND NOT EXISTS(SELECT 1 FROM billing_invoices WHERE order_id=? AND status='issued')
      AND EXISTS(SELECT 1 FROM checkout_invoice_sources WHERE id=? AND status='paid')`,
    )
      .bind(
        order.id,
        JSON.stringify(invoiceInput),
        +(
          invoiceInput.emailDocument && env.OBLIO_SEND_EMAIL_ENABLED === "true"
        ),
        timestamp,
        config.revision,
        order.id,
        edit.revision,
        order.id,
        order.id,
      )
      .run();
    if (!claim.meta.changes) return false;
    try {
      invoice = await issueOblioInvoice(env, invoiceInput);
    } catch {
      invoice = { issued: false, reason: "invoice_failed" };
    }
    if (!invoice.issued) {
      if (invoice.reason === "invoice_failed")
        await env.DB.prepare(
          "UPDATE checkout_invoice_submissions SET state='review' WHERE order_id=?",
        )
          .bind(order.id)
          .run();
      else
        await env.DB.prepare(
          "DELETE FROM checkout_invoice_submissions WHERE order_id=? AND state='submitting'",
        )
          .bind(order.id)
          .run();
    }
  }
  if (order.studio) {
    if (invoice.issued)
      await env.DB.batch([
        env.DB.prepare(
          "UPDATE checkout_invoice_submissions SET state='issued',series=?,number=?,document_url=? WHERE order_id=?",
        ).bind(invoice.series, invoice.number, invoice.documentUrl, order.id),
        env.DB.prepare(
          "UPDATE financial_revenues SET invoice_number=?,invoice_date=?,updated_at=? WHERE id=?",
        ).bind(
          invoice.series + invoice.number,
          timestamp,
          timestamp,
          "guest-" + order.id.slice(7),
        ),
      ]);
    return invoice.issued;
  }
  await env.DB.prepare(
    "INSERT INTO billing_invoices(id,user_id,order_id,provider,provider_invoice_id,series,number,status,currency,total_minor,document_url,error_code,issued_at,created_at,updated_at) VALUES (?,?,?,'oblio',?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(order_id,provider) DO UPDATE SET provider_invoice_id=excluded.provider_invoice_id,series=excluded.series,number=excluded.number,status=excluded.status,document_url=excluded.document_url,error_code=excluded.error_code,issued_at=excluded.issued_at,updated_at=excluded.updated_at WHERE billing_invoices.status!='issued'",
  )
    .bind(
      crypto.randomUUID(),
      order.user_id,
      order.id,
      invoice.issued ? invoice.providerId : null,
      invoice.issued ? invoice.series : null,
      invoice.issued ? invoice.number : null,
      invoice.issued ? "issued" : "pending",
      order.currency,
      order.total_cents,
      invoice.issued ? invoice.documentUrl : null,
      invoice.issued ? null : invoice.reason,
      invoice.issued ? timestamp : null,
      timestamp,
      timestamp,
    )
    .run();
  if (invoice.issued)
    await env.DB.prepare(
      "UPDATE checkout_invoice_submissions SET state='issued' WHERE order_id=?",
    )
      .bind(order.id)
      .run();
  if (invoice.issued)
    await env.DB.prepare(
      "UPDATE financial_revenues SET invoice_number=?,invoice_date=?,updated_at=? WHERE EXISTS (SELECT 1 FROM billing_order_fulfillments fulfillment WHERE fulfillment.order_id=? AND ((fulfillment.provider='stripe' AND fulfillment.provider_reference=financial_revenues.stripe_reference) OR (fulfillment.provider='revolut' AND fulfillment.provider_reference=financial_revenues.revolut_reference) OR (fulfillment.provider='netopia' AND fulfillment.provider_reference=financial_revenues.netopia_reference)))",
    )
      .bind(
        `${invoice.series}${invoice.number}`,
        timestamp,
        timestamp,
        order.id,
      )
      .run();
  return invoice.issued;
}

billingRouter.post("/api/billing/webhooks/stripe",async(c)=>{
  const secret=c.env.STRIPE_WEBHOOK_SECRET?.trim();if(!secret)return c.json({error:{code:"provider_unconfigured"}},503);
  const payload=await c.req.text();if(!(await stripeSignatureValid(secret,c.req.header("stripe-signature")||"",payload)))return c.json({error:{code:"invalid_signature"}},400);
  const event=JSON.parse(payload) as {id:string;type:string;livemode?:boolean;data:{object:Record<string,unknown>}};
  if(!stripeEventModeMatches(c.env.STRIPE_SECRET_KEY,event.livemode))return c.json({error:{code:"stripe_environment_mismatch"}},400);
  const previous=await c.env.DB.prepare("SELECT status FROM billing_webhook_events WHERE provider='stripe' AND provider_event_id=?").bind(event.id).first<{status:string}>();
  if(previous&&(previous.status==="processed"||previous.status==="ignored"))return c.json({ok:true,replay:true});
  const timestamp=Date.now();await c.env.DB.prepare("INSERT OR IGNORE INTO billing_webhook_events(id,provider,provider_event_id,event_type,status,received_at) VALUES (?,'stripe',?,?,'received',?)").bind(crypto.randomUUID(),event.id,event.type,timestamp).run();
  const guest=event.data.object as {metadata?:{avy_guest?:string};payment_status?:string};
  if(guest.metadata?.avy_guest){
    const paid=["checkout.session.completed","checkout.session.async_payment_succeeded"].includes(event.type)&&guest.payment_status==="paid";
    try{
      if(paid)await settleGuest(c.env,guest);
      if(event.type==="charge.refunded")await refundGuest(c.env,guest);
    }catch{
      await setWebhookStatus(c.env,"stripe",event.id,"failed","studio_settlement_unconfirmed");
      return c.json({error:{code:"studio_settlement_unconfirmed"}},503);
    }
    const handled=paid||event.type==="charge.refunded";
    await setWebhookStatus(c.env,"stripe",event.id,handled?"processed":"ignored");
    if(handled)c.executionCtx.waitUntil(sendGuestMail(c.env,guest.metadata.avy_guest).catch(()=>console.error("guest_delivery_deferred")));
    return c.json({ok:true});
  }
  if(event.type.startsWith("customer.subscription.")){
    const subscription=event.data.object as {items?:Record<string,unknown>;id?:string;status?:string;current_period_start?:number;current_period_end?:number;cancel_at_period_end?:boolean};
    if(!subscription.id){await setWebhookStatus(c.env,"stripe",event.id,"failed","subscription_id_missing");return c.json({error:{code:"subscription_id_missing"}},400);}
    if(await recurringProviderContext(c.env,subscription.id)){
      try{await syncNativeProvider(c.env,subscription.id);}catch{await setWebhookStatus(c.env,"stripe",event.id,"failed","recurring_status_verification_failed");return c.json({error:{code:"recurring_status_verification_failed"}},502);}
      await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true,subscriptionUpdated:true});
    }
    const result=await c.env.DB.prepare("UPDATE billing_subscriptions SET status=?,current_period_start=?,current_period_end=?,cancel_at_period_end=?,updated_at=? WHERE provider='stripe' AND provider_subscription_id=?")
      .bind(stripeSubscriptionStatus(subscription.status||"",event.type),stripePeriod(subscription).start,stripePeriod(subscription).end,subscription.cancel_at_period_end?1:0,Date.now(),subscription.id).run();
    if(!Number(result.meta.changes||0)){await setWebhookStatus(c.env,"stripe",event.id,"failed","subscription_not_registered");return c.json({error:{code:"subscription_not_registered"}},503);}
    const websiteProduct=await c.env.DB.prepare("SELECT co.items_json FROM billing_subscriptions bs JOIN commerce_orders co ON co.id=bs.order_id WHERE bs.provider='stripe' AND bs.provider_subscription_id=?").bind(subscription.id).first<{items_json:string}>();
    if(websiteProduct&&isWebsiteSubscription(websiteProduct.items_json))await syncWebsiteSubscriptionStatus(c.env,subscription.id);
    await syncNativeProvider(c.env,subscription.id);
    await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true,subscriptionUpdated:true});
  }
  if(event.type==="invoice.payment_failed"||event.type==="invoice.payment_action_required"){
    const invoice=event.data.object as {subscription?:string;parent?:{subscription_details?:{subscription?:string}}};
    const id=invoice.subscription||invoice.parent?.subscription_details?.subscription;
    if(id&&await recurringProviderContext(c.env,id)){try{await syncNativeProvider(c.env,id);}catch{await setWebhookStatus(c.env,"stripe",event.id,"failed","recurring_status_verification_failed");return c.json({error:{code:"recurring_status_verification_failed"}},502);}}
    await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true,paymentFailed:true});
  }
  if(event.type==="invoice.paid"){
    const invoice=event.data.object as {id?:string;amount_paid?:number;currency?:string;billing_reason?:string;subscription?:string;payment_intent?:string;period_start?:number;period_end?:number;lines?:{data?:{period?:{start:number;end:number}}[]};parent?:{subscription_details?:{subscription?:string}}};
    if(invoice.billing_reason==="subscription_create"&&!annualMarker(invoice)){await setWebhookStatus(c.env,"stripe",event.id,"ignored","initial_invoice_confirmed_by_checkout");return c.json({ok:true,ignored:"subscription_create"});}
    const subscriptionId=invoice.subscription||invoice.parent?.subscription_details?.subscription||"";
    const local=subscriptionId?await c.env.DB.prepare("SELECT bs.user_id,bs.order_id,bs.currency,co.items_json FROM billing_subscriptions bs JOIN commerce_orders co ON co.id=bs.order_id WHERE bs.provider='stripe' AND bs.provider_subscription_id=?").bind(subscriptionId).first<{user_id:string;order_id:string;currency:string;items_json:string}>():null;
    if(!invoice.id||!local){await setWebhookStatus(c.env,"stripe",event.id,"failed","subscription_not_registered");return c.json({error:{code:"subscription_not_registered"}},503);}
    const webmetry=local.items_json.includes('"webmetry-annual-v1"')||annualMarker(invoice);
    const evidence=webmetry?annualInvoice(invoice,subscriptionId,local):null;
    if(webmetry&&!evidence){await setWebhookStatus(c.env,"stripe",event.id,"failed","webmetry_period_invalid");return c.json({error:{code:"webmetry_period_invalid"}},400);}
    if(evidence&&invoice.billing_reason==="subscription_create"){
      if(!await applyAnnualInvoice(c.env.DB,evidence)){await setWebhookStatus(c.env,"stripe",event.id,"failed","webmetry_payment_pending");return c.json({error:{code:"webmetry_payment_pending"}},503);}
      await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true});
    }
    const amount=Number(invoice.amount_paid||0),currency=(invoice.currency||"").toUpperCase();
    if(amount<=0||currency!==local.currency.toUpperCase()){await setWebhookStatus(c.env,"stripe",event.id,"failed","invoice_mismatch");return c.json({error:{code:"invoice_mismatch"}},400);}
    try{await validateNativeRenewal(c.env,subscriptionId,amount,currency,invoice.lines?.data?.[0]?.period);}catch{await setWebhookStatus(c.env,"stripe",event.id,"failed","recurring_invoice_mismatch");return c.json({error:{code:"recurring_invoice_mismatch"}},400);}
    const renewalOrderId=`stripe-invoice-${invoice.id}`,renewedAt=Date.now();
    await c.env.DB.prepare("INSERT OR IGNORE INTO commerce_orders(id,user_id,items_json,subtotal_cents,promotion_id,promotion_code,discount_percent,discount_base_cents,discount_cents,total_cents,currency,requires_manual_quote,status,created_at,updated_at) VALUES (?,?,?,?,NULL,NULL,0,0,0,?,?,0,'requested',?,?)")
      .bind(renewalOrderId,local.user_id,local.items_json,amount,amount,currency,renewedAt,renewedAt).run();
    await c.env.DB.prepare("INSERT OR IGNORE INTO checkout_order_contacts(order_id,name,email,address,tax_id) SELECT ?,name,email,address,tax_id FROM checkout_order_contacts WHERE order_id=?").bind(renewalOrderId,local.order_id).run();
    await c.env.DB.prepare("INSERT INTO avy_credit_plan_orders(order_id,units) SELECT ?,units FROM avy_credit_plan_orders WHERE order_id=? ON CONFLICT(order_id) DO NOTHING").bind(renewalOrderId,local.order_id).run();
    if(isWebsiteSubscription(local.items_json))await linkWebsiteRenewalOrder(c.env,renewalOrderId,subscriptionId);
    await linkNativeRenewal(c.env,renewalOrderId,subscriptionId,amount,currency);
    const order=await getOrder(c.env.DB,renewalOrderId);if(!order){await setWebhookStatus(c.env,"stripe",event.id,"failed","renewal_order_failed");return c.json({error:{code:"renewal_order_failed"}},500);}
    let result:Awaited<ReturnType<typeof recordPaidOrder>>;try{result=await recordPaidOrder(c.env,{provider:"stripe",providerReference:invoice.payment_intent||invoice.id,order,subscriptionId});}catch(error){await setWebhookStatus(c.env,"stripe",event.id,"failed","fulfillment_failed");throw error;}
    if(c.env.RESEND_API_KEY)c.executionCtx.waitUntil(sendCheckoutReceipts(c.env,order.id).catch(()=>console.error("checkout_receipt_deferred")));
    await c.env.DB.prepare("UPDATE billing_subscriptions SET status='active',current_period_start=?,current_period_end=?,updated_at=? WHERE provider='stripe' AND provider_subscription_id=? AND NOT EXISTS(SELECT 1 FROM billing_recurring_agreements a WHERE a.order_id=billing_subscriptions.order_id)")
      .bind(invoice.period_start?invoice.period_start*1000:null,invoice.period_end?invoice.period_end*1000:null,Date.now(),subscriptionId).run();
    if(evidence&&!await applyAnnualInvoice(c.env.DB,evidence)){await setWebhookStatus(c.env,"stripe",event.id,"failed","webmetry_period_pending");return c.json({error:{code:"webmetry_period_pending"}},503);}
    if(isWebsiteSubscription(local.items_json)){try{await recordWebsitePeriod(c.env,{subscriptionId,invoiceId:invoice.id,startsAt:(invoice.lines?.data?.[0]?.period?.start||invoice.period_start||0)*1000,endsAt:(invoice.lines?.data?.[0]?.period?.end||invoice.period_end||0)*1000,amountMinor:amount,currency});await syncWebsiteSubscriptionStatus(c.env,subscriptionId);}catch{await setWebhookStatus(c.env,"stripe",event.id,"failed","website_subscription_sync_failed");return c.json({error:{code:"website_subscription_sync_failed"}},503);}}
    await syncNativeProvider(c.env,subscriptionId);
    await advanceNativePaidPeriod(c.env,subscriptionId,(invoice.lines?.data?.[0]?.period?.end||invoice.period_end||0)*1000||null);
    await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true,renewal:true,...result});
  }
  if(event.type==="charge.refunded"||["charge.dispute.created","charge.dispute.updated","charge.dispute.closed"].includes(event.type)){
    const reviewed=await reviewCharge(c.env.DB,event);
    if(reviewed && event.type!=="charge.refunded"){
      await setWebhookStatus(c.env,"stripe",event.id,"processed");
      return c.json({ok:true});
    }
  }
  if(event.type==="charge.refunded"){
    const charge=event.data.object as {refunded?:boolean;payment_intent?:string;amount_refunded?:number;currency?:string};
    if(charge.refunded && charge.payment_intent){
      const reference=charge.payment_intent;
      const settled=await c.env.DB.prepare("SELECT o.id FROM billing_order_fulfillments f JOIN commerce_orders o ON o.id=f.order_id JOIN checkout_receipts r ON r.order_id=o.id WHERE f.provider='stripe' AND f.provider_reference=? AND o.total_cents=? AND o.currency=?").bind(reference,charge.amount_refunded??0,(charge.currency||"").toUpperCase()).first<{id:string}>();
      if(settled)await c.env.DB.batch([
        c.env.DB.prepare("UPDATE product_entitlements SET revoked_at=coalesce(revoked_at,?) WHERE order_id=?").bind(timestamp,settled.id),
        c.env.DB.prepare("UPDATE financial_revenues SET status='refunded',updated_at=? WHERE stripe_reference=?").bind(timestamp,reference),
        c.env.DB.prepare("UPDATE checkout_receipts SET refunded_at=coalesce(refunded_at,?) WHERE order_id=?").bind(timestamp,settled.id)
      ]);
      else if(charge && (event.data.object as {metadata?:{checkout_order?:string}}).metadata?.checkout_order){await setWebhookStatus(c.env,"stripe",event.id,"failed","awaiting_settlement");return c.json({error:{code:"awaiting_settlement"}},503)}
    }
    await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true});
  }
  if(event.type==="checkout.session.async_payment_failed"||event.type==="checkout.session.expired"){
    const session=event.data.object as {id?:string};
    if(session.id)await c.env.DB.prepare("UPDATE billing_checkout_sessions SET status=?,updated_at=? WHERE provider='stripe' AND provider_session_id=? AND status IN ('created','pending')").bind(event.type==="checkout.session.expired"?"expired":"failed",Date.now(),session.id).run();
    await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true,paymentFailed:event.type==="checkout.session.async_payment_failed"});
  }
  if(event.type!=="checkout.session.completed"&&event.type!=="checkout.session.async_payment_succeeded"){await setWebhookStatus(c.env,"stripe",event.id,"ignored");return c.json({ok:true,ignored:event.type});}
  const session=event.data.object as {id?:string;mode?:string;setup_intent?:string;client_reference_id?:string;payment_status?:string;currency?:string;amount_total?:number;subscription?:string;invoice?:string;payment_intent?:string;metadata?:Record<string,string>};
  if(session.mode==="setup"&&session.setup_intent&&session.id){
    const started=await c.env.DB.prepare("SELECT user_id,provider_customer_id,status FROM billing_method_setup_sessions WHERE provider='stripe' AND provider_session_id=?").bind(session.id).first<{user_id:string;provider_customer_id:string;status:string}>();
    if(!started||started.user_id!==session.metadata?.user_id){await setWebhookStatus(c.env,"stripe",event.id,"failed","setup_session_mismatch");return c.json({error:{code:"setup_session_mismatch"}},400);}
    const intentResponse=await fetch(`https://api.stripe.com/v1/setup_intents/${encodeURIComponent(session.setup_intent)}`,{headers:stripeHeaders(c.env)});
    if(!intentResponse.ok){await setWebhookStatus(c.env,"stripe",event.id,"failed","setup_verification_failed");return c.json({error:{code:"setup_verification_failed"}},502);}
    const intent=await intentResponse.json() as {status?:string;customer?:string|null;payment_method?:string};
    if(intent.status!=="succeeded"||!intent.payment_method||intent.customer!==started.provider_customer_id){await setWebhookStatus(c.env,"stripe",event.id,"failed","setup_method_mismatch");return c.json({error:{code:"setup_method_mismatch"}},400);}
    try{await allowStripeMethodRedisplay(c.env,intent.payment_method,started.provider_customer_id);}catch{await setWebhookStatus(c.env,"stripe",event.id,"failed","method_verification_failed");return c.json({error:{code:"method_verification_failed"}},502);}
    await c.env.DB.prepare("UPDATE billing_method_setup_sessions SET status='completed',updated_at=? WHERE provider_session_id=?").bind(Date.now(),session.id).run();
    await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true,methodSaved:true});
  }
  const orderId=session.client_reference_id||session.metadata?.order_id||"",order=await getOrder(c.env.DB,orderId);
  const localSession=session.id?await c.env.DB.prepare("SELECT id,save_payment_method,status,amount_minor FROM billing_checkout_sessions WHERE provider='stripe' AND provider_session_id=? AND order_id=? AND user_id=? AND (amount_minor=? OR (amount_minor=0 AND EXISTS(SELECT 1 FROM billing_recurring_agreements a WHERE a.order_id=billing_checkout_sessions.order_id))) AND currency=? LIMIT 1").bind(session.id,orderId,order?.user_id??"",order?.total_cents??0,order?.currency??"").first<{id:string;save_payment_method:number;status:string;amount_minor:number}>():null;
  if(!order||!localSession||session.metadata?.user_id!==order.user_id||(session.currency && session.currency.toUpperCase()!==order.currency)||Number(session.amount_total)!==order.total_cents&&!(session.mode==="subscription"&&Number(session.amount_total)===0&&await recurringOrderContext(c.env,orderId))){await setWebhookStatus(c.env,"stripe",event.id,"failed","order_mismatch");return c.json({error:{code:"order_mismatch"}},400);}
  const webmetryLine=orderItems(order).find(i=>i.sku?.startsWith("webmetry-"));
  if(webmetryLine&&(session.metadata?.sku!==webmetryLine.sku||session.metadata?.order_id!==order.id||session.client_reference_id!==order.id||session.currency!=="ron"||session.mode!==(webmetryLine.period==="annual"?"subscription":"payment")||(session.mode==="subscription"?!session.subscription:!session.payment_intent)&&session.payment_status==="paid")){
    await setWebhookStatus(c.env,"stripe",event.id,"failed","webmetry_session_mismatch");
    return c.json({error:{code:"webmetry_session_mismatch"}},400);
  }
  if(localSession.status==="paid"&&localSession.amount_minor===0&&session.subscription&&await c.env.DB.prepare("SELECT 1 FROM billing_subscriptions WHERE provider='stripe' AND provider_subscription_id=? AND order_id=? AND user_id=?").bind(session.subscription,orderId,order.user_id).first()){
    await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true,replay:true,charged:false});
  }
  let nativeZeroStart=false;
  try{nativeZeroStart=await confirmNativeCheckout(c.env,orderId,session);}catch{await setWebhookStatus(c.env,"stripe",event.id,"failed","recurring_checkout_verification_failed");return c.json({error:{code:"recurring_checkout_verification_failed"}},502);}
  if(nativeZeroStart){await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true,authorized:true,charged:false});}
  if(!stripePaymentConfirmed(session.payment_status)){await c.env.DB.prepare("UPDATE billing_checkout_sessions SET status='pending',updated_at=? WHERE provider='stripe' AND provider_session_id=? AND status='created'").bind(Date.now(),session.id).run();await setWebhookStatus(c.env,"stripe",event.id,"processed","payment_pending");return c.json({ok:true,pending:true},202);}
  let result:Awaited<ReturnType<typeof recordPaidOrder>>;try{result=await recordPaidOrder(c.env,{provider:"stripe",providerReference:session.payment_intent||session.id||event.id,order,subscriptionId:session.subscription});}catch(error){await setWebhookStatus(c.env,"stripe",event.id,"failed","fulfillment_failed");throw error;}
    if(c.env.RESEND_API_KEY)c.executionCtx.waitUntil(sendCheckoutReceipts(c.env,order.id).catch(()=>console.error("checkout_receipt_deferred")));
  try{await confirmWebsiteCheckout(c.env,order,session.subscription,session.invoice);}catch{await setWebhookStatus(c.env,"stripe",event.id,"failed","website_subscription_sync_failed");return c.json({error:{code:"website_subscription_sync_failed"}},503);}
  if(localSession.save_payment_method===1&&session.mode==="payment"&&session.payment_intent){
    try{await saveCheckoutStripeMethod(c.env,order.user_id,session.payment_intent);}catch{await setWebhookStatus(c.env,"stripe",event.id,"failed","saved_method_sync_failed");return c.json({error:{code:"saved_method_sync_failed"}},502);}
  }
  if(session.subscription){await syncNativeProvider(c.env,session.subscription);}
  await setWebhookStatus(c.env,"stripe",event.id,"processed");return c.json({ok:true,...result});
});

const netopiaNotification = z.object({
    order:z.object({orderID:z.string().uuid(),posSignature:z.string()}),
    payment:z.object({ntpID:z.string().min(1).max(128),amount:z.number().finite(),currency:z.string(),status:z.number().int()}),
  });
async function settleNetopia(env: Env, body: unknown) {
  const parsed = netopiaNotification.safeParse(body);
  if (!parsed.success || parsed.data.order.posSignature !== env.NETOPIA_POS_SIGNATURE) return {body:{error:"invalid_notification"},status:400 as const};
  const {order:remote,payment} = parsed.data;
  const session = await env.DB.prepare("SELECT order_id,provider_session_id,amount_minor,currency,status FROM billing_checkout_sessions WHERE provider='netopia' AND id=?")
    .bind(remote.orderID).first<{order_id:string;provider_session_id:string;amount_minor:number;currency:string;status:string}>();
  if (!session) return {body:{error:"unknown_session"},status:404 as const};
  if (session.provider_session_id !== payment.ntpID && session.provider_session_id !== remote.orderID)
    return {body:{error:"session_mismatch"},status:409 as const};
  const order = await getOrder(env.DB,session.order_id);
  const eventId = payment.ntpID + ":" + payment.status;
  const now = Date.now();
  await env.DB.prepare("INSERT OR IGNORE INTO billing_webhook_events(id,provider,provider_event_id,event_type,status,received_at) VALUES (?,'netopia',?,?,'received',?)")
    .bind(crypto.randomUUID(),eventId,String(payment.status),now).run();
  if (!order || order.currency !== "RON" || order.currency !== payment.currency || order.currency !== session.currency ||
    order.total_cents !== session.amount_minor || order.total_cents / 100 !== payment.amount) {
    await setWebhookStatus(env,"netopia",eventId,"failed","order_mismatch");
    return {body:{error:"order_mismatch"},status:409 as const};
  }
  if ([3,5].includes(payment.status)) {
    if (!["accepted","quoted","requested","paid"].includes(order.status) || ["expired","cancelled","failed"].includes(session.status)) {
      await setWebhookStatus(env,"netopia",eventId,"failed","payment_requires_review");
      return {body:{error:"payment_requires_review"},status:409 as const};
    }
    await env.DB.prepare("UPDATE billing_checkout_sessions SET provider_session_id=? WHERE id=? AND provider_session_id=?")
      .bind(payment.ntpID,remote.orderID,remote.orderID).run();
    try {
      const paid = await recordPaidOrder(env,{provider:"netopia",providerReference:payment.ntpID,order});
      if (paid.replay) {
        const claim = await env.DB.prepare("SELECT provider,provider_reference FROM billing_order_fulfillments WHERE order_id=?").bind(order.id).first<{provider:string;provider_reference:string}>();
        if (claim?.provider !== "netopia" || claim.provider_reference !== payment.ntpID) throw new Error("conflicting_settlement");
        if (!await env.DB.prepare("SELECT 1 FROM billing_invoices WHERE order_id=?").bind(order.id).first()) await syncOblioInvoiceForOrder(env,order);
      }
    }
    catch (error) { await setWebhookStatus(env,"netopia",eventId,"failed","fulfillment_failed"); throw error; }
  } else if ([4,12,23].includes(payment.status)) {
    await env.DB.prepare("UPDATE billing_checkout_sessions SET status=?,updated_at=? WHERE id=? AND status IN('created','pending')")
      .bind(payment.status===23?"expired":payment.status===4?"cancelled":"failed",now,remote.orderID).run();
  } else if ([8,9,10,16,17].includes(payment.status)) {
    await setWebhookStatus(env,"netopia",eventId,"failed","financial_adjustment_requires_review");
    return {body:{errorCode:0},status:200 as const};
  }
  await setWebhookStatus(env,"netopia",eventId,"processed");
  return {body:{errorCode:0},status:200 as const};
}

billingRouter.post("/api/billing/webhooks/netopia", async c => {
  if (!netopiaConfigured(c.env)) return c.json({error:"unconfigured"},503);
  const token = c.req.header("Verification-token");
  if (!token) return c.json({error:"signature_required"},401);
  const raw = await readTextUpTo(new Response(c.req.raw.body),65537);
  if (new TextEncoder().encode(raw).length > 65536) return c.json({error:"body_too_large"},413);
  if (!await verifyNetopiaIpn(c.env,token,raw)) return c.json({error:"invalid_signature"},401);
  const result = await settleNetopia(c.env, JSON.parse(raw));
  return c.json(result.body,result.status);
});

billingRouter.post("/api/billing/webhooks/revolut",async(c)=>{
  const secret=c.env.REVOLUT_MERCHANT_WEBHOOK_SECRET?.trim();if(!secret)return c.json({error:{code:"provider_unconfigured"}},503);
  const payload=await c.req.text(),requestTimestamp=c.req.header("revolut-request-timestamp")||"";
  if(!(await revolutSignatureValid(secret,requestTimestamp,c.req.header("revolut-signature")||"",payload)))return c.json({error:{code:"invalid_signature"}},400);
  const event=JSON.parse(payload) as {event:string;order_id?:string;subscription_id?:string;merchant_order_ext_ref?:string;external_reference?:string};
  const eventId=`${event.event}:${event.order_id||event.subscription_id||event.external_reference||requestTimestamp}`;
  const previous=await c.env.DB.prepare("SELECT status FROM billing_webhook_events WHERE provider='revolut' AND provider_event_id=?").bind(eventId).first<{status:string}>();
  if(previous&&(previous.status==="processed"||previous.status==="ignored"))return c.json({ok:true,replay:true});
  await c.env.DB.prepare("INSERT OR IGNORE INTO billing_webhook_events(id,provider,provider_event_id,event_type,status,received_at) VALUES (?,'revolut',?,?,'received',?)").bind(crypto.randomUUID(),eventId,event.event,Date.now()).run();
  if(event.event.startsWith("SUBSCRIPTION_")&&event.subscription_id){
    const remote=await fetch(`${revolutRoot(c.env)}/subscriptions/${event.subscription_id}`,{headers:revolutHeaders(c.env)});if(!remote.ok){await setWebhookStatus(c.env,"revolut",eventId,"failed","subscription_verification_failed");return c.json({error:{code:"subscription_verification_failed"}},502);}
    const subscription=await remote.json() as {state?:string};const mapped=revolutSubscriptionStatus(subscription.state||"");
    await c.env.DB.prepare("UPDATE billing_subscriptions SET status=?,updated_at=? WHERE provider='revolut' AND provider_subscription_id=?").bind(mapped,Date.now(),event.subscription_id).run();
    await setWebhookStatus(c.env,"revolut",eventId,"processed");return c.json({ok:true});
  }
  if(event.event!=="ORDER_COMPLETED"||!event.order_id){await setWebhookStatus(c.env,"revolut",eventId,"ignored");return c.json({ok:true,ignored:event.event});}
  const remote=await fetch(`${revolutRoot(c.env)}/orders/${event.order_id}`,{headers:revolutHeaders(c.env)});if(!remote.ok){await setWebhookStatus(c.env,"revolut",eventId,"failed","order_verification_failed");return c.json({error:{code:"order_verification_failed"}},502);}
  const remoteOrder=await remote.json() as {id:string;state?:string;amount?:number;currency?:string;merchant_order_ext_ref?:string;metadata?:Record<string,string>};
  let orderId=event.merchant_order_ext_ref||remoteOrder.merchant_order_ext_ref||remoteOrder.metadata?.order_id||"";
  if(!orderId){const session=await c.env.DB.prepare("SELECT order_id FROM billing_checkout_sessions WHERE provider='revolut' AND provider_session_id=?").bind(event.order_id).first<{order_id:string}>();orderId=session?.order_id||"";}
  const order=await getOrder(c.env.DB,orderId);
  if(!order||remoteOrder.state!=="completed"||Number(remoteOrder.amount)!==order.total_cents||remoteOrder.currency?.toUpperCase()!==order.currency.toUpperCase()){await setWebhookStatus(c.env,"revolut",eventId,"failed","order_mismatch");return c.json({error:{code:"order_mismatch"}},400);}
  const localSubscription=await c.env.DB.prepare("SELECT provider_subscription_id FROM billing_subscriptions WHERE provider='revolut' AND order_id=?").bind(order.id).first<{provider_subscription_id:string}>();
  if(localSubscription){
    const subscriptionResponse=await fetch(`${revolutRoot(c.env)}/subscriptions/${localSubscription.provider_subscription_id}`,{headers:revolutHeaders(c.env)});
    if(!subscriptionResponse.ok){await setWebhookStatus(c.env,"revolut",eventId,"failed","subscription_verification_failed");return c.json({error:{code:"subscription_verification_failed"}},502);}
    const subscription=await subscriptionResponse.json() as {state?:string};
    await c.env.DB.prepare("UPDATE billing_subscriptions SET status=?,updated_at=? WHERE provider='revolut' AND provider_subscription_id=?").bind(revolutSubscriptionStatus(subscription.state||""),Date.now(),localSubscription.provider_subscription_id).run();
  }
  let result:Awaited<ReturnType<typeof recordPaidOrder>>;try{result=await recordPaidOrder(c.env,{provider:"revolut",providerReference:remoteOrder.id,order});}catch(error){await setWebhookStatus(c.env,"revolut",eventId,"failed","fulfillment_failed");throw error;}
  await setWebhookStatus(c.env,"revolut",eventId,"processed");return c.json({ok:true,...result});
});

billingRouter.post("/api/billing/subscriptions/:id/cancel",async(c)=>{
  const row=await c.env.DB.prepare("SELECT provider,provider_subscription_id,status FROM billing_subscriptions WHERE id=? AND user_id=?").bind(c.req.param("id"),c.get("userId")).first<{provider:string;provider_subscription_id:string;status:string}>();
  if(!row)return c.json({error:{code:"subscription_not_found"}},404);if(row.status==="cancelled"||row.status==="expired")return c.json({ok:true,status:row.status});let response:Response;
  if(row.provider==="stripe"){const identity=await checkStripeAccount(c.env);if(!identity.ok)return c.json({error:{code:identity.code,provider:"stripe"}},503);response=await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(row.provider_subscription_id)}`,{method:"POST",headers:stripeHeaders(c.env),body:stripeForm({cancel_at_period_end:true})});if(response.ok)await c.env.DB.prepare("UPDATE billing_subscriptions SET cancel_at_period_end=1,updated_at=? WHERE id=?").bind(Date.now(),c.req.param("id")).run();}
  else if(row.provider==="revolut"){response=await fetch(`${revolutRoot(c.env)}/subscriptions/${encodeURIComponent(row.provider_subscription_id)}/cancel`,{method:"POST",headers:revolutHeaders(c.env)});if(response.ok)await c.env.DB.prepare("UPDATE billing_subscriptions SET status='cancelled',updated_at=? WHERE id=?").bind(Date.now(),c.req.param("id")).run();}
  else return c.json({error:{code:"provider_not_supported"}},409);if(!response.ok)return c.json({error:{code:"provider_cancel_failed"}},502);return c.json({ok:true});
});

const ops = "/api/billing/admin/checkout";
billingRouter.get("/api/public/checkout-page", async (c) => {
  const {
    settings: { title, intro, recommendations },
  } = await readOperations(c.env);
  c.header("Cache-Control", "public, max-age=30");
  return c.json({ title, intro, recommendations, netopia: providerCapabilities(c.env).netopia.enabled });
});
billingRouter.get(ops, async (c) => {
  if (!(await checkoutAccess(c, false)))
    return c.json({ error: { code: "forbidden" } }, 403);
  const offset = Number(c.req.query("offset") || 0);
  if (!Number.isSafeInteger(offset) || offset < 0)
    return c.json({ error: { code: "invalid_offset" } }, 400);
  const [config, orders, counts, events, pageEvents, manage] =
    await Promise.all([
      readOperations(c.env),
      c.env.DB.prepare(
        "SELECT * FROM (" +
          orderPipeline +
          ") ORDER BY created_at DESC,id LIMIT 25 OFFSET ?",
      )
        .bind(offset)
        .all(),
      c.env.DB.prepare(
        "SELECT (SELECT count(*) FROM commerce_orders)+(SELECT count(*) FROM guest_digital_orders) total",
      ).first<{ total: number }>(),
      c.env.DB.prepare(
        "SELECT status,count(*) total FROM billing_webhook_events WHERE provider='stripe' AND received_at>=? GROUP BY status",
      )
        .bind(Date.now() - 7 * 86400000)
        .all(),
      c.env.DB.prepare(
        "SELECT event,count(*) total FROM page_events WHERE page='checkout' AND created_at>=? GROUP BY event",
      )
        .bind(Date.now() - 7 * 86400000)
        .all(),
      checkoutAccess(c, true),
    ]);
  return c.json({
    ...config,
    orders: orders.results,
    total: counts?.total || 0,
    webhooks: events.results,
    pageEvents: pageEvents.results,
    manage,
  });
});
billingRouter.put(ops + "/settings", async (c) => {
  if (!(await checkoutAccess(c, true)))
    return c.json({ error: { code: "forbidden" } }, 403);
  const body = z
    .object({ revision: version, settings: settingsSchema })
    .strict()
    .safeParse(await boundedBody(c));
  if (!body.success)
    return c.json({ error: { code: "invalid_settings" } }, 400);
  const { revision, settings } = body.data;
  const [change] = await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE checkout_operations SET settings=?,revision=revision+1 WHERE id=1 AND revision=?",
    ).bind(JSON.stringify(settings), revision),
    changeAudit(c, "checkout.settings", "global", revision + 1),
  ]);
  return change.meta.changes
    ? c.json({ ok: true })
    : c.json({ error: { code: "revision_conflict" } }, 409);
});
billingRouter.get(ops + "/invoices/:id", async (c) => {
  if (!(await checkoutAccess(c, false)))
    return c.json({ error: { code: "forbidden" } }, 403);
  const order = await editorOrder(c.env, c.req.param("id") || "");
  if (!order) return c.json({ error: { code: "unknown_order" } }, 404);
  const [basis, saved, stage] = await Promise.all([
    invoicePrerequisites(c.env, order),
    c.env.DB.prepare(
      "SELECT status,series,number,error_code,document_url FROM billing_invoices WHERE order_id=? ORDER BY (status='issued') DESC,updated_at DESC LIMIT 1",
    )
      .bind(order.id)
      .first<{
        status: string;
        series: string;
        number: string;
        error_code: string;
        document_url: string|null;
      }>(),
    c.env.DB.prepare(
      "SELECT state,payload,email_requested,series,number,document_url FROM checkout_invoice_submissions WHERE order_id=?",
    )
      .bind(order.id)
      .first<{
        state: string;
        payload: string;
        email_requested: number;
        document_url: string|null;
        series: string | null;
        number: string | null;
      }>(),
  ]);
  const input = stage
    ? (JSON.parse(stage.payload) as typeof basis.invoiceInput)
    : basis.invoiceInput;
  const locked =
    order.status === 'cancelled' || !!stage ||
    saved?.status === "issued" ||
    !!basis.otherInvoice ||
    !!basis.revenueInvoice;
  const result: InvoicePreview = {
    id: order.id,
    total: order.total_cents,
    currency: order.currency,
    discount: input.discountMinor,
    lines: input.lines,
    status:
      saved?.status === "issued"
        ? "issued"
        : stage?.state ||
          (basis.revenueInvoice ? "issued" : saved?.status) ||
          "draft",
    reason: saved?.error_code || null,
    series: stage?.series || saved?.series || null,
    number:
      stage?.number || saved?.number || order.studio?.invoiceNumber || null,
    draft: {
      language: input.language,
      mentions: input.mentions,
      email: input.emailDocument,
      buyer: {
        name: input.buyer.name || "",
        address: input.buyer.address || "",
        email: input.buyer.email || "",
        taxId: input.buyer.taxId || "",
      },
    },
    revision: basis.edit.revision,
    settingsRevision: basis.config.revision,
    locked,
    emailAvailable: c.env.OBLIO_SEND_EMAIL_ENABLED === "true",
    emailRequested: !!stage?.email_requested,
    documentUrl: stage?.document_url||saved?.document_url||null,
    canIssue:
      !locked &&
      order.status === "paid" &&
      providerCapabilities(c.env).oblio.enabled,
  };
  return c.json(result);
});
billingRouter.put(ops + "/invoices/:id", async (c) => {
  if (!(await checkoutAccess(c, true)))
    return c.json({ error: { code: "forbidden" } }, 403);
  const b = z
    .object({
      draft: draftSchema,
      revision: version,
      settingsRevision: version,
    })
    .strict()
    .safeParse(await boundedBody(c));
  if (!b.success) return c.json({ error: { code: "invalid_invoice" } }, 400);
  const { draft, revision, settingsRevision } = b.data,
    id = c.req.param("id") || "";
  const [changed] = await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO checkout_invoice_drafts(order_id,draft,revision)
 SELECT id,?,1 FROM checkout_invoice_sources WHERE id=? AND status!='cancelled' AND (SELECT revision FROM checkout_operations WHERE id=1)=?
 AND coalesce((SELECT revision FROM checkout_invoice_drafts WHERE order_id=?),0)=?
 AND NOT EXISTS(SELECT 1 FROM checkout_invoice_submissions WHERE order_id=?)
 AND NOT EXISTS(SELECT 1 FROM financial_revenues r WHERE coalesce(invoice_number,'')!='' AND archived_at IS NULL AND (('studio:'||substr(r.id,7)=checkout_invoice_sources.id AND r.id LIKE 'guest-%') OR EXISTS(SELECT 1 FROM billing_order_fulfillments f WHERE f.order_id=checkout_invoice_sources.id AND (f.provider_reference=r.stripe_reference OR f.provider_reference=r.revolut_reference OR (f.provider='netopia' AND f.provider_reference=r.netopia_reference)))))
 AND NOT EXISTS(SELECT 1 FROM billing_invoices WHERE order_id=? AND status='issued')
 ON CONFLICT(order_id) DO UPDATE SET draft=excluded.draft,revision=checkout_invoice_drafts.revision+1`,
    ).bind(JSON.stringify(draft), id, settingsRevision, id, revision, id, id),
    changeAudit(c, "invoice.edit", id, revision + 1),
  ]);
  return changed.meta.changes
    ? c.json({ ok: true })
    : c.json({ error: { code: "invoice_locked_or_changed" } }, 409);
});
billingRouter.post(ops + "/invoices/:id/issue", async (c) => {
  if (!(await checkoutAccess(c, true)))
    return c.json({ error: { code: "forbidden" } }, 403);
  const b = z
    .object({
      revision: version,
      settingsRevision: version,
      confirmed: z.literal(true),
    })
    .strict()
    .safeParse(await boundedBody(c));
  if (!b.success || b.data.revision === 0)
    return c.json({ error: { code: "invalid_approval" } }, 400);
  const order = await editorOrder(c.env, c.req.param("id") || "");
  if (
    !order ||
    order.status !== "paid" ||
    !providerCapabilities(c.env).oblio.enabled
  )
    return c.json({ error: { code: "invoice_not_ready" } }, 409);
  const { settingsRevision, revision } = b.data;
  await c.env.DB.prepare(
    "INSERT INTO financial_audit_events(id,actor_user_id,action,resource_type,resource_id,after_json,source,request_id,created_at) VALUES(?,?,'invoice.issue.request','checkout',?,?,'manual',?,?)",
  )
    .bind(
      crypto.randomUUID(),
      c.get("userId"),
      order.id,
      JSON.stringify({ revision, settingsRevision }),
      c.get("requestId") || null,
      Date.now(),
    )
    .run();
  const issued = await syncOblioInvoiceForOrder(c.env, order, {
    revision,
    settingsRevision,
  });
  return issued
    ? c.json({ issued: true })
    : c.json({ error: { code: "invoice_requires_review" } }, 409);
});

billingRouter.get("/api/billing/admin/status",async(c)=>{
  if(!c.get("roles").some((role)=>role==="staff"||role==="admin"))return c.json({error:{code:"forbidden"}},403);
  if(!c.get("roles").includes("admin")&&!await hasCapability(c.env.DB,c.get("userId"),"finance.read"))return c.json({error:{code:"forbidden"}},403);
  const [sessions,subscriptions,invoices,failed,pendingInvoices,paymentsByCurrency,invoicesByCurrency,recentPayments,recentSubscriptions,recentInvoices,connectionRecords]=await Promise.all([
    c.env.DB.prepare("SELECT provider,status,COUNT(*) AS total FROM billing_checkout_sessions WHERE mode!='setup' AND (status!='paid' OR amount_minor>0) GROUP BY provider,status").all(),
    c.env.DB.prepare("SELECT provider,status,COUNT(*) AS total FROM billing_subscriptions GROUP BY provider,status").all(),
    c.env.DB.prepare("SELECT provider,status,COUNT(*) AS total FROM billing_invoices GROUP BY provider,status").all(),
    c.env.DB.prepare("SELECT provider,event_type,error_code,received_at FROM billing_webhook_events WHERE status='failed' ORDER BY received_at DESC LIMIT 20").all(),
    c.env.DB.prepare("SELECT order_id,status,error_code,total_minor,currency,updated_at FROM billing_invoices WHERE provider='oblio' AND status='pending' ORDER BY updated_at DESC LIMIT 20").all(),
    c.env.DB.prepare("SELECT currency,SUM(gross_amount_minor) AS amount_minor,COUNT(*) AS total FROM financial_revenues WHERE source='system_generated' AND payment_processor IN ('stripe','revolut') AND status='paid' AND archived_at IS NULL GROUP BY currency").all(),
    c.env.DB.prepare("SELECT currency,SUM(total_minor) AS amount_minor,COUNT(*) AS total FROM billing_invoices WHERE provider='oblio' AND status='issued' GROUP BY currency").all(),
    c.env.DB.prepare("SELECT id,order_id,provider,mode,status,amount_minor,currency,updated_at FROM billing_checkout_sessions WHERE mode!='setup' ORDER BY updated_at DESC LIMIT 12").all(),
    c.env.DB.prepare("SELECT id,sku,provider,status,period,amount_minor,currency,current_period_end,updated_at FROM billing_subscriptions ORDER BY updated_at DESC LIMIT 12").all(),
    c.env.DB.prepare("SELECT id,order_id,provider,series,number,status,total_minor,currency,error_code,updated_at FROM billing_invoices ORDER BY updated_at DESC LIMIT 12").all(),
    c.env.DB.prepare("SELECT provider,status,last_sync_at,last_error_code,sync_state_json FROM financial_provider_connections WHERE vendor_id IS NULL AND provider IN ('stripe','oblio','revolut_merchant') ORDER BY updated_at").all<FinancialConnectionRecord>(),
  ]);
  const capabilities=providerCapabilities(c.env);
  const records=new Map(connectionRecords.results.map((record)=>[record.provider,record]));
  const providerPlaybooks=FINANCIAL_PROVIDER_PLAYBOOKS.map((playbook)=>{
    const provider=playbook.provider as FinancialProviderKey;
    const configured=provider==="stripe"?capabilities.stripe.enabled:provider==="oblio"?capabilities.oblio.configured:provider==="revolut_merchant"?capabilities.revolut.enabled:false;
    const approved=provider==="oblio"?capabilities.oblio.enabled:configured;
    return {...playbook,phase:financialSyncPhase({provider,configured,approved,connection:records.get(provider),now:Date.now()})};
  });
  return c.json({providers:capabilities,providerPlaybooks,configuration:billingConfiguration(c.env),security:{mfaEnabled:mfaAuthEnabled(c.env),mfaVerified:Boolean(c.get("mfaVerified")),mfaSatisfied:await financialMfaSatisfied(c),canVerify:Boolean(await platformRoleForUser(c.env.DB,c.get("userId")))},sessions:sessions.results,subscriptions:subscriptions.results,invoices:invoices.results,pendingInvoices:pendingInvoices.results,paymentsByCurrency:paymentsByCurrency.results,invoicesByCurrency:invoicesByCurrency.results,recentPayments:recentPayments.results,recentSubscriptions:recentSubscriptions.results,recentInvoices:recentInvoices.results,connectionRecords:connectionRecords.results.map(({sync_state_json,...record})=>({...record,sync:billingSyncState(sync_state_json||null)})),recentFailures:failed.results});
});

billingRouter.post("/api/billing/admin/connections/:provider/verify",async(c)=>{
  if (!(await platformRoleForUser(c.env.DB,c.get("userId")))) return c.json({error:{code:"platform_role_required"}},403);
  if (!(await financialMfaSatisfied(c))) return c.json({error:{code:"mfa_required"}},403);
  const provider=c.req.param("provider");
  if (!["stripe","oblio","revolut_merchant"].includes(provider)) return c.json({error:{code:"unsupported_provider"}},404);
  const rate=await checkRateLimit(c.env.DB,[{key:`billing_verify:${c.get("userId")}:h`,limit:12,windowSec:3600},{key:`billing_provider_reads:${provider}:ten`,limit:3,windowSec:10}]);
  if (!rate.ok) return c.json({error:{code:"rate_limited"}},429);
  const timestamp=Date.now();
  const existing=await c.env.DB.prepare("SELECT id,sync_state_json FROM financial_provider_connections WHERE provider=? AND vendor_id IS NULL ORDER BY updated_at DESC LIMIT 1")
    .bind(provider).first<{id:string;sync_state_json:string|null}>();
  if ((billingSyncState(existing?.sync_state_json||null)?.lockedUntil||0) > timestamp) return c.json({error:{code:"sync_in_progress"}},409);
  const result=await verifyFinancialConnection(c.env,provider as FinancialProviderKey);
  if (existing) {
    const verified=await c.env.DB.prepare("UPDATE financial_provider_connections SET status=?,last_error_code=?,capabilities_json=?,last_sync_at=NULL,sync_state_json=NULL,updated_by=?,updated_at=? WHERE id=? AND sync_state_json IS ?")
      .bind(result.ok?"connected":"error",result.ok?null:result.code,result.ok?JSON.stringify(result.capabilities):"[]",c.get("userId"),timestamp,existing.id,existing.sync_state_json).run();
    if(!verified.meta.changes)return c.json({error:{code:"sync_in_progress"}},409);
  } else if (result.ok) {
    await c.env.DB.prepare("INSERT INTO financial_provider_connections(id,provider,status,capabilities_json,secret_binding_reference,created_by,updated_by,created_at,updated_at) VALUES (?,?,'connected',?,?,?,?,?,?)")
      .bind(`fpc_${crypto.randomUUID().replace(/-/g,"")}`,provider,JSON.stringify(result.capabilities),null,c.get("userId"),c.get("userId"),timestamp,timestamp).run();
  }
  await c.env.DB.prepare("INSERT INTO financial_audit_events(id,actor_user_id,action,resource_type,resource_id,before_json,after_json,source,request_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .bind(`faud_${crypto.randomUUID().replace(/-/g,"")}`,c.get("userId"),"billing.connection.verify","financial_provider_connection",provider,null,JSON.stringify({ok:result.ok,code:result.ok?null:result.code}),"api",c.get("requestId")||null,timestamp).run();
  return result.ok?c.json({ok:true,provider,account:result.account,capabilities:result.capabilities,detail:result.detail||null,synchronized:false}):c.json({error:{code:result.code}},409);
});

billingRouter.post("/api/billing/admin/connections/:provider/sync",async(c)=>{
  if (!(await platformRoleForUser(c.env.DB,c.get("userId")))) return c.json({error:{code:"platform_role_required"}},403);
  if (!(await financialMfaSatisfied(c))) return c.json({error:{code:"mfa_required"}},403);
  const provider=c.req.param("provider");
  if (!["stripe","oblio","revolut_merchant"].includes(provider)) return c.json({error:{code:"unsupported_provider"}},404);
  const rate=await checkRateLimit(c.env.DB,[{key:`billing_sync:${c.get("userId")}:${provider}:m`,limit:6,windowSec:60},{key:`billing_provider_reads:${provider}:ten`,limit:3,windowSec:10}]);
  if (!rate.ok) return c.json({error:{code:"rate_limited"}},429);
  const result=await syncBillingReferences(c.env,provider as FinancialProviderKey,c.get("userId"));
  return "error" in result ? c.json({error:{code:result.error}},409) : c.json(result);
});

billingRouter.post("/api/billing/admin/invoices/:orderId/retry",async(c)=>{
  if(!c.get("roles").some((role)=>role==="staff"||role==="admin"))return c.json({error:{code:"forbidden"}},403);
  if(!(await financialMfaSatisfied(c)))return c.json({error:{code:"mfa_required"}},403);
  if(!await platformRoleForUser(c.env.DB,c.get("userId"))&&!await hasCapability(c.env.DB,c.get("userId"),"finance.write"))return c.json({error:{code:"forbidden"}},403);
  if(!providerCapabilities(c.env).oblio.enabled)return c.json({error:{code:"oblio_approval_or_configuration_required"}},409);
  const order=await getOrder(c.env.DB,c.req.param("orderId"));
  if(!order||order.status!=="paid")return c.json({error:{code:"paid_order_required"}},409);
  const invoiced=await syncOblioInvoiceForOrder(c.env,order);
  await c.env.DB.prepare("INSERT INTO financial_audit_events(id,actor_user_id,action,resource_type,resource_id,before_json,after_json,source,request_id,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)")
    .bind(`faud_${crypto.randomUUID().replace(/-/g,"")}`,c.get("userId"),"billing.invoice.retry","billing_invoice",order.id,null,JSON.stringify({invoiced}),"manual",c.get("requestId")||null,Date.now()).run();
  return c.json({ok:true,invoiced},invoiced?200:202);
});

export async function runBillingReconciliation(env:Env){
  if(providerCapabilities(env).stripe.enabled){
    const identity=await checkStripeAccount(env);
    if(identity.ok && env.APP_ENV==="preview" && env.WEBMETRY_STRIPE_TEST==="true" && /^sk_test_/.test(env.STRIPE_SECRET_KEY||"")){
      await reconcilePeriods(env.DB,async sub=>{
        const res=await fetch("https://api.stripe.com/v1/invoices?status=paid&limit=5&subscription="+encodeURIComponent(sub),{headers:stripeHeaders(env),signal:AbortSignal.timeout(6000),redirect:"manual"});
        if(!res.ok)return [];
        const invoices=await res.json() as {data?:{livemode:boolean}[]};
        return invoices.data?.filter(i=>i.livemode===false)??[];
      }).catch(()=>console.error("webmetry_reconcile_deferred"));
    }
    if(identity.ok) await reconcileNativeBilling(env,async(orderId,reference,subscriptionId)=>{
      const order=await getOrder(env.DB,orderId);if(!order)throw Error("recurring_order_missing");
      await recordPaidOrder(env,{provider:"stripe",providerReference:reference,order,subscriptionId});
      await syncOblioInvoiceForOrder(env,order);
    });
    if(identity.ok) await reconcileWebsiteBilling(env,async(orderId,reference,subscriptionId)=>{
      const order=await getOrder(env.DB,orderId);
      if(!order)throw Error("website_reconciliation_order_missing");
      await recordPaidOrder(env,{provider:"stripe",providerReference:reference,order,subscriptionId});
      await syncOblioInvoiceForOrder(env,order);
    });
  }
  if (netopiaConfigured(env)) {
    const now=Date.now();
    const {results}=await env.DB.prepare(`SELECT id,provider_session_id FROM billing_checkout_sessions WHERE provider='netopia'
      AND status IN('created','pending') AND updated_at<? ORDER BY updated_at LIMIT 10`).bind(now-300000).all<{id:string;provider_session_id:string}>();
    for (const session of results) {
      await env.DB.prepare("UPDATE billing_checkout_sessions SET updated_at=? WHERE id=?").bind(now,session.id).run();
      try {
        const remote=await netopiaStatus(env,session.id,session.provider_session_id);
        if (remote.order?.orderID === session.id && remote.payment) await settleNetopia(env,remote);
      } catch { /* Leave uncertain payments open for the next reconciliation or signed IPN. */ }
    }
  }
  if(!providerCapabilities(env).revolut.enabled)return;
  const {results}=await env.DB.prepare(`SELECT bs.provider_subscription_id,bs.order_id,co.user_id,co.items_json,co.currency
    FROM billing_subscriptions bs JOIN commerce_orders co ON co.id=bs.order_id
    WHERE bs.provider='revolut' AND bs.status IN ('incomplete','trialing','active','past_due')
    ORDER BY bs.updated_at ASC LIMIT 50`).all<{provider_subscription_id:string;order_id:string;user_id:string;items_json:string;currency:string}>();
  for(const local of results){
    try{
      const subscriptionResponse=await fetch(`${revolutRoot(env)}/subscriptions/${local.provider_subscription_id}`,{headers:revolutHeaders(env)});
      if(!subscriptionResponse.ok)throw new Error(`subscription_${subscriptionResponse.status}`);
      const subscription=await subscriptionResponse.json() as {state?:string};
      await env.DB.prepare("UPDATE billing_subscriptions SET status=?,updated_at=? WHERE provider='revolut' AND provider_subscription_id=?").bind(revolutSubscriptionStatus(subscription.state||""),Date.now(),local.provider_subscription_id).run();
      const cyclesResponse=await fetch(`${revolutRoot(env)}/subscriptions/${local.provider_subscription_id}/cycles?limit=100`,{headers:revolutHeaders(env)});
      if(!cyclesResponse.ok)throw new Error(`cycles_${cyclesResponse.status}`);
      const cycles=await cyclesResponse.json() as {cycles?:Array<{id:string;state?:string;start_date?:string;end_date?:string;order_id?:string;post_billing_order_id?:string}>};
      const setup=await env.DB.prepare("SELECT provider_session_id FROM billing_checkout_sessions WHERE provider='revolut' AND order_id=? AND mode='subscription' ORDER BY created_at ASC LIMIT 1").bind(local.order_id).first<{provider_session_id:string}>();
      for(const cycle of cycles.cycles||[]){
        const start=cycle.start_date?Date.parse(cycle.start_date):NaN,end=cycle.end_date?Date.parse(cycle.end_date):NaN;
        await env.DB.prepare("UPDATE billing_subscriptions SET current_period_start=?,current_period_end=?,updated_at=? WHERE provider='revolut' AND provider_subscription_id=?")
          .bind(Number.isFinite(start)?start:null,Number.isFinite(end)?end:null,Date.now(),local.provider_subscription_id).run();
        for(const providerOrderId of [cycle.order_id,cycle.post_billing_order_id].filter((value):value is string=>Boolean(value))){
          const eventId=`subscription-cycle:${cycle.id}:${providerOrderId}`;
          const previous=await env.DB.prepare("SELECT status FROM billing_webhook_events WHERE provider='revolut' AND provider_event_id=?").bind(eventId).first<{status:string}>();
          if(previous&&(previous.status==="processed"||previous.status==="ignored"))continue;
          await env.DB.prepare("INSERT OR IGNORE INTO billing_webhook_events(id,provider,provider_event_id,event_type,status,received_at) VALUES (?,'revolut',?,'SUBSCRIPTION_CYCLE_RECONCILIATION','received',?)").bind(crypto.randomUUID(),eventId,Date.now()).run();
          const orderResponse=await fetch(`${revolutRoot(env)}/orders/${providerOrderId}`,{headers:revolutHeaders(env)});
          if(!orderResponse.ok){await setWebhookStatus(env,"revolut",eventId,"failed","cycle_order_verification_failed");continue;}
          const remoteOrder=await orderResponse.json() as {id:string;state?:string;amount?:number;currency?:string};
          if(remoteOrder.state!=="completed")continue;
          const amount=Number(remoteOrder.amount||0),currency=(remoteOrder.currency||"").toUpperCase();
          if(amount<=0||currency!==local.currency.toUpperCase()){await setWebhookStatus(env,"revolut",eventId,"failed","cycle_order_mismatch");continue;}
          const orderId=providerOrderId===setup?.provider_session_id?local.order_id:`revolut-order-${providerOrderId}`;
          if(orderId!==local.order_id){
            const createdAt=Date.now();await env.DB.prepare("INSERT OR IGNORE INTO commerce_orders(id,user_id,items_json,subtotal_cents,promotion_id,promotion_code,discount_percent,discount_base_cents,discount_cents,total_cents,currency,requires_manual_quote,status,created_at,updated_at) VALUES (?,?,?,?,NULL,NULL,0,0,0,?,?,0,'requested',?,?)")
              .bind(orderId,local.user_id,local.items_json,amount,amount,currency,createdAt,createdAt).run();
          }
          const order=await getOrder(env.DB,orderId);if(!order){await setWebhookStatus(env,"revolut",eventId,"failed","renewal_order_failed");continue;}
          try{await recordPaidOrder(env,{provider:"revolut",providerReference:remoteOrder.id,order});await setWebhookStatus(env,"revolut",eventId,"processed");}
          catch(error){await setWebhookStatus(env,"revolut",eventId,"failed","fulfillment_failed");throw error;}
        }
      }
    }catch(error){console.error(JSON.stringify({event:"billing_reconciliation_failed",provider:"revolut",subscriptionId:local.provider_subscription_id,error:String(error)}));}
  }
}
