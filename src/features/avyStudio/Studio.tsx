import StudioExampleIdea from "./StudioExampleIdea";
import ProductionEnquiry from "./ProductionEnquiry";
import DigitalDesigner from "./DigitalDesigner";
import CardDesigner, { type CardFields } from "./CardDesigner";
import { studioSearchCopy } from "./searchCopy";
import { serviceImage } from "./serviceImage";
import ServiceArtwork from "./ServiceArtwork";
import { SharedPage, SmartLink } from "./SmartLink";
import ServiceDocumentEditor from "./ServiceDocumentEditor";
import { isDocumentService } from "./serviceDocuments";
import GuestDigitalPurchase from "@/components/GuestDigitalPurchase";
import { initialCardFields } from "./designDraft";
import DesignWorkspace from "./DesignWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { publicStudioFormats } from "./exportGuides";
import { isStudioExport } from "@/shared/digitalExports";
import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import { useLang } from "@/i18n/LanguageContext";
import { STUDIO_PATHS as logoEditor } from "@/data/logoStudioCopy";
import { setPageMeta, setJsonLd } from "@/lib/seo";
import { breadcrumbLd } from "@/lib/structuredData";
import {
  publicStudioCategories, isShareService,
  STUDIO_PATH, DIGITAL_CARD_PATH, legacySmartCardDestination,
  categoryPaths,
} from "./registry";
import { useStudioOrigin } from "./catalogNavigation";
import StudioRelated from "./StudioRelated";
import { studioDivisions } from "./catalogCopy";
import StudioCatalogue from "./StudioCatalogue";
import StudioQuote from "./StudioQuote";
import StudioWorkflow from "./StudioWorkflow";
import { isStudioQuoteService } from "@/shared/studioQuoteServices";

const logoPath = categoryPaths(publicStudioCategories.find(service => service.id === "logo-profesional")!);
const passportSeoTitles = {
  "pasaport-locuinta": { ro: "Passport Home – garanții și revizii ale locuinței", en: "Passport Home – warranties and maintenance records" },
  "identificare-animale": { ro: "Passport Pet – identificarea animalului de companie", en: "Passport Pet – pet identification and finder contact" },
} as const;
const linkStyle =
  "inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline focus-visible:ring-2";
export default function Studio() {
  const { pathname, search, hash, state } = useLocation();
  const { lang } = useLang();
  const path = pathname.replace(/\/$/, "");
  const params = new URLSearchParams(search);
  if (hash.startsWith("#avy-link=")) {
    const shared = Object.values(DIGITAL_CARD_PATH).some(url => url === path)
      ? "carte-de-vizita"
      : publicStudioCategories.find(c => isShareService(c.id) && Object.values(categoryPaths(c)).includes(path))?.id;
    if (shared && isShareService(shared)) return <SharedPage key={path + hash} service={shared} id={hash.slice(10)} ro={lang === "ro"} />;
  }
  const redirect = legacySmartCardDestination(path, params);
  if (redirect) return <Navigate to={redirect + hash} state={state} replace />;
  return <StudioSurface path={path} initialFormat={params.get("format")} />;
}
function StudioSurface(props: { path: string; initialFormat: string | null }) {
  const { user } = useAuth();
  return <StudioPage key={props.path + (user?.id ?? "guest")} {...props} />;
}
function StudioPage({ path, initialFormat }: { path: string; initialFormat: string | null }) {
  const { lang } = useLang();
  const divisions = studioDivisions[lang];
  const ro = lang === "ro";
  const [cardFields, setCardFields] = useState<CardFields>(initialCardFields);
  const [workspaceBusy, setWorkspaceBusy] = useState(false);
  const [digitalFields, setDigitalFields] = useState<Record<string, string>>({});
  const { key: locationKey, search, hash, state } = useLocation();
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
    const serviceTitle = category?.id === "pasaport-locuinta" || category?.id === "identificare-animale"
      ? passportSeoTitles[category.id][lang] : heading;
    const title = category ? serviceTitle + " | AVY Studio" : ro
      ? "AVY Studio | Logo, cărți de vizită, meniuri și cataloage"
      : "AVY Studio | Logos, business cards, menus and catalogues";
    setPageMeta({
      title,
      description: intro,
      ...(category && {
        image: "/images/avy-studio/covers/" + category.id + "-" + lang + ".jpg",
        imageWidth: 1200, imageHeight: 630, imageAlt: heading,
      }),
      favicon: category && "/images/avy-studio/icons/"+category.id+".svg",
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
  const cardType = initialFormat === "emergency" ? "emergency" : "smart";
  const [emergencyOpened, setEmergencyOpened] = useState(initialFormat === "emergency");
  const isDigitalCard = category?.id === "card-digital-urgenta";
  const isBusinessCard = category?.id === "carte-de-vizita";
  const smartCard = isDigitalCard && cardType === "smart";
  const isCard = isBusinessCard || smartCard;
  const cardFormat = smartCard ? "smart" : "print";
  const quoteService = category && isStudioQuoteService(category.id) ? category.id : undefined;
  const artifact = category && !quoteService && isDocumentService(category.id) ? category.id : undefined;
  const isMenu = category?.id === "meniu-digital";
  const theme = isCard ? cardFormat : isMenu ? "menu" : category?.division;
  const artwork = category ? serviceImage(category.id, smartCard) : undefined;
  const exportItem = smartCard ? "carte-de-vizita" : category && isStudioExport(category.id) ? category.id : undefined;
  const digitalItem = exportItem && exportItem !== "logo-profesional" && exportItem !== "carte-de-vizita" ? exportItem : undefined;
  const isLogo = category?.id === "logo-profesional";
  const primaryId = isCard ? "card-designer" : digitalItem ? "digital-designer" : isLogo ? "logo-workshops" : quoteService ? "studio-quote" : "service-editor";
  return (
    <>
      <Nav cta={null} />
      <main data-studio-section={division?.id ?? "studio"} data-studio-formats={category ? publicStudioFormats(category.id).join(" ") : undefined} className="mx-auto max-w-6xl px-4 pb-20 pt-24 sm:px-7">
        {category && (
          <nav aria-label={ro ? "Înapoi la servicii" : "Back to services"} className="mb-2 pl-14 sm:pl-20 2xl:pl-0">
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
        ) : (
          <header data-theme={theme} data-service={category.id} className="studio-service-hero my-4 grid overflow-hidden rounded-3xl text-white md:grid-cols-[1.15fr_1fr]">
            <div className="self-center p-6 sm:p-9">
              <img src={"/images/avy-studio/icons/" + category.id + ".svg"} width={48} height={48} alt="" className="mb-4 rounded-xl"/>
              <h1 className="font-display text-[clamp(1.875rem,7.7vw,2.25rem)] font-extrabold leading-[1.08] tracking-tight [text-wrap:balance] sm:text-5xl">{heading}</h1>
              <p className="mt-4 max-w-xl leading-relaxed text-slate-200">{intro}</p>
              {isDigitalCard && <fieldset className="mt-5">
                <legend className="mb-2 text-sm font-medium text-slate-200">{ro ? "Ce card vrei să creezi?" : "Which card do you want to create?"}</legend>
                <div className="flex flex-wrap gap-2">
                  {(["smart", "emergency"] as const).map(mode => (
                    <button type="button" key={mode} disabled={workspaceBusy} aria-pressed={mode === cardType} onClick={() => {
                        if (mode === "emergency" || cardType === "emergency") setEmergencyOpened(true);
                        const params = new URLSearchParams(search);
                        if (mode === "emergency") params.set("format", "emergency");
                        else params.delete("format");
                        navigate({ search: params.toString(), hash }, { replace: true, state });
                      }}
                      className={"min-h-11 rounded-full border px-4 text-sm " + (mode === cardType ? "border-white bg-white font-semibold text-slate-950" : "border-white/45")}>
                      {mode === "smart" ? "Smart Card" : ro ? "Card de urgență" : "Emergency card"}
                    </button>
                  ))}
                </div>
              </fieldset>}
              <a href={"#" + primaryId} onClick={event => {
                if (!state?.studioOrigin) return;
                event.preventDefault();
                const target = document.getElementById(primaryId);
                if (target) {
                  target.tabIndex = -1;
                  target.focus({preventScroll:true});
                  target.scrollIntoView();
                }
              }} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 font-semibold text-slate-950 hover:bg-cyan-100">
                {isDigitalCard ? smartCard ? (ro ? "Configurează Smart Card" : "Set up your smart card") : (ro ? "Adaugă contactele de urgență" : "Add emergency contacts") : pageCopy?.[2]} <ArrowRight size={16} aria-hidden/>
              </a>

            </div>
            <div className="studio-project-panel relative isolate min-h-48 min-w-0 overflow-hidden sm:min-h-64">
              {artwork ? <ServiceArtwork key={artwork} src={artwork} icon={"/images/avy-studio/icons/"+category.id+".svg"} ro={ro}/> :
                <img alt="" width={144} height={144} loading="lazy" src={"/images/avy-studio/icons/"+category.id+".svg"} className="pointer-events-none absolute -right-4 -top-6 -z-10 rotate-12 opacity-30"/>}

            </div>
          </header>
        )}
        {category ? (
          <>
            {quoteService && <StudioQuote item={quoteService} heading={heading} lang={lang} />}
            {artifact && (!smartCard || emergencyOpened) && <div hidden={smartCard}><ServiceDocumentEditor service={artifact} ro={ro} /></div>}
            {isCard && <fieldset disabled={workspaceBusy} className="min-w-0"><CardDesigner fields={cardFields} onChange={setCardFields} lang={lang} mode={cardFormat} /></fieldset>}
            {smartCard && <SmartLink service="carte-de-vizita" ro={ro} source={{
              title: cardFields.name, content: [cardFields.company, cardFields.email, cardFields.phone].filter(Boolean).join("\n"),
            }} />}
            {digitalItem && <fieldset disabled={workspaceBusy} className="min-w-0"><DigitalDesigner item={digitalItem} en={!ro} fields={digitalFields} onChange={setDigitalFields} /></fieldset>}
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
            {(isCard || digitalItem) && <DesignWorkspace
              service={category.id}
              fields={isCard ? cardFields : digitalFields} onOpen={isCard ? setCardFields : setDigitalFields}
              lang={lang} busy={workspaceBusy} lock={setWorkspaceBusy} />}
            {exportItem && <div className="studio-delivery">
              {isLogo && <fieldset className="studio-wordmark my-4 grid max-w-xl gap-3">
                <legend className="font-semibold">{ro ? "Logotip tipografic în SVG" : "SVG wordmark"}</legend>
                <label>{ro ? "Nume de marcă" : "Brand name"}<input name="name" form={"purchase-" + exportItem} required maxLength={100} className="mt-1 block min-h-11 w-full rounded-lg border bg-background px-3" /></label>
                <label>{ro ? "Culoarea literelor" : "Letter colour"}<input name="color" form={"purchase-" + exportItem} type="color" defaultValue="#16283c" className="ml-3 h-11 w-16 align-middle" /></label>
              </fieldset>}
              <GuestDigitalPurchase key={exportItem} item={exportItem} lang={lang} localizedName={smartCard ? (ro ? "Fișiere pentru Smart Card" : "Smart Card files") : undefined} externalEditor cardFields={isCard ? cardFields : undefined} />
              {!isLogo && <p className="studio-enquire my-5 text-sm leading-6">
                {ro ? "Pentru preț și livrarea fișierelor, " : "For pricing and file delivery, "}
                <a className="font-semibold text-primary underline" href={"mailto:contact@avyron.ro?subject=" + encodeURIComponent("AVY Studio · " + heading)}>
                  {ro ? "cere o ofertă pentru " : "request a quote for "}{heading}</a>.
              </p>}
            </div>}
            {!smartCard && <ProductionEnquiry item={category.id} en={!ro} cardFields={isBusinessCard ? cardFields : undefined} />}
            <details className="my-5 border-y py-2">
              <summary className="min-h-11 cursor-pointer py-3 font-semibold">{ro ? "Utilizare și formate" : "Usage and file formats"}</summary>
              <StudioWorkflow service={category.id} lang={lang} cardType={cardType} />
              {pageCopy && (
              <section aria-labelledby="studio-answer" className="my-6 rounded-2xl border bg-muted/40 p-5 sm:p-7">
                <h2 id="studio-answer" className="font-display text-xl font-bold">{pageCopy[3]}</h2>
                <p className="mt-2 max-w-3xl leading-relaxed text-muted-foreground">{pageCopy[4]}</p>
                {isBusinessCard && <Link className={linkStyle + " mt-2"} to={DIGITAL_CARD_PATH[lang]}>
                  {ro ? "Configurează Card Digital" : "Set up a Digital Card"} <ArrowRight size={16} aria-hidden />
                </Link>}
              </section>
            )}
            </details>
            <StudioExampleIdea service={category.id} division={category.division} lang={lang} />

          </>
        ) : <StudioCatalogue lang={lang} locationKey={locationKey} initialOpen={origin?.expanded} />}

      </main>
      <Footer registrationLabel={category?.id === "logo-profesional" ? (ro ? "Salvează gratuit logo-ul standard cu un cont AVYRON" : "Save your standard logo free with an AVYRON account") : undefined}><StudioRelated lang={lang} division={division?.id} current={category?.id} /></Footer>
    </>
  );
}
