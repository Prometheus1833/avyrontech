import { useState } from "react";
import { ArrowRight, Box, Layers, PenTool } from "lucide-react";
import { Link } from "react-router-dom";
import { AI_LOGO_EXPORT_PRICE } from "@/data/logoStudio";
import { STUDIO_PATHS } from "@/data/logoStudioCopy";
import { useLiveLogoPrice } from "@/features/produse/lib/useLogoPrice";
import type { Lang } from "@/i18n/translations";
import type { ContactReceipt } from "@/lib/publicFormRequest";
import { blankStudioContact } from "@/shared/studioQuoteServices";
import { StudioContactForm, StudioReceipt } from "./StudioContactForm";
import "./logoWorkshops.css";

export function LogoWorkshops({ lang }: { lang: Lang }) {
  const ro = lang === "ro";
  const priceMinor = useLiveLogoPrice();
  const price = new Intl.NumberFormat(ro ? "ro-RO" : "en-GB", { maximumFractionDigits: 2 }).format((priceMinor ?? 7_500) / 100);
  const workshops = [
    {
      title: "Logo 2D", icon: PenTool, visual: "flat", href: STUDIO_PATHS[lang],
      use: ro ? "Pentru site, ambalaje și cărți de vizită" : "For websites, packaging and business cards",
      process: ro ? "Alege stilul și culorile, apoi compară patru variante. Formatul vectorial păstrează contururile clare la orice dimensiune."
        : "Choose a style and colours, then compare four designs. Vector artwork keeps edges sharp at any size.",
      cost: ro ? `Export standard gratuit cu un cont AVYRON. Exportul unui concept AI costă ${AI_LOGO_EXPORT_PRICE} lei.`
        : `Standard export is free with an AVYRON account. Exporting an AI concept costs RON ${AI_LOGO_EXPORT_PRICE}.`,
      action: ro ? "Deschide atelierul 2D" : "Open the 2D workshop",
    },
    {
      title: "Logo 3D", icon: Box, visual: "spatial", href: ro ? "/produse/logo/logo-studio-3d" : "/en/products/logo/logo-studio-3d",
      use: ro ? "Pentru prezentări, video și scene interactive" : "For presentations, video and interactive scenes",
      process: ro ? "Pornește de la nume sau monogramă. Reglează materialul, culorile și adâncimea, apoi rotește modelul pentru a vedea cum cade lumina."
        : "Start with a name or monogram. Adjust the material, colours and depth, then rotate the model to see how it catches the light.",
      cost: ro ? `Pachetul digital costă ${price} RON.` : `The digital package costs ${price} RON.`,
      action: ro ? "Explorează atelierul 3D" : "Explore the 3D workshop",
    },
    {
      title: ro ? "Logo la comandă" : "Custom logo", icon: Layers, visual: "bespoke", href: "#logo-request",
      use: ro ? "Pentru o identitate creată special pentru brandul tău" : "For an identity designed specifically for your brand",
      process: ro ? "Trimite un brief. Echipa AVYRON îți propune o direcție vizuală și formatele potrivite pentru utilizările tale."
        : "Send us a brief. The AVYRON team will propose a visual direction and the formats you need.",
      cost: ro ? "Primești o ofertă cu prețul și termenul înainte de începerea proiectului." : "We quote the cost and timeframe before work starts.",
      action: ro ? "Cere o ofertă pentru logo" : "Request a logo quote",
    },
  ];
  return <section id="logo-workshops" className="my-10 scroll-mt-24">
    <h2 className="font-display text-2xl font-bold sm:text-3xl">{ro ? "Unde vei folosi logo-ul?" : "Where will you use your logo?"}</h2>
    <div className="mt-5 grid gap-3 md:grid-cols-3">
      {workshops.map(({ title, icon: Icon, visual, href, use, process, cost, action }) => <article key={title} className="flex flex-col items-start rounded-2xl border bg-card p-3.5 sm:p-4">
        <div className={`studio-logo-sample studio-logo-sample--${visual} mb-4 w-full`} aria-hidden="true">
          <span>{visual === "bespoke" ? "A" : "AVY"}</span>{visual === "bespoke" && <span />}
        </div>
        <h3 className="flex items-center gap-3 font-display text-xl font-bold"><Icon size={22} aria-hidden="true" className="text-primary" />{title}</h3>
        <p className="mt-4 font-semibold">{use}</p>
        <p className="mb-5 mt-2 leading-relaxed text-muted-foreground">{process}</p>
        <p className="mt-auto w-full border-t pt-4 text-sm leading-relaxed">{cost}</p>
        {href.startsWith("#")
          ? <a href={href} className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline">{action}<ArrowRight size={16} aria-hidden="true" /></a>
          : <Link to={href} className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline">{action}<ArrowRight size={16} aria-hidden="true" /></Link>}
      </article>)}
    </div>
  </section>;
}

export function LogoRequest({ lang }: { lang: Lang }) {
  const ro = lang === "ro";
  const [contact, setContact] = useState(blankStudioContact);
  const [receipt, setReceipt] = useState<ContactReceipt>();
  return <section id="logo-request" aria-labelledby="logo-request-heading" className="my-8 grid scroll-mt-24 gap-6 rounded-3xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:p-8 md:grid-cols-[.8fr_1.2fr] md:gap-10">
    <div>
      <h2 id="logo-request-heading" className="font-display text-2xl font-bold sm:text-3xl">{ro ? "Solicită un logo profesional" : "Request a professional logo"}</h2>
      <p className="mt-3 max-w-md leading-relaxed text-muted-foreground">{ro ? "Vrei ca echipa AVYRON să creeze logo-ul? Spune-ne cum se numește brandul și unde vrei să apară. Îți răspundem prin e-mail cu o propunere de design, costul și termenul de livrare." : "Want AVYRON to design your logo? Tell us your brand name and where it will appear. We’ll email you a design proposal with pricing and a delivery timeframe."}</p>
    </div>
    {receipt ? <StudioReceipt receipt={receipt} ro={ro} /> : <StudioContactForm lang={lang} product="studio-quote-logo-design" summary="" config={{}} contact={contact} setContact={setContact} onSaved={setReceipt} />}
  </section>;
}
