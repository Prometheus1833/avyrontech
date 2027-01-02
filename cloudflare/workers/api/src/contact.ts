import { isPrintEnquiryService, parsePrintRequest, printRequestSummary } from "../../../../src/shared/studioPrintRequest";
import { isStudioQuoteService } from "../../../../src/shared/studioQuoteServices";
import { getServiceEnquiry } from "../../../../src/shared/serviceEnquiries";
import { scanUpload, antivirusFailure, putScannedObject } from "./malware";
// Formularul public „Vreau exemplu gratuit”.
//   POST /api/contact/demo   (multipart/form-data)
//     câmpuri: name, business, phone, email, description?, website?
//     fișiere: files[] (imagini / documente, max 5 x 10MB)
//
// Fluxul: validare → salvare atașamente în R2 (FILES, prefix leads/) →
//         trimitere email prin SMTP (Cloudflare Workers TCP sockets) către LEAD_TO.

import { Hono } from "hono";
import type { Env } from "./types";
import type { Attachment } from "./smtp";
import { deliverMail, logDelivery } from "./mailer";
import { checkRateLimit, verifyTurnstile, clientIp, hashKey } from "./antispam";
import { syncLeadToTable } from "./leadSink";
import { leadObjectKey, safeFilename } from "./storage";
import { inspectContactAttachment } from "./mediaPolicy";

export const contactRouter = new Hono<{ Bindings: Env }>();

const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;
const ALLOWED_CT =
  /^(image\/(png|jpe?g|webp|gif|heic|avif)|application\/pdf|application\/msword|application\/vnd\.ms-excel|application\/vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet|presentationml\.presentation)|text\/plain|text\/csv)$/i;

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
import {partnerSettings} from "./partnerIntake";
contactRouter.get("/api/public/partner-intake",async c=>{
  const settings=await partnerSettings(c.env.DB);
  c.header("Cache-Control","no-store");
  return c.json({accepting:settings?.accepting===1});
});

contactRouter.post("/api/contact/demo", async (c) => {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: "Payload invalid" }, 400);
  }

  const name = clean(form.get("name"), 80);
  const business = clean(form.get("business"), 80);
  const phone = clean(form.get("phone"), 30);
  const email = clean(form.get("email"), 120);
  let description = clean(form.get("description"), 2000);
  const website = clean(form.get("website"), 200);
  const lang = clean(form.get("lang"), 5) || "ro";
  // Configuratoarele de produs (ex: blog profesional) trimit și oferta calculată.
  const product = clean(form.get("product"), 60);
  const serviceEnquiry = product.startsWith("enquiry-");
  const enquiry = serviceEnquiry ? getServiceEnquiry(product.slice("enquiry-".length)) : undefined;
  const studioQuote = product.startsWith("studio-quote-") && isStudioQuoteService(product.slice("studio-quote-".length));
  const printService = product.startsWith("studio-print-") ? product.slice("studio-print-".length) : null;
  const partnership = product === "avy-partner";
  const logoDesign = product === "studio-quote-logo-design";
  // Older partner pages omit request_id. New submissions can be retried
  // after a lost response without creating a second proposal or notification.
  const webmetry=new URL(c.req.url).hostname==="webmetry.avyron.ro";
  if(webmetry&&(product!=="compliance-audit"||form.get("consent")!=="yes"||!c.env.TURNSTILE_SECRET||!c.env.TURNSTILE_ALLOWED_HOSTNAMES.split(",").includes("webmetry.avyron.ro")))return c.json({error:"unavailable"},403);
  const stableRequest = webmetry || logoDesign || printService !== null || (partnership && form.has("request_id"));
  const requestTitle = enquiry?.ro.title ?? (logoDesign ? "Solicitare logo profesional AVYRON" : product === "compliance-audit" ? "Solicitare după auditul de conformitate" : partnership ? "Propunere de parteneriat AVY Partner" : printService !== null ? "Cerere de tipar AVY Studio" : studioQuote ? "Cerere de ofertă AVY Studio" : "Cerere exemplu gratuit");
  let configJson = clean(form.get("config"), 4000);
  const estimateRon = Number.parseInt(clean(form.get("estimate"), 12), 10);

  // 1) Honeypot — botul completează câmpul ascuns, omul nu.
  if (clean(form.get("company_url"), 200)) {
    console.warn("lead honeypot triggered");
    return c.json({ ok: true, leadId: crypto.randomUUID(), delivered: false, spam: true });
  }

  const ip = clientIp(c.req.raw);

  // 2) Rate limiting (IP: 3/oră, 10/zi · email: 3/zi)
  const ipKey = await hashKey(ip);
  const emailKey = await hashKey(email.toLowerCase());
  const rate = await checkRateLimit(c.env.DB, [
    { key: `demo:ip:${ipKey}:h`, limit: 3, windowSec: 3600 },
    { key: `demo:ip:${ipKey}:d`, limit: 10, windowSec: 86400 },
    { key: `demo:mail:${emailKey}:d`, limit: 3, windowSec: 86400 },
  ], { limiter: c.env.PUBLIC_API_RATE_LIMITER, key: `demo:${emailKey}` });
  if (!rate.ok) {
    return c.json({ error: "rate_limited", retryAfter: rate.retryAfter }, 429, {
      "Retry-After": String(rate.retryAfter),
    });
  }

  // 3) Turnstile
  const turnstile = await verifyTurnstile(
    c.env.TURNSTILE_SECRET,
    clean(form.get("cf-turnstile-response") || form.get("turnstileToken"), 4000),
    ip,
    { expectedAction: "contact-demo", allowedHostnames: webmetry?"webmetry.avyron.ro":c.env.TURNSTILE_ALLOWED_HOSTNAMES },
  );
  if (!turnstile.ok) {
    console.warn("turnstile rejected:", turnstile.reason);
    return c.json({ error: "captcha_failed", reason: turnstile.reason }, 403);
  }

  const errors: string[] = [];
  if (name.length < 2) errors.push("name");
  if (printService === null && business.length < 2) errors.push("business");
  const phoneOptional = Boolean(enquiry) || printService !== null;
  if (!partnership && !logoDesign && (!phoneOptional || phone.length > 0) && phone.length < 6) errors.push("phone");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push("email");
  if ((partnership || logoDesign) && description.length < 10) errors.push("description");
  if (serviceEnquiry && !enquiry) errors.push("product");
  if (errors.length) return c.json({ error: "Câmpuri invalide", fields: errors }, 400);


  if (partnership && !(await partnerSettings(c.env.DB)).accepting)
    return c.json({error:"partner_intake_paused"}, 409);
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_FILES) return c.json({ error: `Maxim ${MAX_FILES} fișiere` }, 400);

  if (product.startsWith("studio-quote-") && !studioQuote && !logoDesign) return c.json({error:"unknown_studio_service"},400);
  let leadId: string = crypto.randomUUID();
  if (stableRequest) {
    const requestId = form.get("request_id");
    if (files.length || website || typeof requestId !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
      return c.json({error: partnership ? "invalid_partner_request" : logoDesign ? "invalid_logo_request" : "invalid_print_request"},400);
    }
    if (printService !== null) {
      if (!isPrintEnquiryService(printService)) return c.json({error:"invalid_print_request"},400);
      let raw: unknown;
      try { raw = JSON.parse(configJson); } catch { return c.json({error:"invalid_configuration"},400); }
      const config = parsePrintRequest(printService, raw);
      if (!config) return c.json({error:"invalid_configuration"},400);
      configJson = JSON.stringify(config);
      description = printRequestSummary(printService, config, lang === "en");
    } else {
      configJson = "";
    }
    // Opaque stable reference for an exact retry. Never write the same inquiry or send its notification twice.
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([product, requestId, email.toLowerCase(), name, business, phone, lang, printService === null ? description : JSON.parse(configJson)])));
    const hex = [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
    leadId = [hex.slice(0,8),hex.slice(8,12),"8"+hex.slice(13,16),"8"+hex.slice(17,20),hex.slice(20,32)].join("-");
  }
  const attachments: Attachment[] = [];
  let total = 0;

  for (const f of files) {
    const ct = f.type || "application/octet-stream";
    if (!ALLOWED_CT.test(ct)) return c.json({ error: `Tip fișier neacceptat: ${f.name}` }, 400);
    if (f.size > MAX_FILE_BYTES) return c.json({ error: `Fișier prea mare: ${f.name}` }, 400);
    total += f.size;
    if (total > MAX_TOTAL_BYTES) return c.json({ error: "Dimensiune totală prea mare" }, 400);

    const bytes = new Uint8Array(await f.arrayBuffer());
    if (!inspectContactAttachment(f.name, ct, bytes)) return c.json({ error: `Conținutul fișierului nu corespunde tipului: ${f.name}` }, 415);
    attachments.push({ filename: safeFilename(f.name), contentType: ct, content: bytes });
  }

  const scans=[];
  for (const attachment of attachments) {
    const scan=await scanUpload(c.env,attachment.content,{source:"contact",scope:await hashKey(email.toLowerCase()),mimeType:attachment.contentType});
    if(scan.status!=="clean")return antivirusFailure(c,scan);
    scans.push(scan);
  }
  const stored: string[] = [];
  for (const [index,attachment] of attachments.entries()) {
    const key = leadObjectKey(leadId, attachment.filename);
    try {
      await putScannedObject(c.env,"FILES",key,attachment.content, {
        httpMetadata: { contentType: attachment.contentType },
        customMetadata: { leadId, source: "website-cta-demo" },
      },scans[index]);
      stored.push(key);
    } catch (e) {
      console.error(JSON.stringify({event:"lead_attachment_storage_failed",leadId,code:"storage_unavailable"}));
    }
  }

  const submittedAt = new Date().toISOString();
  const lines = [
    `Nume: ${name}`,
    `Tip business: ${business}`,
    `Telefon: ${phone}`,
    `Email: ${email}`,
    website ? `Website actual: ${website}` : "Website actual: —",
    "",
    "Descriere:",
    description || "—",
    "",
    attachments.length ? `Atașamente (${attachments.length}): ${attachments.map((a) => a.filename).join(", ")}` : "Fără atașamente",
    stored.length ? `R2: ${stored.join(", ")}` : "",
    "",
    `Limbă: ${lang}`,
    `Trimis: ${submittedAt}`,
    `Lead ID: ${leadId}`,
  ].filter(Boolean);

  const html = `<div style="font-family:system-ui,Arial,sans-serif;font-size:14px;color:#111">
    <h2 style="margin:0 0 12px">${requestTitle}</h2>
    <table cellpadding="6" style="border-collapse:collapse">
      <tr><td><b>Nume</b></td><td>${esc(name)}</td></tr>
      <tr><td><b>Tip business</b></td><td>${esc(business)}</td></tr>
      <tr><td><b>Telefon</b></td><td>${esc(phone)}</td></tr>
      <tr><td><b>Email</b></td><td>${esc(email)}</td></tr>
      <tr><td><b>Website</b></td><td>${esc(website || "—")}</td></tr>
    </table>
    <p style="margin:14px 0 4px"><b>Descriere</b></p>
    <p style="white-space:pre-wrap;margin:0">${esc(description || "—")}</p>
    <p style="margin:14px 0 0;color:#666;font-size:12px">Lead ${leadId} · ${submittedAt}${
      stored.length ? ` · R2: ${esc(stored.join(", "))}` : ""
    }</p>
  </div>`;

  // D1 is the source of truth; R2 stores only the attachment objects.
  try {
    const inserted = await c.env.DB.prepare(
      `INSERT INTO leads (id,source,name,business,phone,email,message,website,language,attachments_json,product,config_json,estimate_ron,status,delivery_status,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?, 'new','pending',?,?) ${stableRequest ? "ON CONFLICT(id) DO NOTHING" : ""}`,
    ).bind(
      leadId, product ? `website:${product}` : "website:cta-demo", name, business, phone, email.toLowerCase(),
      description || null, website || null, lang, JSON.stringify(stored),
      product || null, configJson || null, !stableRequest && Number.isFinite(estimateRon) ? estimateRon : null,
      Date.now(), Date.now(),
    ).run();
    if (stableRequest && inserted.meta.changes === 0) {
      const row = await c.env.DB.prepare("SELECT delivery_status FROM leads WHERE id=?").bind(leadId).first<{delivery_status:string}>();
      if (!row) return c.json({error:"request_unconfirmed"},503);
      return c.json({ok:true,saved:true,leadId,delivered:row.delivery_status === "sent"});
    }
  } catch (error) {
    await Promise.all(stored.map((key) => c.env.FILES.delete(key).catch((cleanupError) =>
      console.error(JSON.stringify({ event: "lead_r2_orphan_cleanup_failed", leadId, code: "storage_unavailable" })),
    )));
    throw error;
  }

  // Sincronizare în tabel (Airtable / Google Sheets prin webhook) — nu blocăm răspunsul.
  const sinkPromise = syncLeadToTable(c.env, {
    leadId,
    submittedAt,
    name,
    business,
    phone,
    email,
    website,
    description,
    files: attachments.map((a) => a.filename),
    lang,
    source: enquiry || studioQuote || stableRequest || partnership ? `website:${product}` : "website:cta-demo",
  });
  c.executionCtx?.waitUntil?.(sinkPromise.then(() => undefined));

  const summary = {
    leadId,
    submittedAt,
    name,
    business,
    phone,
    email,
    website,
    description,
    files: attachments.map((a) => ({ name: a.filename, size: a.content.byteLength })),
  };

  const to = c.env.LEAD_TO || c.env.SMTP_FROM;
  if (!to) {
    await c.env.DB.prepare("UPDATE leads SET delivery_status='failed',delivery_error=?,updated_at=? WHERE id=?")
      .bind("LEAD_TO is not configured", Date.now(), leadId).run();
    return c.json({
      ok: false,
      saved: true,
      error: "Solicitarea a fost salvată, dar notificarea email nu este configurată",
      leadId,
      delivered: false,
      summary,
    }, 503);
  }

  const result = await deliverMail(c.env, {
    from: c.env.SMTP_FROM ? `Avyron Website <${c.env.SMTP_FROM}>` : undefined,
    to,
    replyTo: email,
    subject: `${requestTitle} — ${name}${business ? " (" + business + ")" : ""}`,
    text: lines.join("\n"),
    html,
    attachments,
  });
  await c.env.DB.prepare("UPDATE leads SET delivery_status=?,delivery_error=?,updated_at=? WHERE id=?")
    .bind(result.delivered ? "sent" : "failed", result.delivered ? null : result.error, Date.now(), leadId).run();
  await logDelivery(c.env, { kind: "demo_request", entityId: leadId, recipient: to, result }).catch((error) =>
    console.error(JSON.stringify({ event: "email_log_failed", leadId, error: String(error) })),
  );
  if (!result.delivered) {
    console.error(JSON.stringify({ event: "lead_smtp_failed", leadId, error: result.error }));
    return c.json({
      ok: false,
      saved: true,
      error: "Solicitarea a fost salvată, dar notificarea email nu a putut fi livrată",
      leadId,
      delivered: false,
      summary,
    }, 502);
  }

  return c.json({ ok: true, saved: true, leadId, delivered: true, summary }, 201);
});

contactRouter.post("/api/contact/example", async (c) => {
  const body = await c.req.json().catch(() => ({})) as Record<string, unknown>;
  const email = clean(body.email, 255).toLowerCase();
  const phone = clean(body.phone, 30);
  const sourceSlug = clean(body.source_slug, 120);
  const sourceCategory = clean(body.source_category, 120);
  const sourceName = clean(body.source_name, 160);
  const turnstileToken = clean(body.turnstileToken, 4000);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || phone.length < 5 || !sourceSlug)
    return c.json({ error: "Câmpuri invalide" }, 400);

  const ip = clientIp(c.req.raw);
  const emailKey = await hashKey(email);
  const rate = await checkRateLimit(c.env.DB, [
    { key: `example:ip:${await hashKey(ip)}:h`, limit: 5, windowSec: 3600 },
    { key: `example:mail:${emailKey}:d`, limit: 3, windowSec: 86400 },
  ], { limiter: c.env.PUBLIC_API_RATE_LIMITER, key: `example:${emailKey}` });
  if (!rate.ok) return c.json({ error: "rate_limited", retryAfter: rate.retryAfter }, 429);

  const turnstile = await verifyTurnstile(c.env.TURNSTILE_SECRET, turnstileToken, ip, {
    expectedAction: "request-example",
    allowedHostnames: c.env.TURNSTILE_ALLOWED_HOSTNAMES,
  });
  if (!turnstile.ok) return c.json({ error: "captcha_failed", reason: turnstile.reason }, 403);

  const id = crypto.randomUUID();
  const timestamp = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO example_requests (id,email,phone,source_slug,source_category,source_name,user_agent,status,delivery_status,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,'new','pending',?,?)`,
  ).bind(id, email, phone, sourceSlug, sourceCategory || null, sourceName || null, clean(c.req.header("user-agent"), 500), timestamp, timestamp).run();

  const to = c.env.LEAD_TO || c.env.SMTP_FROM;
  if (!to) {
    await c.env.DB.prepare("UPDATE example_requests SET delivery_status='failed',delivery_error=?,updated_at=? WHERE id=?").bind("LEAD_TO is not configured", Date.now(), id).run();
    return c.json({ ok: true, saved: true, delivered: false, warning: "email_unconfigured", requestId: id }, 202);
  }
  const result = await deliverMail(c.env, {
    to,
    replyTo: email,
    subject: `Solicitare exemplu — ${sourceName || sourceSlug}`,
    text: `Email: ${email}\nTelefon: ${phone}\nSursă: ${sourceName || "—"}\nCategorie: ${sourceCategory || "—"}\nSlug: ${sourceSlug}\nID: ${id}`,
  });
  await c.env.DB.prepare("UPDATE example_requests SET delivery_status=?,delivery_error=?,updated_at=? WHERE id=?")
    .bind(result.delivered ? "sent" : "failed", result.delivered ? null : result.error, Date.now(), id).run();
  await logDelivery(c.env, { kind: "example_request", entityId: id, recipient: to, result }).catch(() => undefined);
  if (!result.delivered) return c.json({ ok: true, saved: true, delivered: false, warning: "email_delivery_failed", requestId: id }, 202);
  return c.json({ ok: true, saved: true, delivered: true, requestId: id }, 201);
});
