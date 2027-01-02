import { renderToString } from "react-dom/server";
import { Product } from "./Product";
import { wm, origin, type Lang } from "@/shared/webmetry";
import { intro } from "./content";
export function render(lang: Lang, js: string, css: string) {
  const url = origin + wm.paths[lang];
  const title =
    lang === "ro"
      ? "Audit SEO gratuit și analiza performanței site-ului | Webmetry"
      : "Free Website Audit for SEO &amp; Performance | Webmetry";
  const description = intro[lang],
    card = origin + "/_wm/card.svg";
  const schema = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: wm.name,
    url,
    inLanguage: lang,
    publisher: { "@type": "Organization", name: "AVYRON", url: wm.account },
  };
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow"><title>${title}</title><meta name="description" content="${description}"><link rel="canonical" href="${url}"><link rel="alternate" hreflang="ro" href="${origin}/"><link rel="alternate" hreflang="en" href="${origin}/en"><link rel="alternate" hreflang="x-default" href="${origin}/"><meta property="og:url" content="${url}"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:type" content="website"><meta property="og:image" content="${card}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${card}"><link rel="stylesheet" href="/_wm/${css}"><script type="application/ld+json">${JSON.stringify(schema)}</script></head><body><div id="root">${renderToString(<Product initial={lang} />)}</div><script type="module" src="/_wm/${js}"></script></body></html>`;
}
