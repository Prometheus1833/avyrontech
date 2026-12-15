const enquiries = {
  "seo-ai": {
    ro: { title: "Solicită auditul SEO gratuit", detail: "Trimite adresa site-ului și spune-ne ce pagini vrei să fie găsite și pe ce piețe." },
    en: { title: "Request a free SEO audit", detail: "Share your website and tell us which pages you want customers to find and in which markets." },
  },
  "marketing-ads": {
    ro: { title: "Solicită o ofertă Google Ads sau Meta Ads", detail: "Spune-ne ce vinzi și dacă vrei să măsori solicitări, apeluri sau comenzi." },
    en: { title: "Request a Google Ads or Meta Ads proposal", detail: "Tell us what you sell and whether you want to measure enquiries, calls or sales." },
  },
  "premium-website": {
    ro: { title: "Solicită o ofertă pentru site de prezentare", detail: "Spune-ne ce servicii oferi, dacă ai deja un site și ce acțiune vrei să poată face vizitatorul." },
    en: { title: "Request a business website proposal", detail: "Tell us what services you offer, whether you already have a site and what visitors need to do on it." },
  },
  "online-store": {
    ro: { title: "Solicită o ofertă pentru magazin online", detail: "Spune-ne câte produse ai aproximativ, ce sistem folosești și ce plăți sau curieri trebuie integrați." },
    en: { title: "Request an online store proposal", detail: "Share the approximate catalog size, your current platform and any payment or delivery integrations you need." },
  },
  apps: {
    ro: { title: "Solicită o ofertă pentru aplicație", detail: "Descrie cine o va folosi și ce sarcină ar trebui să poată realiza din prima versiune." },
    en: { title: "Request an app development proposal", detail: "Describe who will use the app and the task they should be able to complete in the first version." },
  },
} as const;

export type ServiceEnquiryKey = keyof typeof enquiries;

export function getServiceEnquiry(service?: string | null) {
  if (!service || !Object.prototype.hasOwnProperty.call(enquiries, service)) return undefined;
  const key = service as ServiceEnquiryKey;
  return { key, product: `enquiry-${key}`, ...enquiries[key] } as const;
}

export function serviceEnquiryHref(service: ServiceEnquiryKey, lang: "ro" | "en") {
  return `${lang === "ro" ? "/" : "/en"}?request=${service}#cta`;
}
