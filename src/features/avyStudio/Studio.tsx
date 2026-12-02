import StudioExampleIdea from "./StudioExampleIdea";
import ProductionEnquiry from "./ProductionEnquiry";
import DigitalDesigner from "./DigitalDesigner";
import CardDesigner, { type CardFields } from "./CardDesigner";
import { studioSearchCopy } from "./searchCopy";
import ServiceArtwork from "./ServiceArtwork";
import { SharedPage, SmartLink } from "./SmartLink";
import ServiceDocumentEditor from "./ServiceDocumentEditor";
import { isDocumentService } from "./serviceDocuments";
import GuestDigitalPurchase from "@/components/GuestDigitalPurchase";
import { serviceExamples } from "./serviceExamples";
import ExportExample from "./ExportExample";
import { publicStudioFormats } from "./exportGuides";
import {studioExports, isStudioExport} from "@/shared/digitalExports";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import { useLang } from "@/i18n/LanguageContext";
import { STUDIO_PATHS as logoEditor } from "@/data/logoStudioCopy";
import { setPageMeta, setJsonLd } from "@/lib/seo";
import { breadcrumbLd } from "@/lib/structuredData";
import {
  publicStudioCategories, isShareService,
  STUDIO_PATH,
  categoryPaths,
} from "./registry";
import { useStudioOrigin } from "./catalogNavigation";
import StudioRelated from "./StudioRelated";
import { studioDivisions } from "./catalogCopy";
import StudioCatalogue from "./StudioCatalogue";
import StudioQuote from "./StudioQuote";
import { isStudioQuoteService } from "@/shared/studioQuoteServices";

const logoPath = categoryPaths(publicStudioCategories.find(service => service.id === "logo-profesional")!);
const linkStyle =
  "inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline focus-visible:ring-2";
export default function Studio() {
  const { pathname, search, hash } = useLocation();
  const { lang } = useLang();
  if (hash.startsWith("#avy-link=")) {
    const shared = publicStudioCategories.find(c=>isShareService(c.id) && Object.values(categoryPaths(c)).includes(pathname.replace(/\/$/,"")));
    if(shared && isShareService(shared.id)) return <SharedPage key={pathname+hash} service={shared.id} id={hash.slice(10)} ro={lang==="ro"}/>;
  }
  const cardFormat = new URLSearchParams(search).get("format");
  return <StudioPage key={JSON.stringify([pathname,cardFormat])} initialFormat={cardFormat} path={pathname.replace(/\/$/, "")} />;
}
function StudioPage({ path, initialFormat }: { path: string; initialFormat: string | null }) {
  const { lang } = useLang();
  const divisions = studioDivisions[lang];
  const ro = lang === "ro";
  const [cardFields, setCardFields] = useState<CardFields>({ name: "", company: "", email: "", phone: "", template: "midnight", size: "standard", orientation: "landscape", bleed: "0" });
  const [digitalFields, setDigitalFields] = useState<Record<string, string>>({});
  const { key: locationKey, hash, state } = useLocation();
  const navigate = useNavigate();
  const origin = useStudioOrigin();
  const category = publicStudioCategories.find((c) =>
    Object.values(categoryPaths(c)).includes(path),
  );
  const division = divisions.find(d => d.id === category?.division);
  useEffect(() => {
    if (category && !window.location.hash && window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
    if (!category && !origin && hash === "#studio-categories")
      document.getElementById("studio-categories")?.scrollIntoView?.({ behavior: "instant" });
  }, [category, hash, origin]);
  const pageCopy = category && studioSearchCopy[category.id][lang];
  const heading = pageCopy?.[0] ?? "AVY Studio";
  const intro = pageCopy?.[1] ?? (ro
    ? "Creează un logo sau o carte de vizită, pregătește un meniu digital ori organizează actele într-un pașaport digital. Arhiva de familie este în pregătire."
    : "Create a logo or business card, design a digital menu or organise records in a digital passport. The family archive is in development.");
  const three = ro
    ? "/produse/logo/logo-studio-3d"
    : "/en/products/logo/logo-studio-3d";
  useEffect(() => {
    const pair = category ? categoryPaths(category) : STUDIO_PATH;
    const title = category ? heading + " | AVY Studio" : ro
      ? "AVY Studio | Logo, cărți de vizită, meniuri și cataloage"
      : "AVY Studio | Logos, business cards, menus and catalogues";
    setPageMeta({
      title,
      description: intro,
      ...(category && !isStudioExport(category.id) && {
        image: "/images/avy-studio/covers/" + category.id + "-" + lang + ".jpg",
        imageWidth: 1200, imageHeight: 630, imageAlt: heading,
      }),
      favicon: category && "/images/avy-studio/icons/"+category.id+".svg",
      ...(category && isStudioExport(category.id) && {image:"/images/avy-studio/examples/"+category.id+"-"+lang+".jpg", imageWidth:1200,imageHeight:630,imageAlt:studioExports[category.id][lang]}),
      ...(!division && {
        image: "/images/avy-studio/atelier-social.jpg",
        imageWidth: 1200, imageHeight: 630,
        imageAlt: ro ? "Monogramă din sticlă, cărți de vizită și fotografie de familie pe masa atelierului AVY Studio" : "Glass monogram, business cards and a family photograph on the AVY Studio worktable",
      }),
      path: pair[lang],
      alternates: pair,
    });
    const crumbs = [
      { name: ro ? "Acasă" : "Home", path: ro ? "/" : "/en" },
      { name: "AVY Studio", path: STUDIO_PATH[lang] },
    ];
    if (category) crumbs.push({ name: heading, path: pair[lang] });
    setJsonLd("studio-breadcrumb", breadcrumbLd(crumbs));
    const children = publicStudioCategories.map(c => ({ name: c[lang], path: categoryPaths(c)[lang] }));
    setJsonLd("studio-page", {
      "@type": category ? "WebPage" : "CollectionPage",
      name: heading,
      description: intro,
      inLanguage: lang,
      url: "https://avyron.ro" + pair[lang],
      ...(!category && {
        mainEntity: {
          "@type": "ItemList",
          itemListElement: children.map((c, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: c.name,
            url: "https://avyron.ro" + c.path,
          })),
        },
      }),
    });
  }, [category, division, divisions, heading, intro, lang, ro]);
  const [cardFormat, setCardFormat] = useState<"smart" | "print">(initialFormat === "smart" ? "smart" : "print");
  const quoteService = category && isStudioQuoteService(category.id) ? category.id : undefined;
  const artifact = category && !quoteService && isDocumentService(category.id) ? category.id : undefined;
  const isCard = category?.id === "carte-de-vizita";
  const isMenu = category?.id === "meniu-digital";
  const theme = isCard ? cardFormat : isMenu ? "menu" : category?.division;
  const artwork = isCard ? "/images/avy-studio/"+(cardFormat==="smart"?"smart-card":"business-card")+".webp"
    : isMenu ? "/images/avy-studio/bistro-menu.webp"
    : category?.id==="logo-profesional" ? "/images/avy-studio/logo.webp"
    : category?.id==="evenimente-digitale" ? "/images/avy-studio/scenes/evenimente-digitale.webp"
    : category && isStudioExport(category.id) ? "/images/avy-studio/examples/"+category.id+"-"+lang+".jpg" : category ? "/images/avy-studio/scenes/"+category.id+".webp" : undefined;
  const example = category ? serviceExamples[category.id][lang] : undefined;
  const digitalItem = category && isStudioExport(category.id) && category.id !== "logo-profesional" && category.id !== "carte-de-vizita" ? category.id : undefined;
  const isLogo = category?.id === "logo-profesional";
  const primaryId = isCard ? "card-designer" : digitalItem ? "digital-designer" : isLogo ? "logo-workshops" : quoteService ? "studio-quote" : "service-editor";
  return (
    <>
      <Nav />
      <main data-studio-section={division?.id ?? "studio"} data-studio-formats={category ? publicStudioFormats(category.id).join(" ") : undefined} className="mx-auto max-w-6xl px-4 pb-20 pt-24 sm:px-7">
        {category && (
          <nav aria-label={ro ? "Înapoi la servicii" : "Back to services"} className="mb-2 pl-14 sm:pl-0">
            {state?.studioOrigin === true
              ? <button type="button" className={linkStyle} onClick={() => navigate(-1)}>
                  <ArrowLeft size={17} aria-hidden />{ro ? "Înapoi" : "Back"}
                </button>
              : <Link className={linkStyle} to={STUDIO_PATH[lang] + "#studio-categories"}>
                  <ArrowLeft size={17} aria-hidden />{ro ? "Înapoi la AVY Studio" : "Back to AVY Studio"}
                </Link>}
          </nav>
        )}
        {!category ? (
          <header className="relative isolate overflow-hidden rounded-3xl bg-[#030b18] text-white">
            <picture className="block h-40 sm:h-56 md:absolute md:inset-0 md:h-full">
              <source media="(max-width: 767px)" srcSet="/images/avy-studio/atelier-mobile.webp" />
              <img src="/images/avy-studio/atelier.webp" width="1440" height="810" alt="" fetchPriority="high" className="size-full object-cover object-right" />
            </picture>
            <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-[#030b18] via-[#030b18]/85 to-transparent md:block" />
            <div className="relative max-w-xl px-5 pb-8 pt-5 sm:px-8 md:py-12 lg:px-12 lg:py-14">
              <h1 className="font-display text-5xl font-extrabold tracking-tight sm:text-7xl">AVY Studio</h1>
              <p className="mt-4 text-2xl font-medium leading-tight text-cyan-100 sm:text-3xl">
                {ro ? "Ai nevoie de un logo?" : "Need a logo?"}
              </p>
              <p className="mt-4 max-w-md leading-relaxed text-slate-200">{intro}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to={logoPath[lang]} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 font-semibold text-slate-950 hover:bg-cyan-100">
                  {ro ? "Creează un logo" : "Create a logo"} <ArrowRight size={16} aria-hidden />
                </Link>
                <a href="#studio-categories" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/50 px-5 font-semibold hover:bg-white/10">
                  {ro ? "Explorează serviciile" : "Explore services"} <ArrowRight size={16} aria-hidden />
                </a>
              </div>
            </div>
          </header>
        ) : example && (
          <header data-theme={theme} data-service={category.id} className="studio-service-hero my-4 grid overflow-hidden rounded-3xl text-white md:grid-cols-[1.15fr_1fr]">
            <div className="self-center p-6 sm:p-9">
              <img src={"/images/avy-studio/icons/" + category.id + ".svg"} width={48} height={48} alt="" className="mb-4 rounded-xl"/>
              <h1 className="font-display text-[clamp(1.875rem,7.7vw,2.25rem)] font-extrabold leading-[1.08] tracking-tight [text-wrap:balance] sm:text-5xl">{isCard && cardFormat==="smart" ? (ro?"Smart Card digital":"Digital smart card") : heading}</h1>
              <p className="mt-4 max-w-xl leading-relaxed text-slate-200">
                {isCard && cardFormat === "smart"
                  ? (ro ? "Trimite datele tale de contact într-un card pe care oamenii îl pot deschide pe telefon și salva în agendă." : "Share your contact details in a card people can open on their phone and save to their address book.")
                  : intro}
              </p>
              {isCard && <div className="mt-4 flex flex-wrap gap-2" aria-label={ro?"Tipul cardului":"Card type"}>{(["print","smart"] as const).map(mode=><button type="button" key={mode} aria-pressed={mode===cardFormat} onClick={()=>setCardFormat(mode)} className={"min-h-11 rounded-full border px-4 text-sm "+(mode===cardFormat?"border-white bg-white text-slate-950":"border-white/45")}>{mode==="smart"?"Smart Card":ro?"Pentru tipar":"For print"}</button>)}</div>}
              <a href={"#" + primaryId} onClick={event => {
                if (!state?.studioOrigin) return;
                event.preventDefault();
                document.getElementById(primaryId)?.scrollIntoView();
              }} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 font-semibold text-slate-950 hover:bg-cyan-100">
                {isCard && cardFormat === "smart" ? (ro ? "Creează cardul pentru telefon" : "Create your card for phones") : pageCopy?.[2]} <ArrowRight size={16} aria-hidden/>
              </a>

            </div>
            <div className="studio-project-panel relative isolate flex min-h-80 min-w-0 items-end overflow-hidden p-6 sm:p-8">
              {artwork ? <ServiceArtwork key={artwork} src={artwork} icon={"/images/avy-studio/icons/"+category.id+".svg"} ro={ro}/> :
                <img alt="" width={144} height={144} loading="lazy" src={"/images/avy-studio/icons/"+category.id+".svg"} className="pointer-events-none absolute -right-4 -top-6 -z-10 rotate-12 opacity-30"/>}
              <aside className={"w-full rounded-xl border border-white/20 border-l-4 bg-slate-950/90 p-5 " + ({
                brand: "border-l-fuchsia-400", passport: "border-l-cyan-400", memories: "border-l-orange-300", business: "border-l-emerald-400"
              }[category.division])}>
                <h2 className="font-display text-xl font-bold">{example[0]}</h2>
                <p className="mt-2 leading-relaxed text-slate-200">{isCard && cardFormat==="smart" ? (ro?"Deschide cardul Anei la un eveniment, salvează-i datele în agendă și trimite-le unui coleg.":"Open Ana’s card at an event, save her contact details and share them with a colleague.") : example[1]}</p>
              </aside>
            </div>
          </header>
        )}
        {category ? (
          <>
            {quoteService && <StudioQuote item={quoteService} heading={heading} lang={lang} />}
            {artifact && <ServiceDocumentEditor service={artifact} ro={ro} />}
            {isCard && <CardDesigner fields={cardFields} onChange={setCardFields} lang={lang} mode={cardFormat} />}
            {isCard && cardFormat === "smart" && <SmartLink service="carte-de-vizita" ro={ro} source={{
              title: cardFields.name, content: [cardFields.company, cardFields.email, cardFields.phone].filter(Boolean).join("\n"),
            }} />}
            {digitalItem && <DigitalDesigner item={digitalItem} en={!ro} fields={digitalFields} onChange={setDigitalFields} />}
            {isMenu && <SmartLink service="meniu-digital" ro={ro} source={{ title: digitalFields.name || "", content: digitalFields.lines || "" }} />}
            {isLogo && (
              <section id="logo-workshops" className="my-8 scroll-mt-24 rounded-2xl border bg-card p-5 sm:p-8">
                <h2 className="font-display text-2xl font-bold">{ro ? "Alege atelierul de logo" : "Choose a logo workshop"}</h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Link className={linkStyle + " justify-between rounded-xl border px-4 py-3 hover:bg-muted"} to={logoEditor[lang]} aria-label="Logo 2D">
                    <span>Logo 2D<small className="block font-normal text-muted-foreground">{ro ? "Identitate vectorială" : "Vector brand identity"}</small></span><ArrowRight size={16} aria-hidden />
                  </Link>
                  <Link className={linkStyle + " justify-between rounded-xl border px-4 py-3 hover:bg-muted"} to={three} aria-label="Logo 3D">
                    <span>Logo 3D<small className="block font-normal text-muted-foreground">{ro ? "Configurare, comandă și livrare digitală" : "Configure, order and receive digitally"}</small></span><ArrowRight size={16} aria-hidden />
                  </Link>
                </div>
              </section>
            )}
            {isStudioExport(category.id) && (
              <>
                <GuestDigitalPurchase key={category.id} item={category.id} lang={lang} externalEditor={Boolean(digitalItem)} cardFields={isCard ? cardFields : undefined} />
                <ExportExample item={category.id} lang={lang} cardMode={isCard ? cardFormat : undefined} cardOptions={isCard ? { template: cardFields.template, size: cardFields.size, orientation: cardFields.orientation, bleed: cardFields.bleed, ...(cardFields.accent && {accent: cardFields.accent}), ...(cardFields.font && {font: cardFields.font}) } : undefined} />
              </>
            )}
            {(!isCard || cardFormat === "print") && <ProductionEnquiry item={category.id} en={!ro} />}
            {pageCopy && (
              <section aria-labelledby="studio-answer" className="my-6 rounded-2xl border bg-muted/40 p-5 sm:p-7">
                <h2 id="studio-answer" className="font-display text-xl font-bold">{pageCopy[3]}</h2>
                <p className="mt-2 max-w-3xl leading-relaxed text-muted-foreground">{pageCopy[4]}</p>
              </section>
            )}
            <StudioExampleIdea service={category.id} lang={lang} />

          </>
        ) : <StudioCatalogue lang={lang} locationKey={locationKey} initialOpen={origin?.expanded} />}

      </main>
      <Footer registrationLabel={category?.id === "logo-profesional" ? (ro ? "Salvează gratuit logo-ul standard cu un cont AVYRON" : "Save your standard logo free with an AVYRON account") : undefined}><StudioRelated lang={lang} division={division?.id} current={category?.id} /></Footer>
    </>
  );
}
