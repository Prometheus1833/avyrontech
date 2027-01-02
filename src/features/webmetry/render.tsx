import { renderToString, renderToStaticMarkup } from "react-dom/server";
import { Product } from "./Product";
import { wm, origin, type Lang } from "@/shared/webmetry";
import { guides, topics, guidePath, type Topic } from "@/shared/webmetryGuides";
import { Article } from "./Guides";
import { Footer } from "./Navigation";
import { Mark } from "./Brand";
import { intro } from "./content";
export { topics };
export function emblem(size: number) {
  return renderToStaticMarkup(<Mark id="wm" size={size} />);
}
export function render(lang: Lang, js: string, css: string, topic?: Topic) {
  const local = (l: Lang) =>
    origin + (topic ? guidePath(l, topic) : wm.paths[l]);
  const url = local(lang),
    ro = lang === "ro";
  const title =
    (topic
      ? guides[topic][lang][1]
      : ro
        ? "Audit SEO gratuit și analiza performanței site-ului"
        : "Free Website Audit for SEO & Performance") + " | Webmetry";
  const description = topic ? guides[topic][lang][2] : intro[lang],
    card = origin + "/_wm/card-" + lang + ".png";
  const publisher = {
    "@type": "Organization",
    name: "AVYRON",
    url: wm.account,
  };
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": topic ? "Article" : "WebApplication",
        name: topic ? title : wm.name,
        url,
        description,
        inLanguage: lang,
        publisher,
        image: card,
        ...(topic
          ? {
              headline: guides[topic][lang][1],
              author: publisher,
              citation: guides[topic].reference,
              mainEntityOfPage: url,
            }
          : {
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              featureList: topics.map((k) => guides[k][lang][1]),
            }),
      },
      ...(topic
        ? [
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                {
                  "@type": "ListItem",
                  position: 1,
                  name: wm.name,
                  item: origin + wm.paths[lang],
                },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: guides[topic][lang][1],
                  item: url,
                },
              ],
            },
          ]
        : []),
    ],
  };
  const page = topic ? (
    <>
      <Article topic={topic} lang={lang} />
      <Footer lang={lang} t={(a, b) => (ro ? a : b)} />
    </>
  ) : (
    <Product initial={lang} />
  );
  const attr = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow"><title>${attr(title)}</title><meta name="description" content="${attr(description)}"><link rel="icon" type="image/svg+xml" href="/_wm/w.svg"><link rel="canonical" href="${url}"><link rel="alternate" hreflang="ro" href="${local("ro")}"><link rel="alternate" hreflang="en" href="${local("en")}"><link rel="alternate" hreflang="x-default" href="${local("ro")}"><meta property="og:url" content="${url}"><meta property="og:title" content="${attr(title)}"><meta property="og:description" content="${attr(description)}"><meta property="og:site_name" content="Webmetry"><meta property="og:locale" content="${ro ? "ro_RO" : "en_US"}"><meta property="og:type" content="${topic ? "article" : "website"}"><meta property="og:image" content="${card}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Webmetry by AVYRON"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${card}"><link rel="stylesheet" href="/_wm/${css}"><script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script></head><body><div id="root">${renderToString(page)}</div><script type="module" src="/_wm/${js}"></script></body></html>`;
}
