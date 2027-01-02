import { SERVICE_ROUTES } from "../data/serviceRoutes";
import { getServiceEnquiry, serviceEnquiryHref, type ServiceEnquiryKey } from "./serviceEnquiries";

type Language = "ro" | "en";
export const qaGuide = {
  ro: "/blog/qa-website-browsere-dispozitive-2026",
  en: "/en/blog/cross-browser-website-testing-devices-2026",
};

export function articleAuthor(name?: string | null) {
  const author = name?.trim();
  return !author || /^(?:(?:echipa|team) )?avyron(?: team| development| editorial)?$/i.test(author)
    ? { "@type": "Organization", "@id": "https://avyron.ro/#organization", name: "Avyron" }
    : { "@type": "Person", name: author };
}

const ARTICLE_SERVICES: Partial<Record<string, Record<Language, { href: string; label: string }>>> = {
  "cutiuta-magica-magazin-online-experienta-cadouri": {
    ro: { href: SERVICE_ROUTES.onlineStore.ro, label: "Ce include dezvoltarea unui magazin online" },
    en: { href: SERVICE_ROUTES.onlineStore.en, label: "Explore online store development" },
  },
  "benvora-masaj-la-birou-website-prezentare-b2b": {
    ro: { href: SERVICE_ROUTES.website.ro, label: "Cum construim un website de prezentare B2B" },
    en: { href: SERVICE_ROUTES.website.en, label: "How we build a B2B website" },
  },
  "php2shell-vulnerabilitati-php-octombrie-2026": {
    ro: { href: "/mentenanta-si-colaborari", label: "Suport și mentenanță pentru site" },
    en: { href: "/en/maintenance-and-partnerships", label: "Website support and maintenance" },
  },
  "site-pensiune-rezervari-directe-2026": {
    ro: { href: SERVICE_ROUTES.website.ro, label: "Site de prezentare pentru pensiune" },
    en: { href: SERVICE_ROUTES.website.en, label: "Plan a guesthouse website" },
  },
  "de-ce-alegi-avyron-studio-prezenta-digitala": {
    ro: { href: SERVICE_ROUTES.apps.ro, label: "Discută cerințele aplicației" },
    en: { href: SERVICE_ROUTES.apps.en, label: "Scope a custom application" },
  },
  "website-profesionist-identitate-digitala-2026": {
    ro: { href: SERVICE_ROUTES.socialIdentity.ro, label: "Identitate vizuală pentru profiluri sociale" },
    en: { href: SERVICE_ROUTES.socialIdentity.en, label: "Social media identity design" },
  },
  "ai-act-reguli-transparenta-2-august-2026": {
    ro: { href: SERVICE_ROUTES.automationAi.ro, label: "Automatizări și asistenți AI" },
    en: { href: SERVICE_ROUTES.automationAi.en, label: "AI assistants and workflow automation" },
  },
  "variante-produs-magazin-online-ux-seo": {
    ro: { href: SERVICE_ROUTES.onlineStore.ro, label: "Dezvoltare magazin online" },
    en: { href: SERVICE_ROUTES.onlineStore.en, label: "Online store development" },
  },
  "importanta-website-afacere-2026": {
    ro: { href: SERVICE_ROUTES.website.ro, label: "Website de prezentare pentru afacerea ta" },
    en: { href: SERVICE_ROUTES.website.en, label: "A professional website for your business" },
  },
  "seo-2026-google-ai-search": {
    ro: { href: SERVICE_ROUTES.seoAi.ro, label: "Servicii SEO și vizibilitate în căutările AI" },
    en: { href: SERVICE_ROUTES.seoAi.en, label: "SEO and visibility in AI search" },
  },
  "meta-conturi-platite-facebook-instagram-2026": {
    ro: { href: SERVICE_ROUTES.digitalMarketing.ro, label: "Campanii de marketing digital și reclame" },
    en: { href: SERVICE_ROUTES.digitalMarketing.en, label: "Digital marketing and advertising campaigns" },
  },
  "securitate-internet-greseli-afaceri-mici": {
    ro: { href: "/mentenanta-si-colaborari", label: "Mentenanță și suport pentru website" },
    en: { href: "/en/maintenance-and-partnerships", label: "Website maintenance and support" },
  },
};

const enquiries = new Map<string, ServiceEnquiryKey>();
for (const lang of ["ro", "en"] as const) {
  enquiries.set(SERVICE_ROUTES.website[lang], "premium-website");
  enquiries.set(SERVICE_ROUTES.onlineStore[lang], "online-store");
  enquiries.set(SERVICE_ROUTES.apps[lang], "apps");
  enquiries.set(SERVICE_ROUTES.seoAi[lang], "seo-ai");
  enquiries.set(SERVICE_ROUTES.digitalMarketing[lang], "marketing-ads");
}

/** Shared by the Worker article and the hydrated reader. */
export function articleNextStep(slug: string, lang: Language) {
  const ro = lang === "ro";
  const blog = ro ? "/blog/" : "/en/blog/";
  const qa = blog + slug === qaGuide[lang];
  const relatedService = qa
    ? { href: SERVICE_ROUTES.qa[lang], label: ro ? "Testare QA pentru site-uri și aplicații" : "Website and app QA testing" }
    : ARTICLE_SERVICES[slug]?.[lang];
  const service = relatedService && getServiceEnquiry(enquiries.get(relatedService.href));
  const enquiry = service
    ? { ...service[lang], href: serviceEnquiryHref(service.key, lang) }
    : {
        href: ro ? "/#cta" : "/en#cta",
        title: qa
          ? (ro ? "Ce flux vrei să testăm?" : "Which user journey should we test?")
          : (ro ? "Ce vrei să îmbunătățești?" : "What would you like to improve?"),
        detail: qa
          ? (ro ? "Indică pagina publică, dispozitivele și pașii pe care vrei să îi verificăm." : "Share the public page, devices and steps you want us to check.")
          : (ro ? "Spune-ne ce problemă întâmpină clienții tăi și ce rezultat urmărești." : "Tell us where customers get stuck and what you want them to achieve."),
      };
  return { relatedService, enquiry };
}
