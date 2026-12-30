import { useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Code2,
  HeartHandshake,
  Palette,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import logo from "@/assets/avyron-logo.webp";
import ContactBar from "@/components/site/ContactBar";
import Footer from "@/components/site/Footer";
import LangSwitch from "@/components/site/LangSwitch";
import PageBackLink from "@/components/site/PageBackLink";
import ThemeToggle from "@/components/site/ThemeToggle";
import { useCriticalStyles } from "@/lib/useCriticalStyles";
import styles from "./careers.css?inline";

const Careers = () => {
  const { lang } = useLang();
  useCriticalStyles("avyron-careers", styles);
  const ro = lang === "ro";
  const path = ro ? "/cariere" : "/en/careers";

  useEffect(() => {
    window.scrollTo(0, 0);
    const title = ro ? "Cariere la AVYRON | Echipa și modul de lucru" : "Careers at AVYRON | Our team and how we work";
    const description = ro
      ? "Momentan nu avem posturi deschise și nu primim candidaturi spontane. Descoperă cum colaborăm la AVYRON, de la design și dezvoltare la testare și securitate."
      : "We have no open positions and are not accepting unsolicited applications. See how the AVYRON team works across design, engineering, testing and security.";

    Promise.all([import("@/lib/seo"), import("@/lib/structuredData")]).then(
      ([{ setPageMeta, setJsonLd }, { organizationLd, breadcrumbLd }]) => {
        setPageMeta({
          title,
          description,
          path,
          alternates: { ro: "/cariere", en: "/en/careers" },
          image: "/og/about-us-2026.jpg",
          imageAlt: ro
            ? "Cariere la AVYRON"
            : "Careers at AVYRON",
        });
        setJsonLd("ld-organization", organizationLd);
        setJsonLd(
          "ld-breadcrumb",
          breadcrumbLd([
            { name: ro ? "Acasă" : "Home", path: ro ? "/" : "/en" },
            { name: ro ? "Cariere" : "Careers", path },
          ]),
        );
        setJsonLd("ld-careers-page", {
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          description,
          url: `https://avyron.ro${path}`,
          inLanguage: ro ? "ro-RO" : "en",
          about: { "@id": "https://avyron.ro/#organization" },
        });
      },
    );
  }, [path, ro]);

  const disciplines = [
    {
      icon: Palette,
      title: ro ? "Design de produs" : "Product design",
      text: ro ? "Proiectăm fiecare pas, de la prima vizită până la o comandă sau o cerere de ofertă." : "We map the steps from a first visit to placing an order or requesting a quote.",
    },
    {
      icon: Code2,
      title: ro ? "Dezvoltare software" : "Software engineering",
      text: ro ? "Integrăm site-uri și aplicații cu instrumentele pe care echipele le folosesc deja." : "We build websites and apps that connect to the tools teams already use.",
    },
    {
      icon: SearchCheck,
      title: ro ? "Testare și SEO" : "Testing and SEO",
      text: ro ? "Verificăm cum se încarcă paginile, ce pot găsi motoarele de căutare și cum funcționează formularele." : "We check how pages load, what search engines can find and whether forms work as intended.",
    },
    {
      icon: ShieldCheck,
      title: ro ? "Securitate și automatizări" : "Security and automation",
      text: ro ? "Stabilim cine are acces la date și ce acțiuni automate au nevoie de aprobare." : "We define who can access data and which automated actions need human approval.",
    },
  ];

  const principles = ro
    ? ["Documentăm deciziile și motivele lor.", "Stabilim împreună ce înseamnă un proiect finalizat.", "Testăm pe dispozitive diferite înainte de lansare.", "Verificăm rezultatele generate cu AI."]
    : ["We record what we decided and why.", "We agree on what a finished project looks like.", "We test across devices before launch.", "We review AI-generated work."];

  return (
    <main className="avy-careers min-h-screen overflow-x-hidden bg-[#050914] text-white selection:bg-violet-300 selection:text-slate-950">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-[#050914]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            <PageBackLink to={ro ? "/" : "/en"} label={ro ? "Înapoi" : "Back"} inverse />
            <Link to={ro ? "/" : "/en"} className="hidden items-center gap-2.5 sm:flex" aria-label="Avyron">
              <img src={logo} alt="" width={30} height={30} className="size-7 rounded-md object-cover ring-1 ring-white/20" />
              <span className="font-display text-sm font-extrabold tracking-[0.2em]">AVYRON</span>
            </Link>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-2 py-1">
            <LangSwitch />
            <span className="h-3 w-px bg-white/15" aria-hidden />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-white/10 px-4 pb-12 pt-32 sm:pb-16">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,rgba(124,58,237,.25),transparent_35%),radial-gradient(circle_at_82%_30%,rgba(34,211,238,.14),transparent_32%)]" aria-hidden />
        <div className="absolute inset-x-0 top-20 mx-auto h-72 max-w-5xl opacity-30 [background-image:linear-gradient(rgba(255,255,255,.07)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.07)_1px,transparent_1px)] [background-size:38px_38px] [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />
        <div className="relative mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-300/25 bg-violet-300/[0.08] px-4 py-2 text-xs font-medium text-violet-100">
            <BriefcaseBusiness className="size-4" aria-hidden />
            {ro ? "Momentan nu recrutăm" : "We’re not hiring at the moment"}
          </div>
          <h1 className="mt-5 text-5xl leading-[1.06] tracking-tight sm:text-7xl lg:text-8xl">
            <span className="careers-title">{ro ? "Cariere la" : "Careers at"}</span>{" "}
            <span className="bg-gradient-to-r from-violet-200 via-cyan-200 to-blue-300 bg-clip-text text-transparent">AVYRON</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
            {ro
              ? "Nu primim candidaturi spontane în această perioadă. Când vom deschide un post, vom publica aici cerințele și pașii pentru înscriere."
              : "We’re not accepting unsolicited applications. When a role opens, we’ll share the requirements and how to apply here."}
          </p>
        </div>
      </section>

      <section className="px-4 py-12 text-center sm:py-16">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-3xl tracking-tight sm:text-4xl">{ro ? "Cu ce ne ocupăm" : "What we do"}</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {disciplines.map((item) => (
              <article key={item.title} className="rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-white/[0.02] px-11 py-6 sm:px-4">
                <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-violet-300/10 text-violet-200"><item.icon className="size-5" aria-hidden /></span>
                <h3 className="mt-4 text-lg tracking-tight">{item.title}</h3>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-300">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-white/10 bg-white/[0.018] px-4 py-12 text-center sm:py-16">
        <div className="mx-auto max-w-3xl">
          <HeartHandshake className="mx-auto mb-3 size-7 text-violet-200" aria-hidden />
          <h2 className="text-3xl tracking-tight sm:text-4xl">{ro ? "Cum lucrăm împreună" : "How we work together"}</h2>
          <ul className="mt-7 grid gap-3 sm:grid-cols-2">
            {principles.map((principle) => (
              <li key={principle} className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-white/10 bg-[#070d1b] px-11 py-5 sm:px-5">
                <CheckCircle2 className="size-5 text-cyan-300" aria-hidden />
                <span className="text-balance text-sm font-medium leading-relaxed text-slate-200">{principle}</span>
              </li>
            ))}
          </ul>
          <Link to={ro ? "/portofoliu" : "/en/portfolio"} className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-violet-300/30 bg-violet-300/10 px-6 text-sm font-semibold text-violet-100 hover:bg-violet-300/20">
            {ro ? "Vezi proiectele echipei" : "Explore our projects"}<ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>

      <Footer />
      <ContactBar lang={lang} />
    </main>
  );
};

export default Careers;
