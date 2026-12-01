import StudioExampleIdea from "./StudioExampleIdea";
import ProductionEnquiry from "./ProductionEnquiry";
import DigitalDesigner from "./DigitalDesigner";
import CardDesigner, { type CardFields } from "./CardDesigner";
import { studioSearchCopy } from "./searchCopy";
import ServiceArtwork from "./ServiceArtwork";
import {useFreeExport} from "./freeExportContext";
import { SharedPage, SmartLink } from "./SmartLink";
import ServiceDocumentEditor from "./ServiceDocumentEditor";
import { isDocumentService, serviceDocuments } from "./serviceDocuments";
import { useAuth } from "@/hooks/useAuth";
import AccountReport from "./AccountReport";
import GuestDigitalPurchase from "@/components/GuestDigitalPurchase";
import { serviceExamples } from "./serviceExamples";
import ExportExample from "./ExportExample";
import {exportGuides, publicStudioFormats} from "./exportGuides";
import {studioExports, isStudioExport} from "@/shared/digitalExports";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowRight,
  Brush,
  Fingerprint,
  Images,
  BriefcaseBusiness,
  Search,
} from "lucide-react";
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
import { rememberStudioOrigin, useStudioOrigin } from "./catalogNavigation";
import StudioRelated from "./StudioRelated";
import { briefFields } from "./briefFields";
import { benefits, studioDivisions, normalizeSearch } from "./catalogCopy";

const icons = {
  brand: Brush,
  passport: Fingerprint,
  memories: Images,
  business: BriefcaseBusiness,
};
const linkStyle =
  "inline-flex min-h-11 items-center gap-2 font-semibold text-primary underline-offset-4 hover:underline focus-visible:ring-2";
export default function Studio() {
  const { pathname, search, hash } = useLocation();
  const { lang } = useLang();
  const { user } = useAuth();
  if (hash.startsWith("#avy-link=")) {
    const shared = publicStudioCategories.find(c=>isShareService(c.id) && Object.values(categoryPaths(c)).includes(pathname.replace(/\/$/,"")));
    if(shared && isShareService(shared.id)) return <SharedPage key={pathname+hash} service={shared.id} id={hash.slice(10)} ro={lang==="ro"}/>;
  }
  const cardFormat = new URLSearchParams(search).get("format");
  return <StudioPage key={JSON.stringify([pathname,cardFormat,user?.id])} initialFormat={cardFormat} path={pathname.replace(/\/$/, "")} />;
}
function StudioPage({ path, initialFormat }: { path: string; initialFormat: string | null }) {
  const { lang } = useLang();
  const exportFile=useFreeExport();
  const {loading:sessionLoading}=useAuth();
  const divisions = studioDivisions[lang];
  const ro = lang === "ro";
  const index = ro ? 0 : 1;
  const [cardFields, setCardFields] = useState<CardFields>({ name: "", company: "", email: "", phone: "", template: "midnight", size: "standard", orientation: "landscape", bleed: "0" });
  const [digitalFields, setDigitalFields] = useState<Record<string, string>>({});
  const { key: locationKey, hash, state } = useLocation();
  const navigate = useNavigate();
  const origin = useStudioOrigin();
  const [query, setQuery] = useState(origin?.query ?? "");
  const [group, setGroup] = useState(origin?.group ?? "all");
  const category = publicStudioCategories.find((c) =>
    Object.values(categoryPaths(c)).includes(path),
  );
  const division = divisions.find(d => d.id === category?.division);
  useEffect(() => {
    if (category && !window.location.hash && window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
    if (!category && !origin && hash === "#studio-categories")
      document.getElementById("studio-categories")?.scrollIntoView?.({ behavior: "instant" });
  }, [category, hash, origin]);
  const searchCopy = category && studioSearchCopy[category.id]?.[lang];
  const heading = category?.[lang] ?? division?.name ?? "AVY Studio";
  const intro = category
    ? isStudioExport(category.id) ? exportGuides[category.id][lang] : benefits[category.id][index]
    : ro
      ? "Pornește de la un șablon pentru logo, carte de vizită, meniu, catalog sau eveniment. Personalizează proiectul și verifică exporturile disponibile în fiecare atelier."
      : "Start with a template for a logo, business card, menu, catalogue or event. Customise the project and see which exports each workshop offers.";
  const three = ro
    ? "/produse/logo/logo-studio-3d"
    : "/en/products/logo/logo-studio-3d";
  useEffect(() => {
    const pair = category ? categoryPaths(category) : STUDIO_PATH;
    const title = category ? heading + " | AVY Studio" : ro
      ? "AVY Studio | Logo, cărți de vizită, meniuri și cataloage"
      : "AVY Studio | Logos, business cards, menus and catalogues";
    setPageMeta({
      title: searchCopy ? searchCopy[0] + " | AVY Studio" : title,
      description: searchCopy?.[2] ?? intro,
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
      description: searchCopy?.[2] ?? intro,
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
  }, [category, division, divisions, heading, intro, lang, ro, searchCopy]);
  const [cardFormat, setCardFormat] = useState<"smart" | "print">(initialFormat === "smart" ? "smart" : "print");
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("");
  const fields =
    category && category.id !== "logo-profesional"
      ? briefFields[category.id]
      : undefined;
  const fieldOffset = ro ? 0 : 2;
  const briefText = fields && category && subject.trim() && notes.trim() ? [
    heading,
    ...(category.id === "carte-de-vizita" ? [cardFormat === "smart" ? "Smart card" : ro ? "Carte tipărită" : "Printed card"] : []),
    fields[fieldOffset], subject.trim(), "", fields[fieldOffset+1], notes.trim(),
  ].join("\n") : "";
  const words = normalizeSearch(query).split(/\s+/);
  const filtered = publicStudioCategories.filter(
    (c) =>
      (group === "all" || c.division === group) &&
      words.every((w) =>
        normalizeSearch(
          [
            c[lang],
            ...publicStudioFormats(c.id),
            ...(isStudioExport(c.id) ? [studioExports[c.id][lang], exportGuides[c.id][lang]] : []),
            benefits[c.id][index],
            divisions.find((d) => d.id === c.division)?.name,
          ].join(" "),
        ).includes(w),
      ),
  );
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
  const primaryId = isCard ? "card-designer" : digitalItem ? "digital-designer" : category?.stage === "existing-workshops" ? "logo-workshops" : "service-editor";
  const action = digitalItem ? (ro ? "Personalizează proiectul" : "Customise your project") : isCard ? (ro ? "Configurează cartea de vizită" : "Design your business card") : category?.stage === "document-editor"
    ? (ro ? "Creează documentul" : "Create the document")
    : category?.stage === "sample"
      ? (ro ? "Vezi exemplul descărcabil" : "View downloadable sample")
      : category?.stage === "existing-workshops"
        ? (ro ? "Alege atelierul" : "Choose a workshop")
        : (ro ? "Deschide instrumentul" : "Open the tool");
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
                  <ArrowLeft size={17} aria-hidden />{ro ? "Toate serviciile AVY Studio" : "All AVY Studio services"}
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
                {ro ? "Design pentru proiecte care prind formă" : "Design tools that bring projects to life"}
              </p>
              <p className="mt-4 max-w-md leading-relaxed text-slate-200">{intro}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a href="#studio-categories" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 font-semibold text-slate-950 hover:bg-cyan-100">
                  {ro ? "Explorează serviciile" : "Explore services"} <ArrowRight size={16} aria-hidden />
                </a>
              </div>
            </div>
          </header>
        ) : example && (
          <header data-theme={theme} data-service={category.id} className="studio-service-hero my-4 grid overflow-hidden rounded-3xl text-white md:grid-cols-[1.15fr_1fr]">
            <div className="self-center p-6 sm:p-9">
              <img src={"/images/avy-studio/icons/" + category.id + ".svg"} width={48} height={48} alt="" className="mb-4 rounded-xl"/>
              <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{isCard && cardFormat==="smart" ? (ro?"Smart Card digital":"Digital smart card") : heading}</h1>
              <p className="mt-4 max-w-xl leading-relaxed text-slate-200">{isMenu ? (ro?"Pregătește meniul pentru masă, telefon sau mesaj. Alege HTML pentru afișare și tipărire sau TXT pentru a trimite selecția zilei.":"Prepare a menu for the table, phone or message. Use HTML for display and print, or TXT to send the day’s selection.")
                : isCard ? (cardFormat==="smart" ? (ro?"Un contact care ajunge direct în agenda telefonului. Distribuie datele în VCF sau deschide pagina prin QR.":"A contact ready for a phone’s address book. Share a VCF or open the profile with a QR code.") : (ro?"Alege dimensiunea și stilul cărții tale de vizită. Codul QR din fișierul pentru tipar salvează contactul pe telefon.":"Choose the size and style of your printed card. The QR code in the print file saves your details to a phone.")) : intro}</p>
              {isCard && <div className="mt-4 flex flex-wrap gap-2" aria-label={ro?"Tipul cardului":"Card type"}>{(["print","smart"] as const).map(mode=><button type="button" key={mode} aria-pressed={mode===cardFormat} onClick={()=>setCardFormat(mode)} className={"min-h-11 rounded-full border px-4 text-sm "+(mode===cardFormat?"border-white bg-white text-slate-950":"border-white/45")}>{mode==="smart"?"Smart Card":ro?"Pentru tipar":"For print"}</button>)}</div>}
              <a href={"#" + primaryId} onClick={event => {
                if (!state?.studioOrigin) return;
                event.preventDefault();
                document.getElementById(primaryId)?.scrollIntoView();
              }} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-5 font-semibold text-slate-950 hover:bg-cyan-100">
                {isCard && cardFormat === "smart" ? (ro ? "Configurează Smart Card" : "Set up your smart card") : action} <ArrowRight size={16} aria-hidden/>
              </a>
              {isStudioExport(category.id) && <a onClick={event => { if (state?.studioOrigin) { event.preventDefault(); document.getElementById("export-sample")?.scrollIntoView(); } }} href="#export-sample" className="ml-3 inline-flex min-h-11 items-center text-sm text-cyan-100 underline">{ro ? "Vezi mostra" : "View sample"}</a>}
              {category.stage === "document-editor" && <a onClick={event => { if (state?.studioOrigin) { event.preventDefault(); document.getElementById("studio-brief")?.scrollIntoView(); } }} className="ml-3 inline-flex min-h-11 items-center text-sm text-cyan-100 underline" href="#studio-brief">{ro ? "Pregătește fișa proiectului" : "Prepare your project brief"}</a>}
            </div>
            <div className="studio-project-panel relative isolate flex min-h-80 min-w-0 items-end overflow-hidden p-6 sm:p-8">
              {artwork ? <ServiceArtwork key={artwork} src={artwork} icon={"/images/avy-studio/icons/"+category.id+".svg"} ro={ro}/> :
                <img alt="" width={144} height={144} loading="lazy" src={"/images/avy-studio/icons/"+category.id+".svg"} className="pointer-events-none absolute -right-4 -top-6 -z-10 rotate-12 opacity-30"/>}
              <aside className={"w-full rounded-xl border border-white/20 border-l-4 bg-slate-950/90 p-5 " + ({
                brand: "border-l-fuchsia-400", passport: "border-l-cyan-400", memories: "border-l-orange-300", business: "border-l-emerald-400"
              }[category.division])}>
                <p className="text-sm text-slate-300">{ro ? "Exemplu de proiect" : "Project example"}</p>
                <h2 className="mt-2 font-display text-xl font-bold">{example[0]}</h2>
                <p className="mt-2 leading-relaxed text-slate-200">{isCard && cardFormat==="smart" ? (ro?"Scanează profilul Anei la un eveniment. Salvează-i telefonul și adresa de e-mail în agendă sau trimite fișa de contact unui coleg.":"Scan Ana’s profile at an event. Save her phone and email to your contacts, or send the contact sheet to a colleague.") : example[1]}</p>
              </aside>
            </div>
          </header>
        )}
        {category && <StudioExampleIdea service={category.id} lang={lang} />}
        {searchCopy && <section className="my-6 max-w-3xl"><h2 className="font-display text-xl font-bold">{searchCopy[1]}</h2><p className="mt-2 text-muted-foreground">{searchCopy[2]}</p></section>}
        {category && <div id="studio-action" className="scroll-mt-24 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b py-3 text-sm">
          <strong>{publicStudioFormats(category.id).map(f=>f.toUpperCase()).join(" · ")}</strong>
          <span className="text-muted-foreground">{ro?"Exporturi gratuite cu cont AVYRON.":"Free exports with an AVYRON account."}</span>
        </div>}
        <fieldset className="m-0 min-w-0 border-0 p-0" disabled={Boolean(category && sessionLoading)} aria-busy={Boolean(category && sessionLoading)}>
        {category && isDocumentService(category.id) && <ServiceDocumentEditor service={category.id} ro={ro}/>}
        {isCard && <CardDesigner fields={cardFields} onChange={setCardFields} lang={lang} mode={cardFormat}/>}
        {category?.id === "carte-de-vizita" && <SmartLink service={category.id} ro={ro} source={{
          title: cardFields.name, content: [cardFields.company, cardFields.email, cardFields.phone].filter(Boolean).join("\n"),
        }}/>}
        {digitalItem && <DigitalDesigner item={digitalItem} en={!ro} fields={digitalFields} onChange={setDigitalFields}/>}
        {category?.id === "meniu-digital" && <SmartLink service={category.id} ro={ro} source={{title: digitalFields.name || "", content: digitalFields.lines || ""}}/>}
        {category && isStudioExport(category.id) && <ExportExample item={category.id} lang={lang} cardOptions={isCard ? { template: cardFields.template, size: cardFields.size, orientation: cardFields.orientation, bleed: cardFields.bleed, ...(cardFields.accent && {accent: cardFields.accent}), ...(cardFields.font && {font: cardFields.font}) } : undefined}/>}
        {category && <ProductionEnquiry key={category.id} item={category.id} en={!ro}/>}
        {category ? (
          <section className="mt-7 max-w-2xl rounded-2xl border bg-card p-6">
            <h2 className="font-display text-2xl font-bold">
              {category.stage === "existing-workshops"
                ? ro
                  ? "Alege atelierul de logo"
                  : "Choose a logo workshop"
                : ro
                  ? "Disponibilitate"
                  : "Availability"}
            </h2>
            {category.stage === "existing-workshops" ? (
              <div id="logo-workshops" className="mt-4 flex scroll-mt-24 flex-wrap gap-5">
                <Link className={linkStyle} to={logoEditor[lang]}>
                  Logo 2D <ArrowRight size={16} />
                </Link>
                <Link className={linkStyle} to={three}>
                  Logo 3D <ArrowRight size={16} />
                </Link>
              </div>
            ) : (
              <p className="mt-3">
                {category && isStudioExport(category.id) ? (ro?"Poți pregăti brief-ul mai jos. Exportul cu plată este disponibil când oferta comercială este activă.":"Prepare your brief below. Paid exports appear when a commercial offer is active.") : ro
                  ? "Poți crea documentul mai sus sau pregăti o fișă pentru un proiect personalizat."
                  : "Create the document above or prepare a brief for a custom project."}
              </p>
            )}
            {category && isStudioExport(category.id) && <GuestDigitalPurchase key={category.id} item={category.id} lang={lang} externalEditor={Boolean(digitalItem)} cardFields={isCard ? cardFields : undefined}/>}
            {fields && (
              <form id="studio-brief"
                className="mt-6 grid scroll-mt-24 gap-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  exportFile(category.id+".txt",new Blob([briefText],{type:"text/plain;charset=utf-8"}));
                }}
              >
                <h3 className="text-xl font-bold">
                  {ro
                    ? "Pregătește fișa proiectului"
                    : "Prepare your project brief"}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {ro
                    ? "Completează fișa și descarc-o pe dispozitiv. Datele rămân în browser până închizi pagina."
                    : "Fill in the brief and download it to your device. Your entries stay in this browser until you leave the page."}
                </p>
                {example && !subject && !notes && <button type="button" className={linkStyle + " justify-self-start"} onClick={() => {
                  setSubject(example[0]); setNotes(example[1]);
                }}>{ro ? "Folosește exemplul de proiect" : "Use the project example"}</button>}
                {category.id === "carte-de-vizita" && <label className="grid gap-1">
                  {ro ? "Formatul cardului" : "Card format"}
                  <select className="rounded-lg border bg-background p-3" value={cardFormat} onChange={event=>setCardFormat(event.target.value === "smart" ? "smart" : "print")}>
                    <option value="print">{ro ? "Carte de vizită tipărită" : "Printed business card"}</option>
                    <option value="smart">Smart card</option>
                  </select>
                </label>}
                <label className="grid gap-1">
                  {fields[fieldOffset]}
                  <input
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="rounded-lg border bg-background p-3"
                  />
                </label>
                <label className="grid gap-1">
                  {fields[fieldOffset + 1]}
                  <textarea
                    required
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="rounded-lg border bg-background p-3"
                  />
                </label>
                <button
                  disabled={!subject.trim() || !notes.trim()}
                  className="min-h-11 justify-self-start rounded-xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {ro ? "Descarcă fișa (.txt)" : "Download brief (.txt)"}
                </button>
              </form>
            )}
            {briefText && new Blob([briefText]).size <= 65536 && <AccountReport title={heading} body={briefText} ro={ro} label={ro ? "Salvează fișa în cont" : "Save brief to account"}/>}
            {isDocumentService(category.id) && <GuestDigitalPurchase item={"service-studio-assisted-" + category.id} lang={lang}
              localizedName={(ro ? "Pregătire asistată · " : "Assisted preparation · ") + serviceDocuments[category.id].document[index]} preparedBrief={briefText}/>}
          </section>
        ) : (
          <section aria-labelledby="studio-categories" className="mt-8">
            <h2
              id="studio-categories"
              className="scroll-mt-24 font-display text-3xl font-bold"
            >
              {ro ? "Toate serviciile" : "All services"}
            </h2>
            <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl bg-muted p-4">
              <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border bg-background px-3">
                <Search size={18} />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label={ro ? "Caută servicii" : "Search services"}
                  placeholder={
                    ro
                      ? "Caută logo, meniuri, etichete…"
                      : "Search logos, menus, labels…"
                  }
                  className="min-w-0 w-full bg-transparent py-2"
                />
              </label>
              <label className="grid gap-1 text-sm">
                {ro ? "Domeniu" : "Category"}
                <select value={group} onChange={event => setGroup(event.target.value)} className="min-h-11 rounded-lg border bg-background px-3">
                  <option value="all">{ro ? "Toate domeniile" : "All categories"}</option>
                  {divisions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
            </div>
            <p role="status" className="my-3 text-sm text-muted-foreground">
              {filtered.length} {ro ? "servicii" : "services"}
            </p>
            {!filtered.length && (
              <button
                className={linkStyle}
                onClick={() => {
                  setQuery("");
                  setGroup("all");
                }}
              >
                {ro ? "Resetează filtrele" : "Reset filters"}
              </button>
            )}
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((c) => (
                <li key={c.id} className="overflow-hidden rounded-2xl border bg-card shadow-sm">
                  <img src={"/images/avy-studio/" + (isStudioExport(c.id) ? "examples/" : "covers/") + c.id + "-" + lang + ".jpg"} width={1200} height={630} loading="lazy" decoding="async" alt="" className="aspect-[2/1] w-full object-cover"/>
                  <div className="p-4">
                  <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    {(() => { const Icon = icons[c.division]; return <Icon size={15} aria-hidden />; })()}
                    {divisions.find(d => d.id === c.division)?.name}
                  </p>
                  <h3>
                    <Link id={"studio-card-" + c.id} className={linkStyle} to={categoryPaths(c)[lang]} state={{ studioOrigin: true }}
                      onClick={event => {
                        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
                          rememberStudioOrigin(locationKey, { query, group, focus: "studio-card-" + c.id });
                      }}>
                      {c[lang]}
                      <ArrowRight size={15} className="shrink-0" />
                    </Link>
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {benefits[c.id][index]}
                  </p>
                  <p className="mt-3 text-xs font-medium">
                    {c.stage === "sample" ? (ro ? "Configurator și mostre" : "Designer and samples") : c.stage === "document-editor"
                      ? ro
                        ? "Editor de documente · " + publicStudioFormats(c.id).join(" · ").toUpperCase()
                        : "Document editor · " + publicStudioFormats(c.id).join(" · ").toUpperCase()
                      : ro
                        ? c.stage === "local-tool"
                          ? "Instrument disponibil"
                          : "Ateliere disponibile"
                        : c.stage === "local-tool"
                          ? "Tool available"
                          : "Workshops available"}
                  </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        </fieldset>
      </main>
      <Footer registrationLabel={category?.id === "logo-profesional" ? (ro ? "Creează un cont pentru exportul 2D standard gratuit" : "Create an account for free standard 2D export") : undefined}><StudioRelated lang={lang} division={division?.id} current={category?.id} /></Footer>
    </>
  );
}
