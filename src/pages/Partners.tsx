import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowDownRight, ArrowUpRight, BadgeCheck, BookOpen, MessagesSquare, Network } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { setPageMeta, setJsonLd } from "@/lib/seo";
import { breadcrumbLd } from "@/lib/structuredData";
import LangSwitch from "@/components/site/LangSwitch";
import Footer from "@/components/site/Footer";
import TechnologyPartnersCarousel from "@/components/services/TechnologyPartnersCarousel";
import PartnershipForm from "@/components/site/PartnershipForm";
import logo from "@/assets/avyron-logo.webp";
import "./partners.css";

const paths = { ro: "/parteneri", en: "/en/partners" };

export default function Partners() {
  const { lang } = useLang();
  const ro = lang === "ro";
  const home = ro ? "/" : "/en";
  useEffect(() => {
    const title = ro ? "Avy Partner — Recomandări și parteneriate B2B | AVYRON" : "Avy Partner — Referrals and B2B partnerships | AVYRON";
    const description = ro
      ? "Recomandă servicii AVYRON sau propune un produs digital pentru clienții tăi. Descoperă programul Avy Partner și trimite o propunere de colaborare."
      : "Refer a business to AVYRON or develop a digital product for your clients. Explore the Avy Partner programme and send your partnership proposal.";
    setPageMeta({ title, description, path: paths[lang], alternates: paths, image: "/images/avy-studio/business-card.webp", imageWidth: 720, imageHeight: 480 });
    setJsonLd("ld-breadcrumb", breadcrumbLd([{ name: ro ? "Acasă" : "Home", path: home }, { name: "Avy Partner", path: paths[lang] }]));
  }, [lang, ro, home]);

  const benefits = [
    { icon: BookOpen, title: ro ? "Biblioteca și AVY Studio" : "The library and AVY Studio", text: ro ? "Explorează biblioteca din contul tău. În AVY Studio poți crea logouri 2D, cărți de vizită și Smart Cards pentru întâlnirile cu clienții." : "Explore the library from your account. Use AVY Studio to create 2D logos, business cards and Smart Cards for client meetings." },
    { icon: Network, title: ro ? "Vizibilitate în rețea" : "Visibility within the network", text: ro ? "Propune un serviciu pentru promovare în rețeaua de conturi AVYRON. Alegem împreună publicul potrivit și modul în care îl prezinți." : "Put a service forward for promotion across the AVYRON account network. Together we choose the right audience and how to introduce it." },
    { icon: MessagesSquare, title: ro ? "Sprijin pentru proiecte" : "Support for your projects", text: ro ? "Stabilim prin parteneriat accesul la consultanță de specialitate, asistență IT prioritară și reduceri pentru serviciile AVYRON de care ai nevoie." : "Your partnership agreement sets out specialist advice, priority IT support and discounts on the AVYRON services your work requires." },
  ];
  return <div className="partner-page bg-background text-foreground">
    <header className="partner-nav partner-wrap">
      <Link to={home} aria-label={ro ? "AVYRON — Acasă" : "AVYRON — Home"}><img src={logo} width={30} height={30} alt="" /> AVYRON</Link>
      <LangSwitch otherLanguageOnly />
    </header>
    <main>
      <section className="partner-hero">
        <div className="partner-wrap partner-hero-grid">
          <div>
            <p className="partner-kicker">Avy Partner</p>
            <h1>{ro ? "Tu cunoști clienții." : "You know your clients."} <em>{ro ? "Noi construim cu tine." : "We build with you."}</em></h1>
            <p className="partner-intro">{ro ? "Recomandă serviciile AVYRON unei afaceri care are nevoie de ele sau transformă o nevoie din domeniul tău într-un produs digital pe care îl oferim împreună." : "Introduce a business that could use AVYRON’s services, or turn a need in your field into a digital product we can offer together."}</p>
            <a className="partner-action" href="#propunere">{ro ? "Propune o colaborare" : "Propose a partnership"} <ArrowDownRight aria-hidden size={18}/></a>
          </div>
          <figure><img src="/images/avy-studio/business-card.webp" width={720} height={480} fetchPriority="high" alt={ro ? "Cărți de vizită AVYRON cu sigla în relief" : "AVYRON business cards with an embossed logo"} /></figure>
        </div>
      </section>
      <div className="partner-wrap">
        <section className="partner-section">
          <h2>{ro ? "Cum putem lucra împreună" : "Ways to work together"}</h2>
          <div className="partner-paths">
            <article><h3>{ro ? "Recomandă un serviciu" : "Refer a service"}</h3>
              <p>{ro ? "Ai un client care deschide un cabinet, își extinde echipa sau pregătește un eveniment? Pune-ne în legătură pentru un website, o carte de vizită digitală sau un set de Smart Cards. Poți participa și dacă ești deja client AVYRON." : "Is a client opening a practice, growing a team or planning an event? Introduce us for a website, a digital business card or a set of Smart Cards. Existing AVYRON clients can take part too."}</p>
              <p><strong>{ro ? "În etapa următoare a programului" : "In the next phase of the programme"}</strong>{ro ? ", clientul recomandat va primi o reducere prin codul tău de partener. După plata serviciului eligibil, valoarea reducerii va intra în contul tău sub formă de credit. De la 500 lei vei putea solicita retragerea pe card." : ", referred clients will receive a discount with your partner code. Once an eligible service is paid for, the value of the discount will be credited to your account. At RON 500 you will be able to request a card payout."}</p>
            </article>
            <article><h3>{ro ? "Dezvoltă un produs cu noi" : "Develop a product with us"}</h3>
              <p>{ro ? "Un avocat sau un notar poate propune un portal de documente. Un contabil sau un consultant financiar poate identifica o raportare care consumă ore în fiecare lună. Pornim de la experiența ta și proiectăm soluția împreună." : "A lawyer or notary might propose a document portal. An accountant or financial consultant might spot a reporting task that takes hours each month. We start with your expertise and design the solution together."}</p>
              <p>{ro ? "Dacă lucrezi în development, marketing sau alte servicii B2B, putem completa oferta ta cu design, integrare ori implementare. Stabilim cine dezvoltă, cine prezintă soluția clienților și ce câștigă fiecare." : "If you work in development, marketing or other B2B services, we can complement your offering with design, integration or delivery. We agree who builds, who introduces the solution to clients and how each partner benefits."}</p>
            </article>
          </div>
        </section>
        <section className="partner-section">
          <span className="partner-badge"><BadgeCheck size={16} aria-hidden />Avy Partner</span>
          <h2>{ro ? "Ce îți oferă contul de partener" : "Inside your partner account"}</h2>
          <p className="partner-note">{ro ? "După asocierea contului cu parteneriatul, insigna Avy Partner apare în profil." : "Once your account is linked to your partnership, the Avy Partner badge appears on your profile."}</p>
          <div className="partner-benefits">{benefits.map(({ icon: Icon, title, text }, i) => <article key={title}>
            <Icon size={22} aria-hidden /><h3>{title}</h3><p>{text}</p>
            {i === 0 && <Link to={ro ? "/biblioteca" : "/en/library"}>{ro ? "Deschide biblioteca" : "Open the library"} <ArrowUpRight size={15} aria-hidden /></Link>}
          </article>)}</div>
        </section>
        <div className="partner-ecosystem"><TechnologyPartnersCarousel lang={lang}/></div>
        <PartnershipForm lang={lang} />
      </div>
    </main>
    <Footer />
  </div>;
}
