import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Footer from "@/components/site/Footer";
import PageBackLink from "@/components/site/PageBackLink";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown } from "lucide-react";

import ContextBar from "@/components/biblioteca/ContextBar";
import SectionNav from "@/components/biblioteca/SectionNav";
import ServiceSection from "@/components/biblioteca/ServiceSection";
import BriefBar from "@/components/biblioteca/BriefBar";
import ClosingCta from "@/components/biblioteca/ClosingCta";
import Preloader from "@/components/biblioteca/Preloader";
import { useBrief } from "@/components/biblioteca/useBrief";
import { useLenis } from "@/components/biblioteca/useLenis";
import { useSignals } from "@/components/biblioteca/useSignals";
import type { LibrarySection } from "@/data/bibliotecaCatalog";
import { loadMemberLibrary } from "@/lib/memberLibrary";
import { detectTier, type QualityTier } from "@/lib/stage/capability";
import { pulseWarp, stageScroll } from "@/lib/stage/scrollState";
import { useLang } from "@/i18n/LanguageContext";
import logo from "@/assets/avyron-logo.jpg";

const Backdrop = lazyWithRetry(() => import("@/components/biblioteca/effects/Backdrop"));

const PATHS = { ro: "/biblioteca", en: "/en/library" };

/**
 * Biblioteca Avyron.
 *
 * Vitrina de efecte, organizată pe ordinea produselor din site. Se intră din
 * pagina unui serviciu, se aterizează direct în secțiunea potrivită, iar la
 * final opțiunile alese pleacă spre cererea de ofertă cu denumirile publice.
 *
 * Trei reguli care țin pagina în bugetul de performanță: un singur context
 * WebGL pentru fundal, demo-urile se încarcă abia când secțiunea se apropie,
 * iar tot textul e în HTML de la început — fără canvas, pagina rămâne
 * completă după autentificare.
 */
function LibraryContents({ sections }: { sections: LibrarySection[] }) {
  const byId = useMemo(() => new Map(sections.map(section => [section.id, section])), [sections]);
  const effects = useMemo(() => new Map(sections.flatMap(section =>
    section.effects.map(effect => [effect.code, effect] as const))), [sections]);
  const { lang } = useLang();
  const [params] = useSearchParams();
  const [tier] = useState<QualityTier>(() => detectTier());
  const [loading, setLoading] = useState(true);
  const [backdropReady, setBackdropReady] = useState(false);
  const [activeId, setActiveId] = useState(sections[0].id);
  const [activeDemo, setActiveDemo] = useState<string | null>(null);
  const { codes, toggle, remove } = useBrief();

  const lenisRef = useLenis(!loading);

  const origin: LibrarySection | null = useMemo(() => {
    const slug = params.get("de-la") ?? params.get("from") ?? "";
    return byId.get(slug) ?? null;
  }, [params, byId]);

  useSignals({
    enabled: !loading,
    lang,
    tier,
    briefCount: codes.length,
    activeDemo,
  });

  // Metadate și date structurate. Textul catalogului e deja în DOM, deci ce
  // adăugăm aici doar îl explicitează pentru motoarele de căutare.
  useEffect(() => {
    const title =
      lang === "ro"
        ? "Biblioteca Avyron — experiențe pentru produse digitale"
        : "Avyron Library — experiences for digital products";
    const description =
      lang === "ro"
        ? "Explorează demonstrații și direcții de interacțiune pentru website-uri, magazine online, aplicații și automatizări AI, adaptate fiecărui proiect."
        : "Explore demos and interaction directions for websites, online stores, applications and AI automation, adapted to each project.";

    void Promise.all([import("@/lib/seo"), import("@/lib/structuredData")]).then(
      ([{ setPageMeta, setJsonLd }, { breadcrumbLd }]) => {
        setPageMeta({
          title,
          description,
          path: PATHS[lang],
          alternates: PATHS,
          robots: "noindex, nofollow",
        });

        setJsonLd("biblioteca-collection", {
          "@type": "CollectionPage",
          name: title,
          description,
          inLanguage: lang === "ro" ? "ro-RO" : "en-US",
          hasPart: sections.map((section) => ({
            "@type": "ItemList",
            name: section.name[lang],
            numberOfItems: section.effects.length,
              itemListElement: section.effects.map((effect, index) => ({
                "@type": "ListItem",
                position: index + 1,
                item: {
                  "@type": "CreativeWork",
                  name: effect.name[lang],
                  description: effect.desc[lang],
              },
            })),
          })),
        });

        setJsonLd(
          "biblioteca-breadcrumb",
          breadcrumbLd([
            { name: lang === "ro" ? "Acasă" : "Home", path: lang === "ro" ? "/" : "/en" },
            { name: lang === "ro" ? "Bibliotecă" : "Library", path: PATHS[lang] },
          ]),
        );
      },
    );
  }, [lang, sections]);

  // Pagina e întunecată indiferent de tema site-ului: anunțăm browserul, ca
  // scrollbar-ul și controalele native să nu rămână albe.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.colorScheme;
    root.style.colorScheme = "dark";
    return () => {
      root.style.colorScheme = previous;
    };
  }, []);

  // Poziția de scroll pentru fundalul 3D: progres, viteză și impuls la
  // schimbarea de secțiune. Un singur ascultător pasiv pentru toată pagina.
  useEffect(() => {
    let lastY = window.scrollY;
    let lastT = performance.now();

    const onScroll = () => {
      const now = performance.now();
      const height = document.documentElement.scrollHeight - window.innerHeight;
      stageScroll.progress = height > 0 ? window.scrollY / height : 0;
      const dt = Math.max(16, now - lastT);
      stageScroll.velocity = (window.scrollY - lastY) / dt;
      lastY = window.scrollY;
      lastT = now;
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Secțiunea activă comandă nuanța fundalului și indicatorul lateral.
  useEffect(() => {
    if (loading) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const id = visible.target.id;
        setActiveId((current) => {
          if (current === id) return current;
          const section = byId.get(id);
          if (section) {
            stageScroll.targetHue = section.hue;
            pulseWarp(0.85);
          }
          return id;
        });
      },
      { rootMargin: "-45% 0px -45% 0px", threshold: [0, 0.25, 0.6] },
    );

    for (const section of sections) {
      const element = document.getElementById(section.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [loading, byId, sections]);

  // Aterizarea: după preloader sărim direct la secțiunea din care s-a venit.
  useEffect(() => {
    if (loading) return;
    const hash = window.location.hash.replace("#", "");
    const target = hash || origin?.id;
    if (!target) return;
    const element = document.getElementById(target);
    if (!element) return;
    window.requestAnimationFrame(() => {
      element.scrollIntoView({ behavior: "auto", block: "start" });
      const section = byId.get(target);
      if (section) {
        stageScroll.targetHue = section.hue;
        stageScroll.hue = section.hue;
      }
    });
  }, [loading, origin, byId]);

  const jump = useCallback(
    (id: string) => {
      const element = document.getElementById(id);
      if (!element) return;
      const lenis = lenisRef.current;
      if (lenis) lenis.scrollTo(element, { offset: -8 });
      else element.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [lenisRef],
  );

  const showBackdrop = tier !== "none";

  return (
    <div className="avy-library dark relative isolate min-h-screen bg-[#07080d] text-white">
      {loading && <Preloader ready={backdropReady || !showBackdrop} onDone={() => setLoading(false)} />}

      {showBackdrop && (
        <div className="fixed inset-0 -z-10 bg-[#07080d]" aria-hidden="true">
          <Suspense fallback={null}>
            <Backdrop tier={tier} onReady={() => setBackdropReady(true)} />
          </Suspense>
        </div>
      )}
      {!showBackdrop && (
        <div
          className="fixed inset-0 -z-10"
          aria-hidden="true"
          style={{
            background:
              "radial-gradient(120% 80% at 20% 0%, hsla(265,70%,30%,0.5), transparent 60%), radial-gradient(90% 70% at 85% 40%, hsla(200,80%,28%,0.4), transparent 65%), #07080d",
          }}
        />
      )}

      {origin ? (
        <ContextBar origin={origin} lang={lang} />
      ) : (
        <div className="sticky top-0 z-40 border-b border-white/10 bg-[#07080d]/80 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-6">
            <PageBackLink to={lang === "ro" ? "/" : "/en"} label={lang === "ro" ? "Înapoi" : "Back"} inverse className="shrink-0 max-sm:size-9 max-sm:justify-center max-sm:p-0 max-sm:[&>span:not(:nth-child(2))]:hidden" />
            <Link to={lang === "ro" ? "/" : "/en"} className="mr-auto flex min-w-0 items-center gap-2 text-sm">
              <img src={logo} alt="" width={24} height={24} className="size-6 shrink-0 rounded object-cover" />
              <span className="flex min-w-0 flex-col leading-tight sm:flex-row sm:items-center sm:gap-2">
                <span className="font-semibold">Avyron</span>
                <span className="text-[11px] text-white/70 sm:text-sm">{lang === "ro" ? "Bibliotecă Artefacte" : "Artifact Library"}</span>
              </span>
            </Link>
            <a
              href="#brief"
              className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-white/20 px-2.5 py-1 text-xs text-white/80 transition-colors hover:border-white/50 hover:text-white"
            >
              {lang === "ro" ? "Cere ofertă" : "Get a quote"}
            </a>
          </div>
        </div>
      )}

      <SectionNav sections={sections} activeId={activeId} lang={lang} onJump={jump} />

      <header className="mx-auto max-w-6xl px-4 pb-8 pt-16 sm:px-6 sm:pt-24">
        <p className="font-mono text-[11px] uppercase tracking-[0.28em] text-white/65">
          {lang === "ro" ? "Bibliotecă de experiențe digitale" : "Digital experience library"}
        </p>
        <h1 className="mt-5 max-w-4xl text-4xl font-extrabold leading-[1.02] tracking-tight sm:text-7xl">
          {lang === "ro"
            ? "Descoperă cum poate prinde viață produsul tău digital"
            : "Discover how your digital product can come to life"}
        </h1>
        <p className="mt-6 max-w-[62ch] text-lg leading-relaxed text-white/60">
          {lang === "ro"
            ? "Explorează demonstrații, interacțiuni și funcții pe care le putem adapta identității, obiectivelor și publicului tău. Selectează direcțiile potrivite, iar noi le transformăm într-o soluție coerentă."
            : "Explore demos, interactions and features we can adapt to your identity, goals and audience. Select the directions that fit and we turn them into a coherent solution."}
        </p>

        <ul className="mt-10 flex flex-wrap gap-2 border-t border-white/10 pt-6 text-xs text-white/65">
          {(lang === "ro"
            ? ["Demonstrații interactive", "Adaptare la identitatea brandului", "Performanță verificată"]
            : ["Interactive demos", "Adapted to your brand identity", "Verified performance"]
          ).map((item) => (
            <li key={item} className="rounded-full border border-white/12 bg-white/[0.03] px-3 py-1.5">
              {item}
            </li>
          ))}
        </ul>

        <button
          type="button"
          onClick={() => jump(sections[0].id)}
          className="mt-10 inline-flex items-center gap-2 text-sm text-white/65 transition-colors hover:text-white"
        >
          <ArrowDown className="size-4 animate-bounce motion-reduce:animate-none" aria-hidden="true" />
          {lang === "ro" ? "Începe cu site-urile de prezentare" : "Start with presentation websites"}
        </button>
      </header>

      <main className="overflow-x-clip">
        {sections.map((section, index) => (
          <ServiceSection
            key={section.id}
            section={section}
            index={index}
            lang={lang}
            selected={codes}
            onToggle={toggle}
            onDemoFocus={setActiveDemo}
          />
        ))}
      </main>

      <ClosingCta sections={sections} effects={effects} codes={codes} lang={lang} origin={origin} />

      <div className={codes.length ? "pb-32" : undefined}>
        <Footer>
          <p className="mx-auto mb-4 max-w-[70ch] text-center text-sm text-white/75">
            {lang === "ro"
              ? "Construim efectele din bibliotecă folosind tehnici publice și biblioteci open-source, apoi le adaptăm identității fiecărui proiect."
              : "We build these effects using public techniques and open-source libraries, then adapt them to each project's visual identity."}
          </p>
        </Footer>
      </div>

      <BriefBar effects={effects} codes={codes} lang={lang} origin={origin} onRemove={remove} />
    </div>
  );
};

export default function Biblioteca() {
  const { lang } = useLang();
  const [sections, setSections] = useState<LibrarySection[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setFailed(false);
    loadMemberLibrary().then(data => {
      if (current) setSections(data);
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [attempt]);
  if (sections) return <LibraryContents sections={sections} />;
  return <main className="grid min-h-screen place-content-center gap-4 p-6 text-center">
    <p role="status">{failed
      ? (lang === "ro" ? "Biblioteca nu a putut fi încărcată." : "The library could not be loaded.")
      : (lang === "ro" ? "Se încarcă biblioteca…" : "Loading the library…")}</p>
    {failed && <button className="underline" onClick={() => setAttempt(n => n + 1)}>{lang === "ro" ? "Reîncearcă" : "Try again"}</button>}
  </main>;
}
