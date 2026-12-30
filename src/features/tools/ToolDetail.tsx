import { lazy, Suspense, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { BASE_URL, setPageMeta, setJsonLd } from "@/lib/seo";
import Footer from "@/components/site/Footer";
import GuestDigitalPurchase from "@/components/GuestDigitalPurchase";
import NotFound from "@/pages/NotFound";
import { ITEM_BY_SLUG } from "../produse/data/items";
import type { CatalogItem } from "../produse/data/types";
import { PRODUCT_SEARCH_COPY } from "../produse/data/searchCopy";
import { DEMOS } from "../produse/demos/registry";
import ExportToolGate from "../produse/components/ExportToolGate";
import { exportTools } from "../produse/data/exportTools";
import { defaultValues } from "../produse/lib/item";
import { breadcrumb, productOgImage } from "../produse/lib/seo";
import { SERVICE_ROUTES } from "@/data/serviceRoutes";
import { getAlternatesFor } from "@/i18n/routes";
import { TOOL_PATHS, TOOL_GROUPS } from "./locales";
import { useToolDirectory } from "./useToolDirectory";
import "./tools.css";

const Favicon = lazy(() => import("../produse/source/FaviconStudio"));
const GetModal = lazy(() => import("../produse/components/GetModal"));
const EditorPanel = lazy(() => import("../produse/components/EditorPanel"));
type Lang = "ro" | "en";

// Only link to registered public offers. Editor inputs never enter the URL.
const nextSteps: Record<string, { path: string; ro: string; en: string }> = {
  "calculator-cost-proiect": {
    path: SERVICE_ROUTES.website.ro,
    ro: "Vezi ce include un site de prezentare și cere o ofertă",
    en: "Explore business website options and request a quote",
  },
  "calculator-tva": {
    path: SERVICE_ROUTES.onlineStore.ro,
    ro: "Cum integrăm prețurile și facturarea în magazinul online",
    en: "Explore pricing and invoicing integrations for your store",
  },
  "convertor-csv-json": {
    path: SERVICE_ROUTES.apps.ro,
    ro: "Discută automatizarea importului în aplicația ta",
    en: "Discuss automated imports for your application",
  },
  "generator-cod-qr": {
    path: "/meniu-digital",
    ro: "Pregătește un meniu digital pentru restaurant în AVY Studio",
    en: "Plan a digital restaurant menu in AVY Studio",
  },
  "generator-favicon": {
    path: "/logo-profesional",
    ro: "Explorează designul unui logo în AVY Studio",
    en: "Explore professional logo design in AVY Studio",
  },
  "generator-json-ld": {
    path: SERVICE_ROUTES.seoAi.ro,
    ro: "Vezi cum verificăm paginile și indexarea în Google",
    en: "See how we review your pages and Google indexing",
  },
  "generator-meta-tag": {
    path: SERVICE_ROUTES.seoAi.ro,
    ro: "Cere o analiză SEO a paginilor comerciale",
    en: "Request an SEO review of your commercial pages",
  },
  "generator-palete-contrast": {
    path: SERVICE_ROUTES.socialIdentity.ro,
    ro: "Folosește paleta în identitatea vizuală pentru social media",
    en: "Apply your palette to a social media identity",
  },
  "optimizator-imagini-webp": {
    path: SERVICE_ROUTES.audit.ro,
    ro: "Verifică viteza paginii după optimizarea imaginilor",
    en: "Check page speed after optimising your images",
  },
  "validator-iban": {
    path: SERVICE_ROUTES.apps.ro,
    ro: "Discută validarea datelor în formularele aplicației",
    en: "Discuss input validation for your web application",
  },
  "verificator-contrast": {
    path: SERVICE_ROUTES.audit.ro,
    ro: "Continuă cu verificarea accesibilității site-ului",
    en: "Check your website for other accessibility issues",
  },
};

export default function ToolDetail({ lang }: { lang: Lang }) {
  const { slug } = useParams();
  const directory = useToolDirectory();
  const item = ITEM_BY_SLUG.get(slug ?? "");
  if (!item || item.type !== "tool" || (directory && !directory[item.slug]))
    return <NotFound />;
  const live = directory?.[item.slug];
  const published = live
    ? {
        ...item,
        name: { ro: live.name_ro, en: live.name_en },
        access: live.access,
        priceRon:
          live.price_ron_cents == null ? undefined : live.price_ron_cents / 100,
      }
    : item;
  return (
    <Workspace
      key={item.slug + lang}
      item={published}
      lang={lang}
      name={published.name[lang]}
    />
  );
}

function Workspace({
  item,
  lang,
  name,
}: {
  item: CatalogItem;
  lang: Lang;
  name: string;
}) {
  const ro = lang === "ro";
  const hub = ro ? "Unelte" : "Tools";
  const path = TOOL_PATHS[lang] + "/" + item.slug;
  const alt = ro ? "en" : "ro";
  const editorial =
    PRODUCT_SEARCH_COPY[item.slug as keyof typeof PRODUCT_SEARCH_COPY]?.[lang];
  const [values, setValues] = useState(() => defaultValues(item));
  const [getOpen, setGetOpen] = useState(false);
  const title = (editorial?.title ?? name) + " | AVYRON";
  const description = editorial?.description ?? item.short[lang];
  const step = nextSteps[item.slug];
  const destination = step && getAlternatesFor(step.path)?.[lang];
  const Demo = DEMOS[item.demo!];
  const editor =
    item.slug === "generator-favicon" ? (
      <Favicon
        lang={lang}
        initial={String(defaultValues(item).text ?? "AV")}
        onTextChange={(text) => setValues((prev) => ({ ...prev, text }))}
      />
    ) : (
      <Demo values={values} lang={lang} active />
    );
  useEffect(() => {
    setPageMeta({
      title,
      description,
      path,
      alternates: {
        ro: TOOL_PATHS.ro + "/" + item.slug,
        en: TOOL_PATHS.en + "/" + item.slug,
      },
      image: productOgImage(lang, item),
      imageAlt: name,
    });
    setJsonLd("tools-application", {
      "@type": "WebApplication",
      name,
      description,
      url: BASE_URL + path,
      "@id": BASE_URL + path + "#application",
      publisher: { "@id": BASE_URL + "/#organization" },
      inLanguage: lang,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Web",
      browserRequirements: ro
        ? "Browser cu JavaScript"
        : "Browser with JavaScript",
    });
    setJsonLd(
      "tools-breadcrumb",
      breadcrumb(lang, [
        { name: hub, path: TOOL_PATHS[lang] },
        { name, path },
      ]),
    );
    const anchor = window.location.hash.slice(1);
    if (anchor) document.getElementById(anchor)?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [title, description, path, item, lang, name, hub, ro]);
  return (
    <div className="tool-shell">
      <header className="tool-top">
        <Link to={ro ? "/" : "/en"} className="tool-wordmark">
          AVYRON
        </Link>
        <Link
          to={TOOL_PATHS[alt] + "/" + item.slug}
          hrefLang={alt}
          lang={alt}
          className="rounded-full border px-4 py-2 text-sm"
        >
          {ro ? "English" : "Română"}
        </Link>
      </header>
      <main className="tool-wrap py-8 sm:py-12">
        <Link
          className="inline-flex items-center gap-2 text-sm font-medium"
          to={TOOL_PATHS[lang]}
        >
          <ArrowLeft size={16} />
          {hub}
        </Link>
        <h1 className="mt-5 max-w-4xl font-display text-4xl font-bold tracking-tight sm:text-6xl">
          {name}
        </h1>
        <p className="tool-intro">{item.short[lang]}</p>
        <div className="mt-7 grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(16rem,1fr)]">
          <section
            id={item.slug === "generator-favicon" ? "favicon-editor" : "editor"}
            className="tool-workspace dark"
            aria-label={ro ? "Spațiu de lucru" : "Workspace"}
          >
            <Suspense
              fallback={
                <p role="status">
                  {ro ? "Se deschide editorul…" : "Opening editor…"}
                </p>
              }
            >
              {exportTools.has(item.slug) ? (
                <ExportToolGate lang={lang}>{editor}</ExportToolGate>
              ) : (
                editor
              )}
              {item.props?.length && item.slug !== "generator-favicon" ? (
                <details className="mt-4 border-t border-white/20 pt-3">
                  <summary>{ro ? "Setări" : "Settings"}</summary>
                  <EditorPanel
                    item={item}
                    values={values}
                    onChange={setValues}
                    lang={lang}
                  />
                </details>
              ) : null}
            </Suspense>
          </section>
          <aside className="rounded-2xl border p-5">
            <h2 className="text-xl font-semibold">
              {ro ? "Ce poți face" : "What you can do"}
            </h2>
            <ul className="my-4 list-disc space-y-2 pl-5 text-sm leading-relaxed">
              {item.features[lang].map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <button
              type="button"
              className="rounded-full border px-4 py-2 text-sm font-semibold"
              onClick={() => setGetOpen(true)}
            >
              {ro ? "Acces și integrare" : "Access and integration"}
            </button>
            <GuestDigitalPurchase item={item.slug} lang={lang} />
          </aside>
        </div>
        <section className="my-10 max-w-3xl">
          <h2 className="text-2xl font-bold">
            {editorial?.question ??
              (ro ? "Cum folosești rezultatul" : "Using your result")}
          </h2>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            {editorial?.answer ?? item.desc[lang]}
            {destination && (
              <> <Link to={destination} className="font-semibold underline underline-offset-4">{step[lang]}</Link></>
            )}
          </p>
        </section>
        <nav
          className="tool-jumps"
          aria-label={ro ? "Unelte similare" : "Related tools"}
        >
          {TOOL_GROUPS.find((group) => group.includes(item.slug))
            ?.filter((slug) => slug !== item.slug)
            .map((slug) => (
              <Link key={slug} to={TOOL_PATHS[lang] + "/" + slug}>
                {ITEM_BY_SLUG.get(slug)!.name[lang]}
              </Link>
            ))}
        </nav>
      </main>
      <Footer />
      {getOpen && (
        <Suspense fallback={null}>
          <GetModal
            item={item}
            lang={lang}
            values={values}
            open
            onClose={() => setGetOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
