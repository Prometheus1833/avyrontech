export const API_HOSTNAME = "api.avyron.ro";
export const API_VERSION = "v1";
export const API_CANONICAL_ORIGIN = `https://${API_HOSTNAME}`;

const normalizeHostname = (hostname: string) => hostname.trim().toLowerCase().replace(/\.$/, "");

export const isApiHostname = (hostname: string) => normalizeHostname(hostname) === API_HOSTNAME;

export const isApiSurfaceRequest = (request: Request) => {
  const url = new URL(request.url);
  return isApiHostname(url.hostname) || url.pathname === "/api" || url.pathname.startsWith("/api/");
};

/**
 * api.avyron.ro exposes a stable, public /v1 namespace while the website and
 * platform keep their zero-latency, same-origin /api routes. Both namespaces
 * execute the same handlers, so there is no second Worker or duplicated data.
 */
export function normalizeVersionedApiRequest(request: Request): Request {
  const url = new URL(request.url);
  if (!isApiHostname(url.hostname)) return request;
  if (url.pathname === `/${API_VERSION}`) url.pathname = "/api";
  else if (url.pathname.startsWith(`/${API_VERSION}/`)) {
    url.pathname = `/api/${url.pathname.slice(API_VERSION.length + 2)}`;
  }
  if (url.href === request.url) return request;
  return new Request(url, {
    method: request.method,
    headers: request.headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
    redirect: request.redirect,
  });
}

export const apiDiscovery = {
  name: "Avyron API",
  description: "Gateway first-party pentru website-ul Avyron și platforma internă.",
  version: API_VERSION,
  status: "operational",
  canonical: `${API_CANONICAL_ORIGIN}/${API_VERSION}`,
  same_origin: "/api",
  documentation: `${API_CANONICAL_ORIGIN}/openapi.json`,
  modules: {
    public: ["health", "domain-check", "exchange-rate", "contact", "blog", "newsletter", "public-media"],
    account: ["auth", "profile"],
    platform: ["clients", "projects", "proposals", "links", "media", "editorial", "commerce", "promotions"],
  },
  storage: {
    relational: "Cloudflare D1",
    configuration: "Workers KV",
    objects: "Cloudflare R2",
  },
} as const;

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Avyron API",
    version: "1.0.0",
    description: "API first-party pentru website, conturi și platforma internă Avyron. Datele private necesită un token JWT cu durată scurtă.",
    contact: { name: "Avyron Development", email: "development@avyron.ro", url: "https://avyron.ro" },
    license: { name: "Proprietary - Avyron Terms", url: "https://avyron.ro/termeni" },
  },
  servers: [
    { url: `${API_CANONICAL_ORIGIN}/${API_VERSION}`, description: "Producție" },
    { url: "https://avyron.ro/api", description: "Website same-origin" },
    { url: "https://app.avyron.ro/api", description: "Platformă same-origin" },
  ],
  tags: [
    { name: "System", description: "Stare și metadate API" },
    { name: "Public", description: "Funcții publice protejate la edge" },
    { name: "Auth", description: "Conturi, sesiuni și verificarea emailului" },
    { name: "Platform", description: "Resurse autentificate pentru clienți și staff" },
  ],
  paths: {
    "/health": {
      get: { tags: ["System"], summary: "Verifică disponibilitatea Worker-ului", responses: { "200": { description: "Worker disponibil" } } },
    },
    "/public/domain-check": {
      get: {
        tags: ["Public"],
        summary: "Verifică prudent starea unui domeniu prin surse oficiale RDAP/DNS",
        parameters: [
          { name: "domain", in: "query", required: true, schema: { type: "string", maxLength: 253 }, example: "exemplu.ro" },
          { name: "language", in: "query", required: false, schema: { type: "string", enum: ["ro", "en"], default: "ro" } },
        ],
        responses: { "200": { description: "Stare verificată" }, "400": { $ref: "#/components/responses/Problem" }, "429": { $ref: "#/components/responses/Problem" } },
      },
    },
    "/public/exchange-rate": {
      get: {
        tags: ["Public"],
        summary: "Returnează cursul indicativ EUR/RON publicat de Banca Centrală Europeană",
        responses: { "200": { description: "Ultimul curs valid din Workers KV sau un fallback marcat explicit" } },
      },
    },
    "/contact/demo": {
      post: { tags: ["Public"], summary: "Salvează formularul principal protejat cu Turnstile și încearcă notificarea email", responses: { "201": { description: "Cerere salvată și notificată" }, "400": { $ref: "#/components/responses/Problem" }, "429": { $ref: "#/components/responses/Problem" }, "502": { description: "Cerere salvată; notificarea email a eșuat" }, "503": { description: "Cerere salvată; notificarea email nu este configurată" } } },
    },
    "/contact/example": {
      post: { tags: ["Public"], summary: "Salvează o solicitare de exemplu și încearcă notificarea email", responses: { "201": { description: "Solicitare salvată și notificată" }, "202": { description: "Solicitare salvată; notificarea email necesită reverificare" }, "400": { $ref: "#/components/responses/Problem" } } },
    },
    "/logo-studio/generate": {
      post: { tags: ["Public"], summary: "Logo Studio: 4 concepte alese de Workers AI dintr-un vocabular închis (plafonat pe IP și zilnic)", responses: { "200": { description: "Concepte validate" }, "429": { $ref: "#/components/responses/Problem" }, "503": { description: "Workers AI indisponibil; clientul folosește generatorul local" } } },
    },
    "/logo-studio/orders": {
      post: { tags: ["Public"], summary: "Logo Studio: comandă pentru livrarea plătită a unui logo creat de client (lead în CRM)", responses: { "201": { description: "Comandă înregistrată" }, "400": { $ref: "#/components/responses/Problem" }, "429": { $ref: "#/components/responses/Problem" } } },
    },
    "/produse/tools": {
      get: { tags: ["Public"], summary: "Unelte publicate din catalogul AVYRON OS", responses: { "200": { description: "Identificatori și denumiri localizate" } } },
    },
    "/produse/requests": {
      post: { tags: ["Public"], summary: "Trimite o cerere de funcție sau o selecție din pagina Produse Avyron", responses: { "201": { description: "Cerere salvată și notificată" }, "400": { $ref: "#/components/responses/Problem" }, "429": { $ref: "#/components/responses/Problem" } } },
    },
    "/newsletter/config": {
      get: { tags: ["Public"], summary: "Returnează configurarea publică a invitației rare la newsletter", responses: { "200": { description: "Configurare publică fără date personale" } } },
    },
    "/newsletter/subscribe": {
      post: { tags: ["Public"], summary: "Înregistrează consimțământul și trimite confirmarea double opt-in", responses: { "202": { description: "Cerere acceptată; confirmare necesară" }, "400": { $ref: "#/components/responses/Problem" }, "429": { $ref: "#/components/responses/Problem" } } },
    },
    "/newsletter/unsubscribe": {
      get: { tags: ["Public"], summary: "Verifică un link individual de dezabonare", responses: { "200": { description: "Starea linkului" } } },
      post: { tags: ["Public"], summary: "Dezabonează adresa asociată unui link semnat", responses: { "200": { description: "Dezabonare înregistrată" }, "400": { $ref: "#/components/responses/Problem" } } },
    },
    "/produse/account/state": {
      get: { tags: ["Commerce"], summary: "Parteneriatul, limitele de azi, colecția și produsele deținute", responses: { "200": { description: "Starea contului în magazinul Produse Avyron" }, "401": { $ref: "#/components/responses/Problem" }, "503": { $ref: "#/components/responses/Problem" } } },
    },
    "/produse/account/copy": {
      post: { tags: ["Commerce"], summary: "Obține un produs; consumă din limita zilnică a parteneriatului", responses: { "200": { description: "Produs obținut" }, "402": { $ref: "#/components/responses/Problem" }, "429": { $ref: "#/components/responses/Problem" } } },
    },
    "/produse/account/collection": {
      get: { tags: ["Commerce"], summary: "Colecția salvată în cont", responses: { "200": { description: "Lista de produse salvate" } } },
      post: { tags: ["Commerce"], summary: "Adaugă, scoate sau sincronizează produse în colecție", responses: { "200": { description: "Colecția actualizată" }, "400": { $ref: "#/components/responses/Problem" } } },
    },
    "/produse/account/checkout": {
      post: { tags: ["Commerce"], summary: "Creează comanda și sesiunea de plată pentru un parteneriat sau un produs", responses: { "201": { description: "Sesiune de plată creată" }, "404": { $ref: "#/components/responses/Problem" }, "503": { $ref: "#/components/responses/Problem" } } },
    },
    "/billing/config": {
      get: { tags: ["Commerce"], summary: "Capabilitățile de plată și facturare disponibile contului", security: [{ bearerAuth: [] }], responses: { "200": { description: "Revolut, Stripe, Oblio și extensiile planificate, fără secrete" } } },
    },
    "/billing/checkout": {
      post: { tags: ["Commerce"], summary: "Deschide checkout-ul găzduit pentru o comandă calculată pe server", security: [{ bearerAuth: [] }], responses: { "201": { description: "Checkout creat" }, "409": { $ref: "#/components/responses/Problem" }, "503": { $ref: "#/components/responses/Problem" } } },
    },
    "/billing/account": {
      get: { tags: ["Commerce"], summary: "Profilul de facturare, metodele tokenizate, abonamentele și facturile contului", security: [{ bearerAuth: [] }], responses: { "200": { description: "Date de billing fără date complete de card" } } },
    },
    "/billing/profile": {
      put: { tags: ["Commerce"], summary: "Actualizează datele beneficiarului pentru facturare Oblio", security: [{ bearerAuth: [] }], responses: { "200": { description: "Profil actualizat" } } },
    },
    "/billing/recurring": {
      get: { tags: ["Commerce"], summary: "Mentenanța și abonamentele autorizate, cu date și stări reale de debitare", security: [{ bearerAuth: [] }], responses: { "200": { description: "Lista izolată pe cont și beneficiar" } } },
    },
    "/billing/recurring/{id}/checkout": {
      post: { tags: ["Commerce"], summary: "Autorizează explicit debitarea recurentă a planului alocat, pe oferta verificată", security: [{ bearerAuth: [] }], parameters: [{name:"id",in:"path",required:true,schema:{type:"string"}}], responses: { "201": { description: "Checkout Stripe găzduit" }, "409": { $ref: "#/components/responses/Problem" } } },
    },
    "/billing/payment-methods/setup": {
      post: { tags: ["Commerce"], summary: "Creează o sesiune găzduită pentru tokenizarea sigură a cardului", security: [{ bearerAuth: [] }], responses: { "201": { description: "Sesiune de configurare creată" } } },
    },
    "/billing/portal": {
      post: { tags: ["Commerce"], summary: "Creează o sesiune temporară în portalul procesatorului", security: [{ bearerAuth: [] }], responses: { "201": { description: "Portal securizat creat" } } },
    },
    "/auth/signup": {
      post: { tags: ["Auth"], summary: "Creează un cont și trimite verificarea emailului", responses: { "202": { description: "Cont creat; verificare necesară" }, "400": { $ref: "#/components/responses/Problem" }, "429": { $ref: "#/components/responses/Problem" } } },
    },
    "/auth/login": {
      post: { tags: ["Auth"], summary: "Autentifică un cont verificat sau inițiază challenge-ul MFA", responses: { "200": { description: "Sesiune creată sau challenge MFA necesar" }, "401": { $ref: "#/components/responses/Problem" } } },
    },
    "/auth/mfa/challenge": {
      post: { tags: ["Auth"], summary: "Finalizează loginul privilegiat cu TOTP sau recovery code", responses: { "200": { description: "Sesiune MFA creată" }, "401": { $ref: "#/components/responses/Problem" }, "429": { $ref: "#/components/responses/Problem" } } },
    },
    "/auth/mfa": {
      get: { tags: ["Auth"], summary: "Listează factorii MFA ai contului", security: [{ bearerAuth: [] }], responses: { "200": { description: "Factori și starea sesiunii" }, "401": { $ref: "#/components/responses/Problem" } } },
    },
    "/auth/mfa/totp/enroll": {
      post: { tags: ["Auth"], summary: "Începe înscrierea unui factor TOTP după reverificarea parolei", security: [{ bearerAuth: [] }], responses: { "200": { description: "Secret afișat o singură dată" }, "401": { $ref: "#/components/responses/Problem" } } },
    },
    "/auth/mfa/totp/verify": {
      post: { tags: ["Auth"], summary: "Activează factorul TOTP și emite recovery codes", security: [{ bearerAuth: [] }], responses: { "200": { description: "MFA activat" }, "400": { $ref: "#/components/responses/Problem" } } },
    },
    "/auth/sessions": {
      get: { tags: ["Auth"], summary: "Listează sesiunile active", security: [{ bearerAuth: [] }], responses: { "200": { description: "Sesiuni și dispozitivul curent" } } },
    },
    "/auth/sessions/{id}": {
      delete: { tags: ["Auth"], summary: "Revocă imediat o sesiune", security: [{ bearerAuth: [] }], responses: { "200": { description: "Sesiune revocată" }, "404": { $ref: "#/components/responses/Problem" } } },
    },
    "/auth/change-email/request": {
      post: { tags: ["Auth"], summary: "Trimite confirmarea schimbării pe noua adresă", security: [{ bearerAuth: [] }], responses: { "202": { description: "Confirmare trimisă" }, "403": { $ref: "#/components/responses/Problem" } } },
    },
    "/auth/change-email/confirm": {
      post: { tags: ["Auth"], summary: "Confirmă noul email și revocă toate sesiunile", security: [{ bearerAuth: [] }], responses: { "200": { description: "Email schimbat; reautentificare necesară" }, "400": { $ref: "#/components/responses/Problem" } } },
    },
    "/auth/refresh": {
      post: { tags: ["Auth"], summary: "Reînnoiește tokenul folosind cookie-ul securizat", responses: { "200": { description: "Token reînnoit" }, "401": { $ref: "#/components/responses/Problem" } } },
    },
    "/auth/me": {
      get: { tags: ["Auth"], summary: "Returnează contul curent", security: [{ bearerAuth: [] }], responses: { "200": { description: "Cont curent" }, "401": { $ref: "#/components/responses/Problem" } } },
    },
    "/blog/posts": {
      get: { tags: ["Public"], summary: "Listează articolele publicate", responses: { "200": { description: "Listă de articole" } } },
    },
    "/projects": {
      get: { tags: ["Platform"], summary: "Listează proiectele accesibile contului", security: [{ bearerAuth: [] }], responses: { "200": { description: "Listă de proiecte" }, "401": { $ref: "#/components/responses/Problem" } } },
    },
    "/leads": {
      get: { tags: ["Platform"], summary: "Listează lead-urile accesibile, filtrate server-side", security: [{ bearerAuth: [] }], responses: { "200": { description: "Pipeline Leads" }, "401": { $ref: "#/components/responses/Problem" } } },
    },
    "/future-leads": {
      get: { tags: ["Platform"], summary: "Leaduri viitoare, cronologic, numai pentru staff autorizat sau alocat", security: [{ bearerAuth: [] }], responses: { "200": { description: "Listă privată, paginată" }, "403": { $ref: "#/components/responses/Problem" } } },
      post: { tags: ["Platform"], summary: "Programează un lead nou sau existent, fără duplicarea CRM", security: [{ bearerAuth: [] }], responses: { "201": { description: "Lead programat" }, "409": { $ref: "#/components/responses/Problem" } } },
    },
    "/future-leads/{leadId}": {
      get: { tags: ["Platform"], summary: "Fișa și istoricul leadului viitor autorizat", security: [{ bearerAuth: [] }], responses: { "200": { description: "Fișă privată" }, "404": { $ref: "#/components/responses/Problem" } } },
      patch: { tags: ["Platform"], summary: "Actualizează, reprogramează sau arhivează o revizie autorizată", security: [{ bearerAuth: [] }], responses: { "200": { description: "Fișă actualizată" }, "409": { $ref: "#/components/responses/Problem" } } },
    },
    "/future-leads/{leadId}/convert": {
      post: { tags: ["Platform"], summary: "Creează idempotent proiectul nativ, cu brief și staff", security: [{ bearerAuth: [] }], responses: { "201": { description: "Proiect creat" }, "200": { description: "Proiect deja asociat" }, "403": { $ref: "#/components/responses/Problem" }, "409": { $ref: "#/components/responses/Problem" } } },
    },
    "/leads/{leadId}": {
      get: { tags: ["Platform"], summary: "Returnează lead-ul și istoricul autorizat", security: [{ bearerAuth: [] }], responses: { "200": { description: "Detalii lead" }, "403": { $ref: "#/components/responses/Problem" } } },
      patch: { tags: ["Platform"], summary: "Actualizează pipeline-ul fără a permite outreach automat", security: [{ bearerAuth: [] }], responses: { "200": { description: "Lead actualizat" }, "403": { $ref: "#/components/responses/Problem" } } },
      delete: { tags: ["Platform"], summary: "Elimină recuperabil lead-ul din pipeline și păstrează motivul în audit", security: [{ bearerAuth: [] }], responses: { "200": { description: "Lead eliminat" }, "400": { $ref: "#/components/responses/Problem" }, "403": { $ref: "#/components/responses/Problem" } } },
    },
    "/leads/deletions": {
      get: { tags: ["Platform"], summary: "Listează jurnalul restricționat al lead-urilor eliminate", security: [{ bearerAuth: [] }], responses: { "200": { description: "Jurnal de audit" }, "403": { $ref: "#/components/responses/Problem" } } },
    },
    "/ai/agents": {
      get: { tags: ["Public"], summary: "Listează agenții publici activi", responses: { "200": { description: "Agenți publici" } } },
    },
    "/ai/chat": {
      post: { tags: ["Public"], summary: "Conversație rate-limited cu Avyron AI Assistant", responses: { "200": { description: "Răspuns cu proveniență" }, "429": { $ref: "#/components/responses/Problem" } } },
    },
    "/ai/admin/sources": {
      get: { tags: ["Platform"], summary: "Registry read-only pentru sursele knowledge", security: [{ bearerAuth: [] }], responses: { "200": { description: "Surse și starea conexiunilor" }, "403": { $ref: "#/components/responses/Problem" } } },
      post: { tags: ["Platform"], summary: "Creează o sursă pending; numai platform owner", security: [{ bearerAuth: [] }], responses: { "201": { description: "Sursă înregistrată" }, "403": { $ref: "#/components/responses/Problem" } } },
    },
    "/commerce/quote": {
      post: { tags: ["Platform"], summary: "Calculează server-side prețul și reducerea unei comenzi", security: [{ bearerAuth: [] }], responses: { "200": { description: "Ofertă calculată" }, "400": { $ref: "#/components/responses/Problem" }, "409": { $ref: "#/components/responses/Problem" } } },
    },
    "/produse/account/purchases": {
      get: { tags: ["Platform"], summary: "Istoricul paginat al produselor achitate de contul curent", security: [{ bearerAuth: [] }], responses: { "200": { description: "Achiziții confirmate; cursor pentru pagina următoare" }, "400": { $ref: "#/components/responses/Problem" } } },
    },
    "/commerce/orders": {
      get: { tags: ["Platform"], summary: "Listează comenzile contului curent", security: [{ bearerAuth: [] }], responses: { "200": { description: "Listă de comenzi" } } },
      post: { tags: ["Platform"], summary: "Creează o comandă folosind prețurile validate de Worker", security: [{ bearerAuth: [] }], responses: { "201": { description: "Comandă creată" }, "400": { $ref: "#/components/responses/Problem" } } },
    },
    "/commerce/cart": {
      get: { tags: ["Platform"], summary: "Încarcă coșul sincronizat al contului", security: [{ bearerAuth: [] }], responses: { "200": { description: "Coș sincronizat" } } },
      put: { tags: ["Platform"], summary: "Înlocuiește coșul sincronizat după validare", security: [{ bearerAuth: [] }], responses: { "200": { description: "Coș salvat" }, "400": { $ref: "#/components/responses/Problem" } } },
    },
    "/commerce/cart/sync": {
      post: { tags: ["Platform"], summary: "Sincronizează controlat o sursă publică a coșului", security: [{ bearerAuth: [] }], responses: { "200": { description: "Sursă sincronizată" }, "400": { $ref: "#/components/responses/Problem" } } },
    },
    "/promotions/admin": {
      get: { tags: ["Platform"], summary: "Administrare promoții rezervată contului desemnat", security: [{ bearerAuth: [] }], responses: { "200": { description: "Listă promoții" }, "403": { $ref: "#/components/responses/Problem" } } },
      post: { tags: ["Platform"], summary: "Creează o promoție nouă", security: [{ bearerAuth: [] }], responses: { "201": { description: "Promoție creată" }, "403": { $ref: "#/components/responses/Problem" } } },
    },
    "/newsletter/admin": {
      get: { tags: ["Platform"], summary: "Listează abonații și indicatorii newsletterului pentru super admin", security: [{ bearerAuth: [] }], responses: { "200": { description: "Abonați și indicatori" }, "403": { $ref: "#/components/responses/Problem" } } },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT", description: "Token de acces de 15 minute legat de o sesiune D1 revocabilă" },
    },
    responses: {
      Problem: {
        description: "Eroare API",
        content: { "application/json": { schema: { type: "object", properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" }, requestId: { type: "string" } } } } } } },
      },
    },
  },
} as const;
