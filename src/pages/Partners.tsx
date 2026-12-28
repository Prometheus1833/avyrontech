import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, BadgeCheck, Code2, MonitorSmartphone, Workflow } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { setPageMeta, setJsonLd } from "@/lib/seo";
import { breadcrumbLd } from "@/lib/structuredData";
import { useCriticalStyles } from "@/lib/useCriticalStyles";
import { SERVICE_ROUTES } from "@/data/serviceRoutes";
import LangSwitch from "@/components/site/LangSwitch";
import Footer from "@/components/site/Footer";
import TechnologyPartnersCarousel from "@/components/partners/TechnologyPartnersCarousel";
import PartnershipForm from "@/components/site/PartnershipForm";
import logo from "@/assets/avyron-logo.webp";
import styles from "./partners.css?inline";

const paths = { ro: "/parteneri", en: "/en/partners" };
const image = "/images/partners/skyline-1200.webp";

export default function Partners() {
  const { lang } = useLang();
  const ro = lang === "ro";
  const home = ro ? "/" : "/en";
  useCriticalStyles("avyron-partners", styles);
  useEffect(() => {
    const title = ro ? "Parteneriate IT pentru agenții și consultanți | AVYRON" : "IT partnerships for agencies and consultants | AVYRON";
    const description = ro
      ? "Recomandă un client sau dezvoltă un proiect cu AVYRON. Vezi cum împărțim responsabilitățile pentru site-uri, aplicații și automatizări."
      : "Refer a client or bring AVYRON into a project. See how we share delivery, support and client communication for websites, apps and automation.";
    setPageMeta({
      title, description, path: paths[lang], alternates: paths, image, imageWidth: 1200, imageHeight: 675,
      imageAlt: ro ? "Doi parteneri de afaceri discutând deasupra orașului la apus" : "Two business partners overlooking the city at dusk",
    });
    setJsonLd("ld-breadcrumb", breadcrumbLd([{ name: ro ? "Acasă" : "Home", path: home }, { name: ro ? "Parteneri" : "Partners", path: paths[lang] }]));
  }, [lang, ro, home]);

  const expertise = [
    {
      icon: MonitorSmartphone, path: SERVICE_ROUTES.website[lang],
      title: ro ? "Site-uri și magazine online" : "Websites and online stores",
      text: ro ? "Tu stabilești oferta clientului. Noi proiectăm paginile, configurăm formularele și conectăm magazinul la plăți și livrare." : "You shape the offer. We design the pages, set up enquiry forms and connect the store to payment and shipping providers.",
      link: ro ? "Dezvoltare web" : "Web development",
    },
    {
      icon: Code2, path: SERVICE_ROUTES.apps[lang],
      title: ro ? "Aplicații și integrări" : "Apps and integrations",
      text: ro ? "Transformăm un proces pe care îl cunoști bine într-o aplicație. De exemplu, un portal în care clienții pot urmări stadiul unei comenzi." : "We turn a process you know well into an app. For example, your clients could use a secure portal to track the status of an order.",
      link: ro ? "Aplicații la comandă" : "Custom applications",
    },
    {
      icon: Workflow, path: SERVICE_ROUTES.automationAi[lang],
      title: ro ? "Automatizări și AI" : "Automation and AI",
      text: ro ? "Conectăm formularele la CRM, direcționăm cererile către echipa potrivită și pregătim răspunsuri pe care le poți verifica înainte de trimitere." : "We connect forms to your CRM, route enquiries to the right team and prepare draft replies for review before anyone sends them.",
      link: ro ? "Automatizări pentru firme" : "Business automation",
    },
  ];

  return <div className="partner-page bg-background text-foreground">
    <header className="partner-nav partner-wrap">
      <Link to={home} aria-label={ro ? "AVYRON — Acasă" : "AVYRON — Home"}><img src={logo} width={30} height={30} alt="" /> AVYRON</Link>
      <LangSwitch otherLanguageOnly />
    </header>
    <main>
      <section className="partner-hero" aria-labelledby="partner-title">
        <picture>
          <source media="(max-width: 740px)" srcSet="/images/partners/skyline-540.webp 540w, /images/partners/skyline-940.webp 940w" sizes="100vw" />
          <img src={image} srcSet={image + " 1200w, /images/partners/skyline-1920.webp 1920w, /images/partners/skyline-3840.webp 3840w"} sizes="100vw" width={1200} height={675} fetchPriority="high" alt="" />
        </picture>
        <div className="partner-wrap partner-hero-copy">
          <p className="partner-kicker">Avy Partner</p>
          <h1 id="partner-title">{ro ? "Parteneriate IT" : "IT partnerships"} <span>{ro ? "cu AVYRON" : "with AVYRON"}</span></h1>
          <p className="partner-intro">{ro ? "Recomandă un client sau dezvoltă un produs digital alături de noi. Completăm experiența ta în domeniu cu design, programare și suport tehnic." : "Refer a client or build a digital product with us. You bring industry expertise. We bring design, software engineering and technical support."}</p>
          <a className="partner-action" href="#propunere">{ro ? "Propune o colaborare" : "Propose a partnership"} <ArrowDownRight aria-hidden size={18}/></a>
        </div>
      </section>
      <div className="partner-wrap">
        <section className="partner-section">
          <h2>{ro ? "Ce putem livra pentru clienții tăi" : "What we can deliver for your clients"}</h2>
          <div className="partner-benefits">{expertise.map(({ icon: Icon, title, text, link, path }) => <article key={title}>
            <Icon size={24} aria-hidden /><h3>{title}</h3><p>{text}</p>
            <Link to={path}>{link} <ArrowUpRight size={15} aria-hidden /></Link>
          </article>)}</div>
          <aside className="partner-offer">
            <BadgeCheck aria-hidden size={28} />
            <div>
              <h3>{ro ? "Website cu dezvoltare gratuită prin abonament" : "A website with no development fee on a subscription"}</h3>
              <p>{ro ? "Dezvoltarea site-ului de prezentare costă 0 lei. Abonamentul lunar acoperă găzduirea, securitatea și mentenanța. Dacă vrei un domeniu propriu, îl furnizezi separat." : "There is no development fee for a business website. The monthly plan covers hosting, security and maintenance. You supply your own domain if you want to use one."}</p>
              <Link to={SERVICE_ROUTES.websiteSubscription[lang]}>{ro ? "Compară abonamentele și costurile" : "Compare plans and costs"} <ArrowUpRight size={15} aria-hidden /></Link>
            </div>
          </aside>
        </section>
        <section className="partner-section">
          <h2>{ro ? "Cum lucrăm împreună" : "How we work together"}</h2>
          <div className="partner-paths">
            <article><h3>{ro ? "Recomanzi un client" : "Refer a client"}</h3>
              <p>{ro ? "Descrie serviciul de care are nevoie clientul, fără să ne trimiți datele lui personale. Discutăm întâi cu tine și stabilim cum facem prezentarea, cu acordul clientului." : "Tell us what your client needs without sharing their personal details. We’ll talk to you first and agree on an introduction with the client’s permission."}</p>
              <p>{ro ? "De exemplu, dacă pregătești o campanie, putem construi pagina de prezentare și conecta formularul la sistemul de vânzări al clientului." : "For example, if you are planning a campaign, we can build the landing page and connect its form to your client’s sales system."}</p>
            </article>
            <article><h3>{ro ? "Dezvoltăm un produs comun" : "Build a product together"}</h3>
              <p>{ro ? "Dacă aceeași problemă apare la mai mulți clienți, alegem un prim caz de utilizare. Pentru o firmă de contabilitate, acesta poate fi colectarea documentelor lunare într-un singur portal." : "When several clients face the same problem, we start with one use case. An accounting firm, for example, might need a single portal to collect monthly documents."}</p>
              <p>{ro ? "Înainte de implementare stabilim ce intră în prima versiune, bugetul, cine discută cu beneficiarul și cine asigură suportul după lansare." : "Before development begins, we agree on the first release, budget, client contact and responsibility for support after launch."}</p>
            </article>
          </div>
        </section>
        <section className="partner-section partner-program">
          <h2>{ro ? "Beneficiile Avy Partner" : "Avy Partner benefits"}</h2>
          <p>{ro ? "După asocierea contului, insigna Avy Partner apare în profil. Putem include în acord asistență IT prioritară, reduceri pentru servicii sau promovarea unei oferte comune. Confirmăm în scris condițiile și perioada fiecărei promoții." : "Once your account is linked, your profile displays the Avy Partner badge. Your agreement can include priority IT support, service discounts or a joint promotion. We confirm eligibility and dates in writing."}</p>
          <nav aria-label={ro ? "Resurse pentru parteneri" : "Partner resources"}>
            <Link to={ro ? "/biblioteca" : "/en/library"}>{ro ? "Biblioteca din cont" : "Account library"} <ArrowUpRight size={15} aria-hidden /></Link>
            <Link to={ro ? "/studio" : "/en/studio"}>AVY Studio <ArrowUpRight size={15} aria-hidden /></Link>
            <Link to={ro ? "/portofoliu" : "/en/portfolio"}>{ro ? "Proiecte livrate" : "Our work"} <ArrowUpRight size={15} aria-hidden /></Link>
          </nav>
        </section>
        <div className="partner-ecosystem"><TechnologyPartnersCarousel lang={lang}/></div>
        <PartnershipForm lang={lang} />
      </div>
    </main>
    <Footer />
  </div>;
}
