import { useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Blocks, Boxes, Layers, Sparkles } from "lucide-react";
import type { Lang } from "@/i18n/translations";
import { FAQ } from "../data/faq";
import { FEATURED_SLUG, STOREFRONT_ITEMS, ITEM_BY_SLUG } from "../data/items";

import ItemCard from "../components/ItemCard";
import DemoStage from "../components/DemoStage";
import { FeatureRequest, OfferSelector } from "../components/Forms";
import Plans from "../components/Plans";
import { PageFaq, Pill, Reveal, Seam, Section, SectionHead } from "../components/Primitives";
import { defaultValues, sortItems } from "../lib/item";
import { faqPath, guidePath, itemPath, typePath } from "../lib/paths";
import { applySeo, breadcrumb, faqLd, homeDescription, homeTitle, homeUrl, itemListLd } from "../lib/seo";

/**
 * Pagina principală Produse Avyron.
 *
 * Ordinea secțiunilor urmează drumul unei conversii: impresie → găsesc →
 * încerc → înțeleg ce primesc → aleg planul → cer ce lipsește → întrebări →
 * documentație. Fiecare secțiune își anunță nuanța, iar trecerile sunt linii
 * de lumină și reveal-uri de 16px — nimic care să întrerupă citirea.
 */


const HOME_CATALOG_ITEMS = sortItems(STOREFRONT_ITEMS, "popular");

export default function Home({ lang }: { lang: Lang }) {
  const ro = lang === "ro";
  const featured = ITEM_BY_SLUG.get(FEATURED_SLUG)!;
  const faqTop = useMemo(() => FAQ.filter(entry => ["cumparare-separata", "factura-firma", "proiecte-clienti", "echipa"].includes(entry.id)), []);

  useEffect(() => {
    void applySeo({
      title: homeTitle(lang),
      description: homeDescription(lang),
      path: homeUrl(lang),
      lang,
      image: lang === "ro" ? "/og/produse/logo-studio-3d.jpg" : "/og/produse/logo-studio-3d-en.jpg",
      imageAlt: ro
        ? "Catalogul Avyron de identitate vizuală"
        : "Avyron catalogue of visual identity products",
      jsonLd: [
        ["collection", itemListLd(lang, HOME_CATALOG_ITEMS, homeTitle(lang), homeUrl(lang))],
        ["breadcrumb", breadcrumb(lang, [{ name: ro ? "Produse Avyron" : "Avyron Products", path: homeUrl(lang) }])],
        ["faq", faqLd(faqTop.map((entry) => ({ q: entry.q[lang], a: entry.a[lang] })))],
      ],
    });
  }, [lang, ro, faqTop]);

  return (
    <div className="pb-16">
      {/* 1 — Hero */}
      <Section id="hero" hue={265} label={ro ? "Produse Avyron" : "Avyron Products"}>
        <Reveal immediate className="text-center">
          <p className="pa-mono text-[11px] uppercase tracking-[0.28em] text-brand">{ro ? "Produse digitale AVYRON" : "AVYRON digital products"}</p>
          <h1 className="mx-auto mt-4 max-w-4xl font-display text-[2.1rem] font-extrabold leading-[1.02] tracking-tight sm:text-5xl lg:text-[3.6rem]">
            {ro ? "Identitate vizuală " : "Visual identity "}
            <span className="pa-text-grad">{ro ? "pentru proiecte digitale" : "for digital projects"}</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            {homeDescription(lang)}
          </p>
        </Reveal>

        <Reveal index={3} className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <a href="#produse-disponibile" className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-brand to-brand-2 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_16px_40px_-20px_hsl(264_90%_60%)]" data-ripple>
            {ro ? "Vezi produsele" : "Browse the products"} <ArrowRight className="size-4" aria-hidden />
          </a>
          <a href="#parteneriate" className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 px-5 py-2.5 text-sm font-semibold text-foreground" data-ripple>
            {ro ? "Parteneriate de la 0 lei" : "Partnerships from 0 lei"}
          </a>
        </Reveal>
      </Section>

      <Seam />

      {/* 2 — Produsul principal: Logo Studio */}
      <Section id="catalog" hue={330}>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-center">
          <Reveal immediate>
            <span id="logo" className="scroll-mt-24"/><Pill tone="new">{ro ? "Produs principal" : "Flagship product"}</Pill>
            <h2 className="mt-3 font-display text-2xl font-bold leading-tight tracking-tight sm:text-3xl lg:text-[2.4rem]">{featured.name[lang]}</h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">{featured.short[lang]}</p>
            <ul className="mt-4 grid list-none gap-1.5 p-0 text-[13px] text-muted-foreground">
              {featured.features[lang].map((feature) => (
                <li key={feature} className="flex gap-2">
                  <Sparkles className="mt-0.5 size-3.5 shrink-0 text-pink-300" aria-hidden />
                  {feature}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to={itemPath(lang, featured)} className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-pink-400 to-brand px-4 py-2.5 text-sm font-semibold text-white" data-ripple>
                {ro ? "Deschide Logo Studio" : "Open Logo Studio"} <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link to={typePath(lang, "logo")} className="inline-flex items-center rounded-full border border-foreground/15 px-4 py-2.5 text-sm font-semibold text-foreground" data-ripple>
                {ro ? "Vreau logo desenat de echipă" : "I want a logo drawn by the team"}
              </Link>
            </div>
          </Reveal>
          <Reveal index={1}>
            <div className="pa-edge overflow-hidden rounded-3xl border border-foreground/10" style={{ "--pa-hue": 330 } as never}>
              <DemoStage item={featured} values={defaultValues(featured)} lang={lang} className="h-[300px] sm:h-[380px]" />
            </div>
          </Reveal>
        </div>
      </Section>

      <Seam />

      <Section id="produse-disponibile" hue={275}>
        <SectionHead eyebrow={ro ? "Catalog" : "Catalogue"} title={ro ? "Produse disponibile" : "Available products"}
          lead={ro ? "Explorează produsele de identitate vizuală și vezi ce poți crea sau descărca." : "Explore the visual identity products and see what you can create or download."} />
        <div className="grid gap-3 sm:grid-cols-2">
          {HOME_CATALOG_ITEMS.map((item, index) => <ItemCard key={item.slug} item={item} lang={lang} index={index} />)}
        </div>
      </Section>

      <Seam />

      {/* 8 — Parteneriate */}
      <Section id="parteneriate" hue={150}>
        <SectionHead
          eyebrow={ro ? "Parteneriate AVY" : "AVY partnerships"}
          title={ro ? "Alege accesul potrivit proiectului" : "Choose access for your project"}
          lead={ro ? "Compară planurile după limitele de utilizare și drepturile incluse." : "Compare plans by their usage limits and included access."}
        />
        <Plans lang={lang} />
      </Section>

      <Seam />

      {/* 9 — Selectorul universal */}
      <Section id="selector" hue={200}>
        <SectionHead
          eyebrow={ro ? "Tot ce putem face" : "Everything we can do"}
          title={ro ? "Bifează ce te interesează, fără cont și fără costuri" : "Tick what interests you — no account, no cost"}
          lead={ro ? "Serviciile agenției, integrările și produsele digitale, cu specificațiile minime. Primești un singur răspuns, cu ce recomandăm pentru cazul tău." : "The agency's services, the integrations and the digital products, with their minimum specs. You get one reply with what we recommend for your case."}
        />
        <OfferSelector lang={lang} />
      </Section>

      <Seam />

      {/* 10 — Solicită o funcție */}
      <Section id="cerere" hue={195}>
        <Reveal>
          <FeatureRequest lang={lang} />
        </Reveal>
      </Section>

      <Seam />

      {/* 11 — Întrebări frecvente */}
      <Section id="intrebari" hue={220}>
        <SectionHead
          eyebrow={ro ? "Întrebări frecvente" : "Frequently asked"}
          title={ro ? "Limite, licență, facturi — pe scurt" : "Limits, licence, invoices — in short"}
          right={
            <Link to={faqPath(lang)} className="pa-glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold text-foreground">
              {ro ? `Toate cele ${FAQ.length} întrebări` : `All ${FAQ.length} questions`} <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        />
        <Reveal>
          <PageFaq items={faqTop.map((entry) => ({ id: `q-${entry.id}`, q: entry.q[lang], a: entry.a[lang] }))} />
        </Reveal>
      </Section>

      <Seam />

      {/* 12 — Plăci finale */}
      <Section id="documentatie" hue={265}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Blocks, to: guidePath(lang, "introducere"), ro: ["Introducere", "Ce sunt produsele și cum se folosesc"], en: ["Introduction", "What the products are and how to use them"] },
            { icon: Sparkles, to: guidePath(lang, "de-ce"), ro: ["De ce Avyron Products", "Standardele pe care le ținem"], en: ["Why Avyron Products", "The standards we hold"] },
            { icon: Layers, to: guidePath(lang, "licente"), ro: ["Licențe și utilizare", "Ce poți face cu ce descarci"], en: ["Licence and use", "What you may do with what you download"] },
            { icon: Boxes, to: guidePath(lang, "instalare"), ro: ["Ghid de instalare", "CLI, cod, MCP și prompt AI"], en: ["Installation guide", "CLI, code, MCP and AI prompt"] },
          ].map((tile, index) => (
            <Reveal key={tile.ro[0]} index={index}>
              <Link to={tile.to} className="pa-glass flex h-full flex-col rounded-2xl p-4 transition hover:-translate-y-0.5">
                <tile.icon className="size-5 text-brand" aria-hidden />
                <p className="mt-3 font-display text-sm font-bold text-foreground">{ro ? tile.ro[0] : tile.en[0]}</p>
                <p className="mt-1 text-xs text-muted-foreground">{ro ? tile.ro[1] : tile.en[1]}</p>
                <ArrowRight className="mt-3 size-4 text-muted-foreground/60" aria-hidden />
              </Link>
            </Reveal>
          ))}
        </div>
      </Section>
    </div>
  );
}
