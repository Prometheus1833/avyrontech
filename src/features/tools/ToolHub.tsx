import { useEffect, useMemo, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { setPageMeta, setJsonLd } from "@/lib/seo";
import Footer from "@/components/site/Footer";
import { ITEM_BY_SLUG } from "../produse/data/items";
import ProductPoster from "../produse/components/ProductPoster";
import {
  PRODUCT_HUB_LOCALES,
  type ProductHubLocale,
} from "../produse/data/productLocales";
import { TOOL_COPY, TOOL_GROUPS, TOOL_PATHS } from "./locales";
import { useToolDirectory } from "./useToolDirectory";
import "./tools.css";

export default function ToolHub({ lang }: { lang: ProductHubLocale }) {
  const copy = TOOL_COPY[lang];
  const editorLang = lang === "ro" ? "ro" : "en";
  const directory = useToolDirectory();
  const locale = PRODUCT_HUB_LOCALES.find((entry) => entry.code === lang)!;
  const path = TOOL_PATHS[lang];
  const title = copy.name + " AVYRON | " + copy.groups.join(" · ");
  const groups = useMemo(() => {
    const labels = Object.fromEntries(
      TOOL_GROUPS.flat().map((slug, index) => [slug, copy.names?.[index]]),
    );
    return TOOL_GROUPS.map((slugs) =>
      slugs
        .filter((slug) => !directory || directory[slug])
        .map((slug) => {
          const item = ITEM_BY_SLUG.get(slug)!;
          const name =
            labels[slug] ??
            directory?.[slug]?.[editorLang === "ro" ? "name_ro" : "name_en"] ??
            item.name[editorLang];
          return { slug, item, name };
        }),
    );
  }, [copy, directory, editorLang]);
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
        <Link to={lang === "ro" ? "/" : "/en"} className="tool-wordmark">
          AVYRON
        </Link>
        <nav aria-label={locale.nativeName} className="tool-langs">
          {PRODUCT_HUB_LOCALES.map((entry) => (
            <Link
              key={entry.code}
              to={TOOL_PATHS[entry.code]}
              hrefLang={entry.code}
              lang={entry.code}
              aria-current={lang === entry.code ? "page" : undefined}
              aria-label={entry.nativeName}
            >
              {entry.code.toUpperCase()}
            </Link>
          ))}
        </nav>
      </header>
      <main className="tool-wrap">
        <section className="tool-hero">
          <div>
            <h1>{copy.name}</h1>
            <p>{copy.lead}</p>
            <div className="tool-jumps">
              {copy.groups.map((group, i) => (
                <a key={group} href={"#group-" + i}>
                  {group}
                  <ArrowDownRight size={15} />
                </a>
              ))}
            </div>
          </div>
          <div aria-hidden className="tool-art">
            <img
              src="/previews/produse/generator-favicon.webp"
              width="480"
              height="300"
              alt=""
            />
            <img
              src="/previews/produse/generator-palete-contrast.webp"
              width="480"
              height="300"
              alt=""
            />
          </div>
        </section>
        {groups.map(
          (entries, i) =>
            entries.length > 0 && (
              <section
                id={"group-" + i}
                className="tool-group"
                key={copy.groups[i]}
              >
                <h2>{copy.groups[i]}</h2>
                <div className="tool-grid">
                  {entries.map(({ slug, item, name }) => {
                    return (
                      <article
                        key={slug}
                        style={{ "--hue": item.hue } as CSSProperties}
                      >
                        <Link
                          aria-label={name}
                          to={TOOL_PATHS[editorLang] + "/" + slug}
                        >
                          <div className="tool-poster">
                            <ProductPoster item={item} />
                          </div>
                          <div className="tool-card-text">
                            <h3>{name}</h3>
                            {!copy.names && <p>{item.short[editorLang]}</p>}
                            <span>
                              {copy.editors}
                              <ArrowUpRight size={16} />
                            </span>
                          </div>
                        </Link>
                      </article>
                    );
                  })}
                </div>
              </section>
            ),
        )}
      </main>
      <Footer />
    </div>
  );
}
