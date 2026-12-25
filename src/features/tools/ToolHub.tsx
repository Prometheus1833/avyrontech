import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, Braces, Calculator, ChevronDown, Globe2, Palette, Search, X } from "lucide-react";
import { setPageMeta, setJsonLd } from "@/lib/seo";
import Footer from "@/components/site/Footer";
import PageBackLink from "@/components/site/PageBackLink";
import logo from "@/assets/avyron-logo.webp";
import { TOOL_BY_SLUG } from "../produse/data/toolItems";
import ProductPoster from "../produse/components/ProductPoster";
import { PRODUCT_HUB_LOCALES, type ProductHubLocale } from "../produse/data/productLocales";
import { TOOL_COPY, TOOL_GROUPS, TOOL_PATHS } from "./locales";
import { useToolDirectory } from "./useToolDirectory";
import "./tools.css";

const categories = [
  { id: "group-0", icon: Palette },
  { id: "group-1", icon: Braces },
  { id: "group-2", icon: Calculator },
];

const normalize = (value: string) =>
  value.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

export default function ToolHub({ lang }: { lang: ProductHubLocale }) {
  const copy = TOOL_COPY[lang];
  const editorLang = lang === "ro" ? "ro" : "en";
  const home = lang === "ro" ? "/" : "/en";
  const directory = useToolDirectory();
  const locale = PRODUCT_HUB_LOCALES.find((entry) => entry.code === lang)!;
  const path = TOOL_PATHS[lang];
  const title = copy.title + " | AVYRON";
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const languageRef = useRef<HTMLDetailsElement>(null);
  const groups = useMemo(() => {
    return TOOL_GROUPS.map((slugs) =>
      slugs
        .filter((slug) => !directory || directory[slug])
        .map((slug) => {
          const item = TOOL_BY_SLUG.get(slug)!;
          const translated = copy.tools?.[slug];
          const name =
            translated?.name ??
            directory?.[slug]?.[editorLang === "ro" ? "name_ro" : "name_en"] ??
            item.name[editorLang];
          return { slug, item, name, description: translated?.description ?? item.short[editorLang] };
        }),
    );
  }, [copy, directory, editorLang]);
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  const searching = terms.length > 0;
  const visibleGroups = groups.map((entries) => entries.filter(({ slug, item, name, description }) => {
    const text = normalize([name, slug.replace(/-/g, " "), description, item.short[editorLang], ...item.keywords[editorLang]].join(" "));
    return terms.every((term) => text.includes(term));
  }));
  const resultCount = visibleGroups.flat().length;

  useEffect(() => {
    setPageMeta({
      title,
      description: copy.lead,
      path,
      locale: locale.ogLocale,
      alternates: { ...TOOL_PATHS, "x-default": TOOL_PATHS.en },
      image: "/og/produse/generator-favicon.jpg",
    });
    setJsonLd("tools-directory", {
      "@type": "CollectionPage",
      name: title,
      description: copy.lead,
      url: "https://avyron.ro" + path,
      inLanguage: lang,
      mainEntity: {
        "@type": "ItemList",
        itemListElement: groups.flat().map(({ slug, name }, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name,
          url: "https://avyron.ro" + TOOL_PATHS[editorLang] + "/" + slug,
        })),
      },
    });

    document.documentElement.lang = lang;
    const timer = window.setTimeout(() => {
      document.documentElement.lang = lang;
    }, 0);
    return () => clearTimeout(timer);
  }, [lang, locale, path, title, copy, editorLang, groups]);

  return (
    <div className="tool-shell">
      <header className="tool-top">
        <Link to={home} className="tool-wordmark tool-brand">
          <img src={logo} width={30} height={30} alt="" />
          AVYRON
        </Link>
        <details ref={languageRef} className="tool-language-menu">
          <summary>
            <Globe2 size={16} aria-hidden />
            <span lang={lang}>{locale.nativeName}</span>
            <ChevronDown size={14} aria-hidden />
          </summary>
          <nav aria-label={copy.language} className="tool-langs">
            {PRODUCT_HUB_LOCALES.map((entry) => (
              <Link
                key={entry.code}
                to={TOOL_PATHS[entry.code]}
                hrefLang={entry.code}
                lang={entry.code}
                aria-current={lang === entry.code ? "page" : undefined}
                onClick={() => {
                  setQuery("");
                  if (languageRef.current) languageRef.current.open = false;
                }}
              >
                {entry.nativeName}
              </Link>
            ))}
          </nav>
        </details>
      </header>
      <main className="tool-wrap" data-tool-directory>
        <div className="tool-back">
          <PageBackLink to={home} label={copy.back} className="min-h-11" />
        </div>
        <section className="tool-hero" aria-labelledby="tools-title">
          <div className="tool-hero-content">
            <h1 id="tools-title">{copy.name} <span>AVYRON</span></h1>
            <p>{copy.lead}</p>
            <div className="tool-search" role="search" aria-label={copy.search}>
              <label className="sr-only" htmlFor="tools-search">{copy.search}</label>
              <Search size={20} aria-hidden />
              <input
                ref={inputRef}
                id="tools-search"
                type="search"
                placeholder={copy.search}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                maxLength={100}
              />
              {query && (
                <button type="button" aria-label={copy.clear} onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}>
                  <X size={18} aria-hidden />
                </button>
              )}
            </div>
          </div>
          <nav className="tool-jumps" aria-label={copy.menu}>
            {categories.map(({ id, icon: Icon }, index) =>
              visibleGroups[index].length > 0 && (
                <a key={id} href={"#" + id}>
                  <span className="tool-category-icon"><Icon size={20} aria-hidden /></span>
                  <span>{copy.groups[index]}</span>
                  <ArrowDownRight size={17} aria-hidden />
                </a>
              ),
            )}
          </nav>
        </section>
        <p className="tool-results" role="status">
          {searching && (resultCount > 0 ? copy.results.replace("{count}", String(resultCount)) : copy.empty)}
          {!searching && resultCount === 0 && copy.unavailable}
        </p>
        {visibleGroups.map(
          (entries, i) =>
            entries.length > 0 && (
              <section
                id={categories[i].id}
                className="tool-group"
                aria-labelledby={categories[i].id + "-title"}
                key={categories[i].id}
              >
                <h2 id={categories[i].id + "-title"}>{copy.groups[i]}</h2>
                <div className="tool-grid">
                  {entries.map(({ slug, item, name, description }) => (
                    <article key={slug} style={{ "--hue": item.hue } as CSSProperties}>
                      <Link aria-label={name} to={TOOL_PATHS[editorLang] + "/" + slug} hrefLang={editorLang}>
                        <div className="tool-poster"><ProductPoster item={item} /></div>
                        <div className="tool-card-text">
                          <h3>{name}</h3>
                          <p>{description}</p>
                          {copy.editors && <span>{copy.editors}</span>}
                        </div>
                        <ArrowUpRight size={17} className="tool-card-arrow" aria-hidden />
                      </Link>
                    </article>
                  ))}
                </div>
              </section>
            ),
        )}
      </main>
      <Footer />
    </div>
  );
}
