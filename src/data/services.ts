import type { Lang } from "@/i18n/translations";
import { SERVICE_ROUTES } from "./serviceRoutes";
import {
  LOGO3D_FAQ,
  LOGO3D_HERO,
  LOGO3D_META,
  LOGO3D_PATHS,
  LOGO3D_PROCESS,
  LOGO3D_STATES,
  LOGO3D_TIERS,
} from "./logo3d";

/**
 * Service catalog used by the /servicii hub and the dedicated service landing
 * pages under /servicii/* (RO) and /en/services/* (EN).
 *
 * Content is written for SEO: each service has a unique title, description,
 * intro copy, benefit blocks, a delivery process and an FAQ (rendered as FAQPage JSON-LD).
 */

export type {ServiceKey} from "../shared/serviceTypes";
import type {ServiceKey} from "../shared/serviceTypes";

export type IconKey =
  | "globe"
  | "share"
  | "store"
  | "smartphone"
  | "cpu"
  | "scan"
  | "check"
  | "shield"
  | "zap"
  | "search"
  | "gauge"
  | "accessibility"
  | "chart"
  | "palette"
  | "code"
  | "cloud"
  | "users"
  | "bug"
  | "flask"
  | "clock";


export type ServiceCopy = {
  name: string;
  kicker: string;
  subtitle: string;
  tagline: string;
  metaTitle: string;
  metaDescription: string;
  heroTitle: string;
  heroLead: string;
  intro: string[];
  highlights: Array<{ icon: IconKey; title: string; desc: string }>;
  deliverables: string[];
  process: Array<{ title: string; desc: string }>;
  faq: Array<{ q: string; a: string }>;
  ctaTitle: string;
  ctaDesc: string;
  ctaButton: string;
  whatsapp: string;
  /** Optional, page-specific enrichments (currently used by the premium website page). */
  heroStats?: Array<{ value: string; label: string }>;
  audiences?: {
    title: string;
    lead: string;
    items: Array<{ icon: IconKey; title: string; desc: string }>;
  };
  tech?: {
    title: string;
    lead: string;
    groups: Array<{ name: string; items: string[] }>;
  };
  advice?: {
    title: string;
    lead: string;
    items: Array<{ title: string; desc: string }>;
  };
};


export type Service = {
  key: ServiceKey;
  category: "presence" | "brand" | "commerce" | "software" | "quality";
  icon: IconKey;
  /** RO path (canonical) and EN path. */
  path: { ro: string; en: string };
  /** Primary, fixed commercial price in RON. */
  priceRon: number;
  /** Fixed, rounded EUR display price; never a live conversion. */
  priceEur: number;
  /** Displayed as "de la / from" when true. */
  from: boolean;
  duration: { ro: string; en: string };
  /** Tailwind accent tokens for gradients/borders. */
  accent: {
    from: string;
    to: string;
    border: string;
    text: string;
    glow: string;
    chipBg: string;
    chipText: string;
  };
  copy: Record<Lang, ServiceCopy>;
};

/**
 * Logo Dinamic 3D has its own page (/servicii/creare-logo-3d-dinamic-cinematic); this entry only feeds the
 * shared lists (other services, cards), built from the page's own data file.
 */
function logoService(): Service {
  const copy = (lang: Lang): ServiceCopy => {
    const meta = LOGO3D_META[lang];
    const hero = LOGO3D_HERO[lang];
    const ro = lang === "ro";
    return {
      name: meta.name,
      kicker: ro ? "Serviciu nou" : "New service",
      subtitle: ro ? "Logo gândit pentru print, 3D și mișcare" : "A logo designed for print, 3D and motion",
      tagline: ro ? "Logo-ul tău, în volum și în mișcare." : "Your logo, in volume and in motion.",
      metaTitle: meta.title,
      metaDescription: meta.description,
      heroTitle: hero.title,
      heroLead: hero.lead,
      intro: [LOGO3D_STATES[lang].lead],
      highlights: LOGO3D_STATES[lang].items.map((it, i) => ({
        icon: (["palette", "cloud", "zap"] as const)[i],
        title: it.title,
        desc: it.text,
      })),
      deliverables: LOGO3D_TIERS[lang][1].includes,
      process: LOGO3D_PROCESS[lang].steps.map((s) => ({ title: s.title, desc: s.text })),
      faq: LOGO3D_FAQ[lang],
      ctaTitle: ro ? "Hai să-i dăm volum brandului tău" : "Let's give your brand some volume",
      ctaDesc: hero.delivery,
      ctaButton: hero.primary,
      whatsapp: ro ? "Bună! Aș vrea un Logo Profesional 3D." : "Hi! I'd like a Professional 3D Logo.",
    };
  };
  return {
    key: "logo-3d",
    category: "brand",
    icon: "palette",
    path: SERVICE_ROUTES.logo3d,
    priceRon: 500,
    priceEur: 100,
    from: true,
    duration: { ro: "5–15 zile", en: "5–15 days" },
    accent: {
      from: "from-violet-400",
      to: "to-sky-500",
      border: "border-violet-300/25",
      text: "text-violet-300",
      glow: "bg-violet-400/15",
      chipBg: "bg-violet-300/10 border-violet-300/30",
      chipText: "text-violet-700 dark:text-violet-200",
    },
    copy: { ro: copy("ro"), en: copy("en") },
  };
}

const CATALOG: Service[] = [
  logoService(),
  {
    key: "premium-website",
    category: "presence",
    icon: "globe",
    path: SERVICE_ROUTES.website,
    priceRon: 1450,
    priceEur: 280,
    from: true,
    duration: { ro: "2–5 zile", en: "2–5 days" },
    accent: {
      from: "from-cyan-400",
      to: "to-blue-600",
      border: "border-cyan-300/25",
      text: "text-cyan-300",
      glow: "bg-cyan-400/15",
      chipBg: "bg-cyan-300/10 border-cyan-300/30",
      chipText: "text-cyan-700 dark:text-cyan-200",
    },
    copy: {
      ro: {
        name: "Site Prezentare Profesional",
        kicker: "Serviciu web complet",
        subtitle: "Identitate online pentru firme și profesioniști",
        tagline: "Un site care poartă semnătura ta.",
        metaTitle: "Creare site de prezentare profesional pentru firme | AVYRON",
        metaDescription:
          "Creare site de prezentare pentru firme și profesioniști. Design personalizat, pagini de servicii, portofoliu, contact și administrare simplă. Vezi proiectele AVYRON.",
        heroTitle: "Site de prezentare pe măsura afacerii tale.",
        heroLead:
          "Un site de prezentare care explică limpede cine ești, ce faci și cum poți fi contactat. Design, texte și imagini construite în jurul identității tale.",
        intro: [
          "De la prima vizită, oamenii trebuie să înțeleagă ce faci, pentru cine lucrezi și ce te recomandă. Punem în prim-plan serviciile, echipa și proiectele tale.",
          "Pornim de la povestea activității tale. Alegem împreună paginile, tonul și imaginile, apoi îți arătăm site-ul înainte de lansare.",
          "La predare primești panoul de administrare, ghidul și o sesiune de instruire. Poți actualiza singur conținutul pe măsură ce afacerea evoluează.",
        ],
        highlights: [
          {
            icon: "palette",
            title: "Design pe identitatea ta",
            desc: "Culorile, tipografia și imaginile dau aceeași impresie de la prima pagină până la contact.",
          },
          {
            icon: "search",
            title: "Pagini clare pentru Google",
            desc: "Organizăm serviciile și localitățile relevante, cu titluri și descrieri proprii pentru fiecare pagină.",
          },
          {
            icon: "gauge",
            title: "Confort pe orice ecran",
            desc: "Vizitatorii pot citi informațiile și pot deschide galeriile ușor, inclusiv de pe telefon.",
          },
          {
            icon: "shield",
            title: "Contact fără fricțiune",
            desc: "Telefonul, WhatsApp și formularul sunt ușor de găsit. Formularul are protecție anti-spam.",
          },
          {
            icon: "users",
            title: "Conținut pe care îl poți actualiza",
            desc: "Editezi serviciile, imaginile, programul și datele de contact din panoul de administrare.",
          },
          {
            icon: "clock",
            title: "Previzualizare înainte de lansare",
            desc: "Primești un link de test și poți cere ajustări în rundele agreate.",
          },
        ],
        deliverables: [
          "Logo static pregătit împreună cu tine",
          "Plan de pagini pentru servicii, echipă și contact",
          "Texte pentru paginile de prezentare",
          "Fotografii optimizate și galerii de proiecte",
          "Titluri, descrieri și structură pentru Google",
          "Configurare Analytics sau Meta Pixel conform acordului",
          "Formular de contact protejat împotriva mesajelor nedorite",
          "Adresă de e-mail profesională pe domeniul tău",
          "Conexiune HTTPS și copie de rezervă inițială",
          "Informare de confidențialitate și opțiuni pentru cookie-uri",
          "Panou pentru editarea conținutului",
          "Ghid și sesiune de instruire",
          "Suport în perioada agreată prin ofertă",
        ],
        process: [
          {
            title: "Brief de proiect",
            desc: "Clarificăm activitatea, publicul și ce trebuie să poată găsi un vizitator pe site.",
          },
          {
            title: "Hartă de pagini și conținut",
            desc: "Alegi împreună cu noi ce prezintă fiecare pagină. Verifici mesajele înainte de design.",
          },
          {
            title: "Design în previzualizare",
            desc: "Vezi cum arată site-ul pe un link de test și trimiți observațiile din rundele agreate.",
          },
          {
            title: "Verificări înainte de lansare",
            desc: "Testăm citirea pe mobil, încărcarea paginilor, navigarea cu tastatura și trimiterea formularului.",
          },
          {
            title: "Publicare și predare",
            desc: "Publicăm pe domeniul tău, pregătim indexarea și îți arătăm cum actualizezi conținutul.",
          },
        ],
        faq: [
          {
            q: "Cât costă un site de prezentare profesional?",
            a: "Configurația de bază pornește de la 1.450 lei și include design personalizat, conținut, SEO tehnic, panou de administrare și email pe domeniu. Prețul final depinde de structură, funcționalități și oferta agreată.",
          },
          {
            q: "În cât timp este gata site-ul?",
            a: "În general 2–5 zile lucrătoare de la momentul în care avem informațiile și materialele necesare. Proiectele cu multe pagini sau integrări speciale pot dura mai mult, iar termenul exact ți-l comunicăm înainte de start.",
          },
          {
            q: "Trebuie să plătesc lunar ceva?",
            a: "Nu. După livrare nu ai nimic de plătit pentru o perioadă între 1 lună și 1 an, în funcție de configurația inițială. Ulterior poți alege un pachet de mentenanță sau poți administra singur site-ul.",
          },
          {
            q: "Pot actualiza singur conținutul site-ului?",
            a: "Da. Primești un panou de administrare complet, un ghid scris și o sesiune live în care îți arătăm exact cum se fac modificările.",
          },
          {
            q: "Site-ul apare în Google?",
            a: "Pregătim paginile pentru căutare și trimitem harta site-ului în Google Search Console. Google decide când indexează paginile și unde apar în rezultate.",
          },
          { q: "Ce schimbă devizul unui site pentru firmă?", a: "Două site-uri cu cinci pagini pot cere bugete diferite. Un formular simplu trimite o cerere. O programare verifică intervale libere, confirmă rezervarea și permite anularea. Pentru o estimare, precizează limbile, cine scrie textele și ce trebuie să se întâmple după trimitere." },
        ],
        ctaTitle: "Cum vrei să fii prezent online?",
        ctaDesc:
          "Povestește-ne despre activitatea ta. Îți propunem gratuit o structură de pagini și o direcție vizuală pentru site.",
        ctaButton: "Discută proiectul",
        whatsapp: "Bună! Sunt interesat de Site Prezentare Profesional.",
        heroStats: [
          { value: "2–5", label: "zile până la lansare" },
          { value: "90+", label: "țintă Lighthouse" },
          { value: "RO/EN", label: "structură bilingvă" },
          { value: "SLA", label: "suport definit contractual" },
        ],
        audiences: {
          title: "Același standard, o prezentare pentru domeniul tău",
          lead: "Fiecare domeniu are informații pe care vizitatorii le caută întâi. Le așezăm acolo unde le găsesc ușor.",
          items: [
            {
              icon: "globe",
              title: "Afaceri locale",
              desc: "Serviciile, programul, harta și telefonul sunt vizibile din primele pagini.",
            },
            {
              icon: "chart",
              title: "Branduri naționale",
              desc: "Un stil vizual unitar pentru echipe, locații și servicii. Putem adăuga și o versiune în engleză.",
            },
            {
              icon: "shield",
              title: "Avocați și cabinete juridice",
              desc: "Arii de practică, profiluri profesionale și un traseu clar pentru o primă discuție.",
            },
            {
              icon: "users",
              title: "Consultanți financiari și de business",
              desc: "Expertiză, metodă de lucru și studii de caz, prezentate într-o structură ușor de parcurs.",
            },
            {
              icon: "accessibility",
              title: "Cabinete medicale și wellbeing",
              desc: "Prezinți echipa și serviciile, cu informații clare despre locație și programări.",
            },
            {
              icon: "store",
              title: "Studiouri, agenții și creatori",
              desc: "Galerii, pagini de proiect și un mod simplu de a discuta despre o colaborare.",
            },
          ],
        },
        tech: {
          title: "Tehnologii moderne, pe înțelesul tău",
          lead: "Ce vei observa în folosirea site-ului, de la citirea pe mobil până la actualizarea conținutului.",
          groups: [
            { name: "Design care se adaptează", items: ["Layout pentru telefon, tabletă și desktop", "Tipografie și contrast lizibile", "Formulare ușor de folosit cu tastatura", "Navigare consecventă", "Stil adaptat identității vizuale"] },
            { name: "Încărcare și găzduire", items: ["Fotografii adaptate ecranului", "Livrare prin rețeaua Cloudflare", "Conexiune securizată prin HTTPS", "Încărcare progresivă a imaginilor", "Resurse reutilizate între pagini"] },
            { name: "Vizibilitate în căutare", items: ["Titluri și descrieri proprii pentru pagini", "Hartă a site-ului pentru Google", "Versiuni de limbă conectate, unde e cazul", "Structură clară pentru servicii", "Search Console la lansare"] },
            { name: "Verificări și protecție", items: ["Testarea paginilor pe dimensiuni diferite", "Protecție anti-spam pentru formulare", "Backup și monitorizare, conform ofertei", "Verificarea accesibilității", "Testarea formularului de contact"] },
          ],
        },
        advice: {
          title: "Cum ții site-ul la zi",
          lead: "După predare ai acces la conținut. Iată ce poți actualiza și ce stabilim împreună pentru suport.",
          items: [
            {
              title: "Primele verificări",
              desc: "Confirmă că datele de contact sunt corecte și că formularul ajunge la persoana potrivită.",
            },
            {
              title: "Profilul din Google",
              desc: "Menține numele, programul și adresa în acord cu profilul public al afacerii.",
            },
            {
              title: "Portofoliul",
              desc: "Adaugă lucrări reprezentative și spune pe scurt ce ai realizat și pentru cine.",
            },
            {
              title: "Pagini de servicii",
              desc: "Actualizează serviciile, echipa și programul când se schimbă.",
            },
            {
              title: "Acces și copii de rezervă",
              desc: "Păstrează accesul la domeniu și conturile importante. Backupul și intervențiile se stabilesc în ofertă.",
            },
            {
              title: "Pagini noi",
              desc: "Poți adăuga informații despre o locație, un serviciu sau un proiect când ai nevoie.",
            },
          ],
        },

      },
      en: {
        name: "Premium Presentation Website",
        kicker: "Complete web service",
        subtitle: "An online identity for businesses and professionals",
        tagline: "A website with your signature.",
        metaTitle: "Custom business website design and development | AVYRON",
        metaDescription:
          "Custom presentation websites for businesses and professionals, with service pages, portfolio, contact and simple editing. Explore AVYRON’s work.",
        heroTitle: "A bespoke website for your business.",
        heroLead:
          "A presentation website that makes it clear who you are, what you do and how to reach you. Design, copy and imagery shaped around your identity.",
        intro: [
          "On the first visit, people should understand what you do, who you work with and why they can trust you. We bring your services, team and work to the foreground.",
          "We start with the story behind your work. Together we choose the pages, tone and imagery, then show you the site before launch.",
          "At handover you receive the editing panel, a guide and a training session. You can update your content as your business evolves.",
        ],
        highlights: [
          {
            icon: "palette",
            title: "Design shaped around your identity",
            desc: "Colours, type and imagery feel consistent from the first page to the contact form.",
          },
          {
            icon: "search",
            title: "Clear pages for Google",
            desc: "We organize your services and relevant locations, with individual page titles and descriptions.",
          },
          {
            icon: "gauge",
            title: "Comfort on every screen",
            desc: "Visitors can read information and browse galleries easily, including on their phones.",
          },
          {
            icon: "shield",
            title: "Easy to get in touch",
            desc: "Phone, WhatsApp and the contact form are easy to find. The form has spam protection.",
          },
          {
            icon: "users",
            title: "Content you can update",
            desc: "Edit services, photography, hours and contact details in the admin panel.",
          },
          {
            icon: "clock",
            title: "Preview before launch",
            desc: "See a preview link and request adjustments during the agreed review rounds.",
          },
        ],
        deliverables: [
          "Static logo prepared with you",
          "Page plan for services, team and contact",
          "Copy for your presentation pages",
          "Optimized photography and project galleries",
          "Page titles, descriptions and site structure for Google",
          "Analytics or Meta Pixel setup as agreed",
          "Contact form with spam protection",
          "Professional email on your domain",
          "HTTPS connection and initial backup",
          "Privacy notice and cookie controls",
          "Content editing panel",
          "Editing guide and training session",
          "Support for the period agreed in the proposal",
        ],
        process: [
          {
            title: "Project brief",
            desc: "We clarify your work, your audience and what visitors need to find.",
          },
          {
            title: "Page plan and content",
            desc: "We decide together what each page should cover. You review the copy before design.",
          },
          {
            title: "Design preview",
            desc: "See the site on a preview link and share feedback during the agreed rounds.",
          },
          {
            title: "Before launch",
            desc: "We check mobile readability, page speed, keyboard navigation and the contact form.",
          },
          {
            title: "Publication and handover",
            desc: "We publish on your domain, prepare it for indexing and show you how to update content.",
          },
        ],
        faq: [
          {
            q: "How much does a professional presentation website cost?",
            a: "The base configuration starts at 1,450 RON and includes custom design, content, technical SEO, an admin panel and domain email. Final pricing depends on the agreed structure and features.",
          },
          {
            q: "How long does it take?",
            a: "Usually 2–5 working days from the moment we have the required information and materials. Larger projects or special integrations may take longer; we confirm the exact timeline before we start.",
          },
          {
            q: "Do I have to pay monthly?",
            a: "No. After delivery you owe nothing for a period between 1 month and 1 year, depending on the initial configuration. Afterwards you can choose a care plan or manage the site yourself.",
          },
          {
            q: "Can I update the website content myself?",
            a: "Yes. You get a full admin panel, a written guide and a live session showing exactly how to make changes.",
          },
          {
            q: "Will the site appear in Google?",
            a: "We prepare pages for search and submit the sitemap in Google Search Console. Google decides when to index pages and where they appear in results.",
          },
          { q: "What drives the cost of a small business website?", a: "A five-page site with an enquiry form needs less setup than one that checks availability, books a slot and handles cancellations. List your languages, who supplies the copy and what should happen after a visitor submits the form." },
        ],
        ctaTitle: "How would you like to present yourself online?",
        ctaDesc:
          "Tell us about your work. We’ll propose a page structure and visual direction for your site at no charge.",
        ctaButton: "Discuss your project",
        whatsapp: "Hi! I'm interested in the Premium Presentation Website.",
        heroStats: [
          { value: "2–5", label: "days to launch" },
          { value: "90+", label: "Lighthouse target" },
          { value: "RO/EN", label: "bilingual ready" },
          { value: "SLA", label: "contract-defined support" },
        ],
        audiences: {
          title: "The same standard, tailored to your field",
          lead: "Visitors look for different information in every field. We put it where they can find it quickly.",
          items: [
            {
              icon: "globe",
              title: "Local businesses",
              desc: "Opening hours, services, directions and phone details are easy to find.",
            },
            {
              icon: "chart",
              title: "National brands",
              desc: "A consistent visual identity for teams, locations and services, with an additional language when needed.",
            },
            {
              icon: "shield",
              title: "Lawyers & legal practices",
              desc: "Practice areas, professional profiles and a clear way to arrange an initial conversation.",
            },
            {
              icon: "users",
              title: "Financial & business consultants",
              desc: "Expertise, ways of working and case studies in a structure that is easy to browse.",
            },
            {
              icon: "accessibility",
              title: "Medical & wellbeing practices",
              desc: "Introduce your team and services, with clear location and appointment details.",
            },
            {
              icon: "store",
              title: "Studios, agencies & creators",
              desc: "Galleries, project pages and a straightforward way to discuss a collaboration.",
            },
          ],
        },
        tech: {
          title: "Modern technology, explained clearly",
          lead: "What you will notice when using your site, from reading on mobile to updating content.",
          groups: [
            { name: "Design that adapts", items: ["Layouts for phones, tablets and desktops", "Readable typography and contrast", "Keyboard-friendly forms", "Consistent navigation", "Styling based on your visual identity"] },
            { name: "Speed and hosting", items: ["Images sized for each screen", "Delivery through the Cloudflare network", "Secure HTTPS connection", "Progressive image loading", "Shared resources across pages"] },
            { name: "Search visibility", items: ["Individual titles and descriptions for pages", "A sitemap for Google", "Linked language versions where applicable", "Clear structure for service pages", "Search Console at launch"] },
            { name: "Testing and protection", items: ["Page testing at different screen sizes", "Spam protection for forms", "Backups and monitoring as agreed", "Accessibility checks", "Contact form testing"] },
          ],
        },
        advice: {
          title: "Keeping your site up to date",
          lead: "After handover you can edit the site. Here is what you can update and what we agree on for support.",
          items: [
            {
              title: "First checks",
              desc: "Confirm that contact details are correct and the form reaches the right person.",
            },
            {
              title: "Your Google profile",
              desc: "Keep the name, opening hours and address consistent with the public business profile.",
            },
            {
              title: "The portfolio",
              desc: "Add representative work and briefly explain what you did and who it was for.",
            },
            {
              title: "Service pages",
              desc: "Update services, team and opening hours when they change.",
            },
            {
              title: "Access and backups",
              desc: "Keep access to your domain and key accounts. Backup and maintenance terms are agreed in the proposal.",
            },
            {
              title: "New pages",
              desc: "Add information about a location, service or project when needed.",
            },
          ],
        },

      },
    },
  },
  {
    key: "social-identity",
    category: "presence",
    icon: "share",
    path: SERVICE_ROUTES.socialIdentity,
    priceRon: 1300,
    priceEur: 250,
    from: true,
    duration: { ro: "2–5 zile", en: "2–5 days" },
    accent: {
      from: "from-pink-500",
      to: "to-purple-600",
      border: "border-pink-300/25",
      text: "text-pink-300",
      glow: "bg-pink-400/15",
      chipBg: "bg-pink-300/10 border-pink-300/30",
      chipText: "text-pink-700 dark:text-pink-200",
    },
    copy: {
      ro: {
        name: "Identitate Social Media",
        kicker: "Identitate digitală",
        subtitle: "Facebook · Instagram · TikTok",
        tagline: "Prezență socială coerentă, construită de la zero.",
        metaTitle: "Identitate vizuală pentru Instagram, Facebook și TikTok | AVYRON",
        metaDescription:
          "Construim identitatea ta în social media de la zero: conturi business, bio optimizate, grid vizual coerent, 6–9 postări inițiale și calendar editorial 30 de zile. De la 250€.",
        heroTitle: "Identitate Social Media",
        heroLead:
          "Conturi profesionale pe Facebook, Instagram și TikTok, unite de aceeași identitate vizuală și pregătite să transforme urmăritorii în clienți.",
        intro: [
          "Majoritatea afacerilor mici pierd clienți nu pentru că nu sunt pe social media, ci pentru că prezența lor arată improvizat: bio incomplet, poze inconsistente, niciun buton de contact, postări fără direcție. Primul contact al clientului cu brandul tău se întâmplă adesea într-un feed — merită să arate bine.",
          "Construim identitatea completă: conturi business configurate corect, descrieri optimizate cu cuvintele pe care oamenii chiar le caută, un grid vizual coerent, butoane de comandă și contact, plus un pachet de postări inițiale care dau tonul.",
          "Totul se conectează cu website-ul tău și cu pixelurile de tracking, ca să știi exact de unde vin clienții și ce funcționează.",
        ],
        highlights: [
          {
            icon: "check",
            title: "Conturi business configurate",
            desc: "Facebook Page, Instagram Business și TikTok Business create și verificate corect, cu setări de siguranță și recuperare cont.",
          },
          {
            icon: "palette",
            title: "Identitate vizuală unitară",
            desc: "Poză de profil, cover și template-uri de postare care folosesc aceeași paletă și tipografie ca site-ul tău.",
          },
          {
            icon: "search",
            title: "Bio optimizate",
            desc: "Descrieri scrise cu cuvinte cheie locale, ca profilul tău să apară în căutările din aplicație și în Google.",
          },
          {
            icon: "zap",
            title: "Pachet de start",
            desc: "6–9 postări inițiale gândite ca un grid estetic, plus calendar editorial pentru primele 30 de zile.",
          },
          {
            icon: "share",
            title: "Butoane de acțiune",
            desc: "WhatsApp, Mesaj, Sună, Rezervă și link-in-bio unificat care duce vizitatorul direct la produs sau serviciu.",
          },
          {
            icon: "chart",
            title: "Tracking conectat",
            desc: "Meta Pixel și TikTok Pixel legate de site, ca să măsori exact ce conținut aduce trafic și conversii.",
          },
        ],
        deliverables: [
          "Creare conturi Facebook, Instagram și TikTok Business",
          "Descrieri (bio) profesionale optimizate cu cuvinte cheie",
          "Poză de profil, cover și template-uri vizuale de brand",
          "Pachet de 6–9 postări inițiale (grid estetic)",
          "Calendar editorial pentru primele 30 de zile",
          "Butoane de comenzi și contact configurate",
          "Sincronizare cu website-ul și pixelurile de tracking",
          "Link-in-bio unificat cu redirect către produse",
          "Recomandări de conținut TikTok pentru domeniul tău",
          "Setări de siguranță și recuperare cont",
        ],
        process: [
          { title: "Brief de brand", desc: "Stabilim tonul, publicul și mesajele principale ale afacerii tale." },
          { title: "Identitate vizuală", desc: "Pregătim paleta, template-urile și materialele grafice pentru toate platformele." },
          { title: "Configurare conturi", desc: "Creăm și securizăm conturile business, cu toate setările și integrările necesare." },
          { title: "Conținut inițial", desc: "Publicăm pachetul de postări și construim calendarul pe 30 de zile." },
          { title: "Predare", desc: "Îți dăm accesele, ghidul de postare și recomandările pentru lunile următoare." },
        ],
        faq: [
          {
            q: "Postați voi în continuare după livrare?",
            a: "Pachetul include configurarea și primele postări. Administrarea continuă (postări periodice, răspuns la mesaje, campanii) intră în pachetele de mentenanță Pro și Pro Activ.",
          },
          {
            q: "Am deja conturi. Le puteți îmbunătăți?",
            a: "Da. Facem un audit al conturilor existente, corectăm setările, rescriem bio-urile și aducem identitatea vizuală la același standard, fără să pierzi urmăritorii actuali.",
          },
          {
            q: "Ce se întâmplă dacă nu am fotografii?",
            a: "Putem crea materiale grafice, putem edita fotografiile pe care le ai sau putem folosi imagini licențiate. Discutăm opțiunile la brief.",
          },
          {
            q: "Se leagă de site-ul meu?",
            a: "Da. Conectăm conturile cu website-ul, instalăm pixelurile Meta și TikTok și configurăm link-in-bio, ca traficul social să ajungă direct în paginile care convertesc.",
          },
          {
            q: "Cum scriu o descriere bio pentru Instagram?",
            a: "Spune ce oferi, cui te adresezi și ce poate face cititorul în continuare. De exemplu, pentru un atelier de ceramică: «Cești lucrate manual pentru iubitorii de cafea. Vezi colecția de sezon ↓». Linkul din profil ar trebui să deschidă chiar colecția menționată.",
          },
          { q: "Cum verific dacă profilul firmei explică oferta?", a: "Privește profilul pe telefon. Poți recunoaște sigla în cerc, înțelege serviciul din prima propoziție și ajunge la oferta potrivită prin link? Pentru un atelier, o descriere precum „Mobilă la comandă. Trimite dimensiunile pentru o estimare” indică și pasul următor." },
        ],
        ctaTitle: "Pornim identitatea ta socială?",
        ctaDesc: "Îți spunem gratuit ce lipsește acum din prezența ta online și ce ar aduce cel mai repede rezultate.",
        ctaButton: "Vreau Identitate Social Media",
        whatsapp: "Bună! Sunt interesat de pachetul Identitate Social Media (Facebook, Instagram, TikTok).",
      },
      en: {
        name: "Social Media Identity",
        kicker: "Digital identity",
        subtitle: "Facebook · Instagram · TikTok",
        tagline: "A coherent social presence, built from scratch.",
        metaTitle: "Social Media Identity — Facebook, Instagram, TikTok | Avyron",
        metaDescription:
          "We build your social media identity from scratch: business accounts, optimized bios, a coherent visual grid, 6–9 starter posts and a 30-day editorial calendar. From €250.",
        heroTitle: "Social Media Identity",
        heroLead:
          "Professional Facebook, Instagram and TikTok accounts, united by one visual identity and ready to turn followers into clients.",
        intro: [
          "Most small businesses lose clients not because they're missing from social media, but because their presence looks improvised: incomplete bios, inconsistent images, no contact buttons, posts without direction. The first contact with your brand often happens in a feed — it deserves to look good.",
          "We build the full identity: properly configured business accounts, bios optimized with the words people actually search, a coherent visual grid, order and contact buttons, plus a starter pack of posts that sets the tone.",
          "Everything connects to your website and tracking pixels, so you know exactly where clients come from and what works.",
        ],
        highlights: [
          { icon: "check", title: "Configured business accounts", desc: "Facebook Page, Instagram Business and TikTok Business created and verified properly, with safety and recovery settings." },
          { icon: "palette", title: "Unified visual identity", desc: "Profile picture, cover and post templates using the same palette and typography as your website." },
          { icon: "search", title: "Optimized bios", desc: "Descriptions written with local keywords so your profile appears in in-app and Google searches." },
          { icon: "zap", title: "Starter content pack", desc: "6–9 initial posts designed as an aesthetic grid, plus an editorial calendar for the first 30 days." },
          { icon: "share", title: "Action buttons", desc: "WhatsApp, Message, Call, Book and a unified link-in-bio that sends visitors straight to your product or service." },
          { icon: "chart", title: "Tracking connected", desc: "Meta and TikTok pixels linked to your site so you can measure which content drives traffic and conversions." },
        ],
        deliverables: [
          "Facebook, Instagram and TikTok Business account setup",
          "Professional keyword-optimized bios",
          "Profile picture, cover and brand visual templates",
          "Starter pack of 6–9 posts (aesthetic grid)",
          "30-day editorial calendar",
          "Order and contact buttons configured",
          "Sync with your website and tracking pixels",
          "Unified link-in-bio with product redirects",
          "TikTok content recommendations for your niche",
          "Safety and account recovery settings",
        ],
        process: [
          { title: "Brand brief", desc: "We define the tone, audience and key messages of your business." },
          { title: "Visual identity", desc: "We prepare the palette, templates and graphics for every platform." },
          { title: "Account setup", desc: "We create and secure the business accounts with all required settings and integrations." },
          { title: "Initial content", desc: "We publish the starter pack and build the 30-day calendar." },
          { title: "Handover", desc: "You receive the credentials, a posting guide and recommendations for the months ahead." },
        ],
        faq: [
          { q: "Do you keep posting after delivery?", a: "The package covers setup and the first posts. Ongoing management (regular posts, replies, campaigns) is part of the Pro and Pro Active care plans." },
          { q: "I already have accounts. Can you improve them?", a: "Yes. We audit the existing accounts, fix the settings, rewrite the bios and bring the visual identity to the same standard, without losing your current followers." },
          { q: "What if I have no photos?", a: "We can create graphics, edit the photos you already have or use licensed images. We discuss the options during the brief." },
          { q: "Does it connect to my website?", a: "Yes. We link the accounts to your site, install the Meta and TikTok pixels and configure link-in-bio so social traffic lands on pages that convert." },
          { q: "What should a business Instagram bio say?", a: "Name the product, its audience and one next step. A pottery studio might write: ‘Handmade mugs for coffee lovers. Shop the seasonal collection ↓’. Link straight to that collection so the next step matches the promise." },
          { q: "What should a business profile tell a first-time visitor?", a: "Check the cropped avatar on a phone, then read the first line and follow the link. A furniture maker could use “Made-to-measure tables. Send your dimensions for a quote” and link directly to the enquiry form." },
        ],
        ctaTitle: "Ready to launch your social identity?",
        ctaDesc: "We'll tell you for free what's missing from your online presence and what would bring results fastest.",
        ctaButton: "I want the Social Identity pack",
        whatsapp: "Hi! I'm interested in the Social Media Identity pack.",
      },
    },
  },
  {
    key: "online-store",
    category: "commerce",
    icon: "store",
    path: SERVICE_ROUTES.onlineStore,
    priceRon: 5250,
    priceEur: 1000,
    from: true,
    duration: { ro: "7–21 zile", en: "7–21 days" },
    accent: {
      from: "from-emerald-500",
      to: "to-teal-600",
      border: "border-emerald-300/25",
      text: "text-emerald-300",
      glow: "bg-emerald-400/15",
      chipBg: "bg-emerald-300/10 border-emerald-300/30",
      chipText: "text-emerald-700 dark:text-emerald-200",
    },
    copy: {
      ro: {
        name: "Magazin Online",
        kicker: "eCommerce / Shopify",
        subtitle: "eCommerce · Shopify · WooCommerce · Custom",
        tagline: "Vinzi online, fără bătăi de cap tehnice.",
        metaTitle: "Creare magazin online Shopify, WooCommerce sau custom | AVYRON",
        metaDescription:
          "Vinde online cu un catalog de produse, plăți cu cardul și integrări pentru curieri, facturare sau marketplace. Compară Shopify, WooCommerce și dezvoltarea custom.",
        heroTitle: "Magazin Online",
        heroLead:
          "Magazin complet, optimizat pentru vânzări reale — catalog, coș, checkout securizat, plăți online, curieri și facturare, toate într-un singur panou.",
        intro: [
          "Un magazin online nu se termină la pagina de produs. Comanda trebuie să ajungă la curier, factura la client, stocul să se scadă automat, iar clientul care a abandonat coșul să primească un email. Construim tot lanțul, nu doar vitrina.",
          "Alegem platforma în funcție de scara ta: Shopify pentru lansare rapidă și operare simplă, WooCommerce pentru control asupra costurilor, sau un stack custom când ai nevoie de logică specifică (abonamente, configuratoare, B2B, prețuri pe client).",
          "Pregătim pentru paginile de produs titluri, descrieri și date structurate aliniate cu prețul și stocul afișat. Dacă ai nevoie de Google Shopping, stabilim separat configurarea feedului și verificarea datelor în Merchant Center.",
        ],
        highlights: [
          { icon: "store", title: "Catalog fără limite", desc: "Produse cu variante, stocuri, categorii, filtre și căutare rapidă, ușor de administrat de oricine din echipă." },
          { icon: "shield", title: "Checkout securizat", desc: "Plăți card, Apple Pay, Google Pay și ramburs, cu pagini de checkout optimizate pentru rata de finalizare." },
          { icon: "zap", title: "Curieri și AWB automat", desc: "Integrare FAN, Sameday, DPD și marketplace eMAG, cu generare automată de AWB și urmărire livrare." },
          { icon: "check", title: "Facturare conformă", desc: "Integrarea de facturare este aleasă și confirmată în proiect; facturile pot fi emise automat la comandă, cu respectarea cerințelor ANAF." },
          { icon: "search", title: "SEO pe fiecare produs", desc: "Date structurate Product/Offer, sitemap dinamic, URL-uri curate și pagini de categorie optimizate." },
          { icon: "chart", title: "Marketing automat", desc: "Emailuri de coș abandonat, coduri promo, bundle-uri, pixel Meta/TikTok și GA4 cu tracking complet de conversii." },
        ],
        deliverables: [
          "Catalog cu variante, stocuri și categorii nelimitate",
          "Coș și checkout securizat orientat spre conversie",
          "Plăți online (card, Apple Pay, Google Pay) + ramburs",
          "Integrare curieri (FAN, Sameday, DPD) cu AWB automat",
          "Integrare marketplace eMAG și livrare regională",
          "Facturare automată prin integrarea agreată",
          "Coduri promo, reduceri, bundle-uri, campanii",
          "Pixel Meta / TikTok, GA4 și conversion tracking",
          "Multilingv, multi-monedă și SEO tehnic per produs",
          "Emailuri automate: comandă, expediere, coș abandonat",
          "GDPR, termeni & condiții, politici, backup zilnic",
        ],
        process: [
          { title: "Analiza catalogului", desc: "Vedem câte produse ai, ce variante, ce stocuri și cum arată fluxul actual de comenzi." },
          { title: "Alegerea platformei", desc: "Recomandăm Shopify, WooCommerce sau custom, cu costurile lunare reale puse pe masă." },
          { title: "Construcție și import", desc: "Implementăm designul, importăm produsele și configurăm categoriile, filtrele și prețurile." },
          { title: "Integrări", desc: "Conectăm plățile, curierii, facturarea, emailurile automate și tracking-ul." },
          { title: "Test și lansare", desc: "Rulăm comenzi de test end-to-end, apoi lansăm și monitorizăm primele zile de vânzări." },
        ],
        faq: [
          { q: "Shopify sau magazin custom?", a: "Shopify e ideal pentru lansare rapidă, operare simplă și scalare fără grijă tehnică, dar are abonament lunar și comisioane. Un magazin custom sau WooCommerce costă mai mult inițial, dar elimină abonamentul și permite logică de business specifică. Îți recomandăm varianta potrivită după ce vedem catalogul și volumul estimat." },
          { q: "Cât costă un magazin online?", a: "De la 1000€ pentru un magazin complet funcțional. Prețul crește cu numărul de integrări (eMAG, ERP, abonamente, B2B) și cu volumul de produse care trebuie importate și optimizate." },
          { q: "Se integrează cu eMAG?", a: "Da. Sincronizăm produsele, stocurile și comenzile cu marketplace-ul eMAG și configurăm livrarea prin Sameday în România, Ungaria și Bulgaria." },
          { q: "Pot administra singur produsele?", a: "Da. Primești un panou complet și instruire live: adaugi produse, modifici prețuri, gestionezi stocuri și vezi comenzile fără ajutor tehnic." },
          { q: "Facturile se emit automat?", a: "Da, dacă proiectul include o integrare de facturare activă și verificată. Fluxul exact și momentul emiterii se stabilesc înainte de lansare." },
          { q: "Cum aleg între Shopify, WooCommerce și un magazin la comandă?", a: "Testează aceeași comandă pe fiecare variantă. Alege o mărime, aplică reducerea și simulează un retur parțial. Compară costul extensiilor și al mentenanței cu adaptările necesare pentru stoc, curier și facturare. Arată-ne unde intervii manual astăzi." },
        ],
        ctaTitle: "Începem magazinul tău online?",
        ctaDesc: "Analizăm gratuit catalogul și fluxul tău de comenzi și îți spunem exact ce platformă îți convine și de ce.",
        ctaButton: "Vreau magazin online",
        whatsapp: "Bună! Sunt interesat de un Magazin Online (eCommerce / Shopify).",
      },
      en: {
        name: "Online Store",
        kicker: "eCommerce / Shopify",
        subtitle: "eCommerce · Shopify · WooCommerce · Custom",
        tagline: "Sell online without the technical headaches.",
        metaTitle: "Ecommerce development for Shopify and WooCommerce | AVYRON",
        metaDescription:
          "A complete online store: catalog, secure checkout, card payments, courier and marketplace integrations, automated invoicing and per-product SEO. Shopify or custom. From €1000.",
        heroTitle: "Online Store",
        heroLead:
          "A complete store optimized for real sales — catalog, cart, secure checkout, online payments, couriers and invoicing, all in one panel.",
        intro: [
          "An online store doesn't end at the product page. The order must reach the courier, the invoice the customer, stock must update automatically and the shopper who abandoned the cart should get an email. We build the whole chain, not just the storefront.",
          "We pick the platform based on your scale: Shopify for a fast launch and simple operations, WooCommerce for cost control, or a custom stack when you need specific logic (subscriptions, configurators, B2B, per-client pricing).",
          "Every product gets its own SEO — title, description, structured data with price and availability — so it can appear in Google Shopping and in organic results with price and ratings.",
        ],
        highlights: [
          { icon: "store", title: "Scalable catalog", desc: "Products with variants, stock, categories, filters and fast search, sized for the agreed platform capacity and easy for your team to manage." },
          { icon: "shield", title: "Secure checkout", desc: "Card, Apple Pay, Google Pay and cash on delivery, with checkout pages optimized for completion rate." },
          { icon: "zap", title: "Couriers and automatic AWB", desc: "FAN, Sameday, DPD and eMAG marketplace integration with automatic AWB generation and delivery tracking." },
          { icon: "check", title: "Compliant invoicing", desc: "The invoicing integration is selected and confirmed for the project; invoices can be issued automatically while meeting applicable tax requirements." },
          { icon: "search", title: "SEO on every product", desc: "Product/Offer structured data, dynamic sitemap, clean URLs and optimized category pages." },
          { icon: "chart", title: "Marketing automation", desc: "Abandoned cart emails, promo codes, bundles, Meta/TikTok pixels and GA4 with complete conversion tracking." },
        ],
        deliverables: [
          "Scalable catalog with variants, stock and categories",
          "Cart and conversion-focused secure checkout",
          "Online payments (card, Apple Pay, Google Pay) + COD",
          "Courier integrations (FAN, Sameday, DPD) with automatic AWB",
          "eMAG marketplace integration and regional delivery",
          "Automated invoicing through the agreed integration",
          "Promo codes, discounts, bundles, campaigns",
          "Meta / TikTok pixel, GA4 and conversion tracking",
          "Multilingual, multi-currency and per-product technical SEO",
          "Automated emails: order, shipping, abandoned cart",
          "GDPR, terms, policies, daily backups",
        ],
        process: [
          { title: "Catalog analysis", desc: "We review how many products you have, their variants, stock and your current order flow." },
          { title: "Platform choice", desc: "We recommend Shopify, WooCommerce or custom, with the real monthly costs on the table." },
          { title: "Build and import", desc: "We implement the design, import products and configure categories, filters and pricing." },
          { title: "Integrations", desc: "We connect payments, couriers, invoicing, automated emails and tracking." },
          { title: "Test and launch", desc: "We run end-to-end test orders, then launch and monitor the first days of sales." },
        ],
        faq: [
          { q: "Shopify or a custom store?", a: "Shopify is ideal for a fast launch, simple operations and worry-free scaling, but comes with a monthly fee and commissions. A custom store or WooCommerce costs more upfront but removes the subscription and allows specific business logic. We recommend the right option after reviewing your catalog and expected volume." },
          { q: "How much does an online store cost?", a: "From €1000 for a fully functional store. The price grows with the number of integrations (marketplaces, ERP, subscriptions, B2B) and the volume of products to import and optimize." },
          { q: "Does it integrate with marketplaces?", a: "Yes. We sync products, stock and orders with the eMAG marketplace and configure Sameday delivery across Romania, Hungary and Bulgaria." },
          { q: "Can I manage products myself?", a: "Yes. You get a full admin panel and live training: add products, change prices, manage stock and view orders without technical help." },
          { q: "Are invoices issued automatically?", a: "Yes, when the project includes an active, verified invoicing integration. The exact flow and issue timing are agreed before launch." },
          { q: "Should I use Shopify, WooCommerce or a custom store?", a: "Walk through a discounted order with two sizes and return just one. Check which system updates stock and issues the refund. Compare recurring fees, extensions and support against the cost of building any missing steps." },
        ],
        ctaTitle: "Ready to start your online store?",
        ctaDesc: "We'll analyse your catalog and order flow for free and tell you exactly which platform fits and why.",
        ctaButton: "I want an online store",
        whatsapp: "Hi! I'm interested in an Online Store (eCommerce / Shopify).",
      },
    },
  },
  {
    key: "apps",
    category: "software",
    icon: "smartphone",
    path: SERVICE_ROUTES.apps,
    priceRon: 7900,
    priceEur: 1500,
    from: true,
    duration: { ro: "7–30 zile", en: "7–30 days" },
    accent: {
      from: "from-indigo-500",
      to: "to-violet-600",
      border: "border-indigo-300/25",
      text: "text-indigo-300",
      glow: "bg-indigo-400/15",
      chipBg: "bg-indigo-300/10 border-indigo-300/30",
      chipText: "text-indigo-700 dark:text-indigo-200",
    },
    copy: {
      ro: {
        name: "Aplicații Web și Mobile",
        kicker: "Produs dedicat",
        subtitle: "iOS · Android · PWA · SaaS",
        tagline: "De la idee la aplicație publicată.",
        metaTitle: "Dezvoltare aplicații web, iOS și Android la comandă | AVYRON",
        metaDescription:
          "Construim aplicații pentru programări, echipe pe teren sau portaluri de clienți. Alegem între web, PWA și mobil după cum va fi folosit produsul.",
        heroTitle: "Aplicații Web și Mobile",
        heroLead:
          "Construim aplicații custom care rezolvă o problemă reală din afacerea ta — de la prototip și UX până la publicare în App Store, Google Play sau pe domeniul tău.",
        intro: [
          "O aplicație are sens când automatizează ceva ce faci manual: programări, comenzi recurente, evidența unei echipe pe teren, fidelizare, raportări. Pornim mereu de la fluxul real, nu de la o listă de funcționalități.",
          "Lucrăm cu tehnologii moderne — React, React Native, Node și baze de date gestionate — care îți dau viteză de dezvoltare, scalare reală și un cost de mentenanță previzibil. Nu te legăm de o platformă proprietară pe care nu o poți părăsi.",
          "Primești cod curat, documentat, cu mediu de test separat, versionare și un roadmap pe minimum 12 luni, ca să știi ce urmează și cât costă.",
        ],
        highlights: [
          { icon: "palette", title: "Prototip înainte de cod", desc: "Sesiune de discovery, wireframe-uri și prototip Figma pe care îl poți testa înainte să investim o zi de dezvoltare." },
          { icon: "smartphone", title: "iOS, Android și web", desc: "O singură bază de cod React Native sau o PWA rapidă, în funcție de public și de bugetul tău." },
          { icon: "cloud", title: "Backend securizat", desc: "Bază de date, autentificare, roluri de utilizator și API-uri protejate, cu backup automat și monitorizare." },
          { icon: "zap", title: "Notificări și onboarding", desc: "Push notifications, deep links și un flux de onboarding gândit ca utilizatorul să înțeleagă aplicația în primul minut." },
          { icon: "chart", title: "Analytics și crash reporting", desc: "Vezi ce ecrane sunt folosite, unde renunță utilizatorii și ce erori apar în producție, în timp real." },
          { icon: "shield", title: "Securitate și GDPR", desc: "Criptare, roluri, jurnalizare, audit de securitate și conformitate cu cerințele de protecție a datelor." },
        ],
        deliverables: [
          "Sesiune de discovery, wireframe-uri și prototip Figma",
          "Design UX/UI custom, sistem de componente și dark mode",
          "Cod React Native (mobil) sau Web App / PWA",
          "Publicare în App Store și Google Play",
          "Backend, bază de date, autentificare și API-uri securizate",
          "Notificări push, deep links și onboarding utilizator",
          "Analytics, crash reporting și A/B testing",
          "Integrări AI și API-uri externe (plăți, hărți, OCR, chat)",
          "GDPR, criptare, roluri și audit de securitate",
          "Update-uri OTA, versionare și roadmap 12+ luni",
        ],
        process: [
          { title: "Discovery", desc: "Definim problema, utilizatorii și fluxul principal. Stabilim ce intră în prima versiune și ce amânăm." },
          { title: "Prototip", desc: "Construim wireframe-uri și un prototip clicabil pe care îl testezi înainte de dezvoltare." },
          { title: "Dezvoltare pe sprinturi", desc: "Livrăm versiuni intermediare la 1–2 săptămâni, pe care le poți instala și încerca." },
          { title: "Testare și securitate", desc: "Testăm pe dispozitive reale, verificăm performanța, securitatea și conformitatea GDPR." },
          { title: "Publicare și evoluție", desc: "Ne ocupăm de conturile de developer, build-uri și review, apoi de update-uri și roadmap." },
        ],
        faq: [
          { q: "Cât costă o aplicație mobilă?", a: "De la 1500€ pentru o primă versiune funcțională cu un flux principal bine definit. Aplicațiile cu mai multe roluri, plăți, integrări externe sau backend complex se estimează individual, după sesiunea de discovery." },
          { q: "Aplicație nativă sau PWA?", a: "PWA e mai ieftină, se lansează instant și funcționează în browser. Aplicația nativă (React Native) e necesară când ai nevoie de notificări push fiabile, acces la hardware sau prezență în magazinele de aplicații. Recomandăm după ce înțelegem publicul tău." },
          { q: "Vă ocupați de publicarea în App Store și Google Play?", a: "Da. Configurăm conturile de developer, pregătim materialele de listare, generăm build-urile și gestionăm procesul de review până la aprobare." },
          { q: "Ce se întâmplă după lansare?", a: "Primești un roadmap pe minimum 12 luni, update-uri, monitorizare și suport. Poți alege un pachet de mentenanță sau plăti intervențiile punctual." },
          { q: "Codul îmi aparține?", a: "Da. Primești codul sursă complet și accesele la infrastructură. Nu lucrăm cu platforme închise din care nu poți pleca." },
          { q: "Când am nevoie de un CRM la comandă?", a: "Dacă două persoane răspund aceleiași cereri sau o ofertă rămâne fără responsabil, începe cu un flux simplu. Înregistrează firma, atribuie un coleg și stabilește următorul termen. Verifică mai întâi dacă poți configura acești pași în aplicația folosită deja." },
        ],
        ctaTitle: "Ai o idee de aplicație?",
        ctaDesc: "Îți facem gratuit o estimare de buget și un plan de primă versiune, după o discuție de 30 de minute.",
        ctaButton: "Vreau aplicație Mobile / Web",
        whatsapp: "Bună! Sunt interesat de o aplicație mobilă sau web (iOS / Android / PWA).",
      },
      en: {
        name: "Web and Mobile Apps",
        kicker: "Dedicated product",
        subtitle: "iOS · Android · PWA · SaaS",
        tagline: "From idea to published app.",
        metaTitle: "Web and Mobile Apps — iOS, Android and PWA development | Avyron",
        metaDescription:
          "Custom mobile and web app development: prototype, UX/UI design, secure backend, App Store and Google Play publishing, push notifications and maintenance. From €1500.",
        heroTitle: "Web and Mobile Apps",
        heroLead:
          "We build custom apps that solve a real problem in your business — from prototype and UX to publishing on the App Store, Google Play or your own domain.",
        intro: [
          "An app makes sense when it automates something you do manually: bookings, recurring orders, field team tracking, loyalty, reporting. We always start from the real workflow, not from a feature list.",
          "We work with modern technologies — React, React Native, Node and managed databases — that deliver development speed, real scalability and predictable maintenance costs. We never lock you into a proprietary platform.",
          "You get clean, documented code with a separate staging environment, versioning and a roadmap covering at least 12 months, so you know what's next and what it costs.",
        ],
        highlights: [
          { icon: "palette", title: "Prototype before code", desc: "A discovery session, wireframes and a Figma prototype you can test before we invest a day of development." },
          { icon: "smartphone", title: "iOS, Android and web", desc: "A single React Native codebase or a fast PWA, depending on your audience and budget." },
          { icon: "cloud", title: "Secure backend", desc: "Database, authentication, user roles and protected APIs, with automated backups and monitoring." },
          { icon: "zap", title: "Notifications and onboarding", desc: "Push notifications, deep links and an onboarding flow designed so users understand the app in the first minute." },
          { icon: "chart", title: "Analytics and crash reporting", desc: "See which screens are used, where users drop off and what errors occur in production, in real time." },
          { icon: "shield", title: "Security and GDPR", desc: "Encryption, roles, logging, security audit and compliance with data protection requirements." },
        ],
        deliverables: [
          "Discovery session, wireframes and Figma prototype",
          "Custom UX/UI design, component system and dark mode",
          "React Native code (mobile) or Web App / PWA",
          "App Store and Google Play publishing",
          "Backend, database, authentication and secure APIs",
          "Push notifications, deep links and user onboarding",
          "Analytics, crash reporting and A/B testing",
          "AI integrations and external APIs (payments, maps, OCR, chat)",
          "GDPR, encryption, roles and security audit",
          "OTA updates, versioning and a 12+ month roadmap",
        ],
        process: [
          { title: "Discovery", desc: "We define the problem, the users and the core flow. We decide what ships in v1 and what waits." },
          { title: "Prototype", desc: "We build wireframes and a clickable prototype you test before development starts." },
          { title: "Sprint development", desc: "We ship intermediate builds every 1–2 weeks that you can install and try." },
          { title: "Testing and security", desc: "We test on real devices and verify performance, security and GDPR compliance." },
          { title: "Publishing and growth", desc: "We handle developer accounts, builds and review, then updates and the roadmap." },
        ],
        faq: [
          { q: "How much does a mobile app cost?", a: "From €1500 for a functional first version with one well-defined core flow. Apps with multiple roles, payments, external integrations or a complex backend are estimated individually after the discovery session." },
          { q: "Native app or PWA?", a: "A PWA is cheaper, launches instantly and runs in the browser. A native app (React Native) is needed for reliable push notifications, hardware access or presence in the app stores. We recommend once we understand your audience." },
          { q: "Do you handle App Store and Google Play publishing?", a: "Yes. We set up developer accounts, prepare the store listing assets, generate builds and manage the review process through to approval." },
          { q: "What happens after launch?", a: "You get a 12+ month roadmap, updates, monitoring and support. You can pick a care plan or pay per intervention." },
          { q: "Do I own the code?", a: "Yes. You receive the full source code and infrastructure access. We don't work with closed platforms you can't leave." },
          { q: "When does a custom CRM make sense?", a: "Start with a missed follow-up. Can your current system match the incoming email to an open deal, assign an owner and set a due date? A custom workflow is worth exploring when your team still has to reconcile several systems by hand." },
        ],
        ctaTitle: "Have an app idea?",
        ctaDesc: "We'll prepare a free budget estimate and a v1 plan after a 30-minute conversation.",
        ctaButton: "I want a Mobile / Web app",
        whatsapp: "Hi! I'm interested in a mobile or web app (iOS / Android / PWA).",
      },
    },
  },
  {
    key: "ai-agent",
    category: "software",
    icon: "cpu",
    path: SERVICE_ROUTES.automationAi,
    priceRon: 2650,
    priceEur: 500,
    from: true,
    duration: { ro: "5–14 zile", en: "5–14 days" },
    accent: {
      from: "from-fuchsia-500",
      to: "to-purple-600",
      border: "border-fuchsia-300/25",
      text: "text-fuchsia-300",
      glow: "bg-fuchsia-400/15",
      chipBg: "bg-fuchsia-300/10 border-fuchsia-300/30",
      chipText: "text-fuchsia-700 dark:text-fuchsia-200",
    },
    copy: {
      ro: {
        name: "Agenți AI personalizați",
        kicker: "Automatizare controlată",
        subtitle: "Conversații · Email · Social media · Leaduri · Operațiuni",
        tagline: "Procese repetitive transformate în fluxuri clare și verificabile.",
        metaTitle: "Agenți AI pentru firme și automatizări CRM | AVYRON",
        metaDescription:
          "Automatizează răspunsurile, calificarea solicitărilor și actualizările CRM. Alegem integrările, sursele aprobate și pașii pe care îi confirmă echipa.",
        heroTitle: "Agenți AI construiți pentru procesele afacerii tale",
        heroLead:
          "Configurăm o echipă de agenți specializați care poate gestiona conversații, emailuri, activități social media, leaduri și operațiuni repetitive, folosind informațiile și regulile aprobate de tine.",
        intro: [
          "Nu orice problemă are nevoie de același agent. Un agent conversațional poate răspunde clienților și prelua solicitări, în timp ce un agent operațional pregătește emailuri, actualizează CRM-ul, urmărește programări sau generează rapoarte.",
          "Pentru marketing putem configura un agent social media care cercetează subiecte, pregătește calendarul, redactează postări, le programează după aprobare și urmărește rezultatele. Pentru vânzări, un agent poate identifica și califica leaduri din surse publice și permise, fără contactare necontrolată.",
          "Fiecare flux are surse aprobate, permisiuni limitate, pași de validare și jurnal de activitate. Acțiunile sensibile — trimiterea unui mesaj, publicarea sau modificarea datelor importante — pot necesita aprobarea echipei înainte de execuție.",
        ],
        highlights: [
          { icon: "cpu", title: "Agenți pe roluri clare", desc: "Conversații, email, social media, leaduri sau operațiuni — fiecare agent primește doar instrumentele necesare rolului său." },
          { icon: "share", title: "Canale conectate", desc: "Website, WhatsApp, email, platforme sociale și CRM conectate într-un flux coerent, în funcție de integrările disponibile." },
          { icon: "zap", title: "Acțiuni utile", desc: "Pregătește sau execută emailuri, programări, actualizări, publicări aprobate și follow-up-uri pe baza regulilor stabilite." },
          { icon: "users", title: "Aprobare și predare către om", desc: "Cazurile sensibile așteaptă aprobarea, iar excepțiile ajung la persoana potrivită cu tot contextul rezumat." },
          { icon: "chart", title: "Activitate măsurabilă", desc: "Urmărești ce a făcut fiecare agent, ce rezultat a produs, ce cost a avut și unde a intervenit echipa." },
          { icon: "shield", title: "Date și acces controlate", desc: "Surse aprobate, permisiuni limitate, păstrarea datelor configurabilă și posibilitatea de a opri imediat orice automatizare." },
        ],
        deliverables: [
          "Agent conversațional pentru website și canalele compatibile",
          "Agent pentru emailuri, răspunsuri, follow-up și notificări",
          "Agent social media pentru cercetare, calendar, conținut, programare și raportare",
          "Agent pentru identificarea și calificarea leadurilor din surse permise",
          "Automatizări pentru comenzi, programări, documente și actualizarea CRM-ului",
          "Bază de cunoștințe privată cu informațiile și regulile afacerii",
          "Fluxuri de aprobare pentru mesaje, publicări și acțiuni sensibile",
          "Predare către echipă cu rezumatul contextului și următorii pași",
          "Panou cu activitate, rezultate, erori și consum",
          "Documentație, instruire și procedură de oprire sau modificare a agenților",
        ],
        process: [
          { title: "Cartografierea proceselor", desc: "Alegem activitățile repetitive cu impact real și stabilim ce rămâne obligatoriu la om." },
          { title: "Cunoștințe și reguli", desc: "Pregătim sursele aprobate, tonul, limitele, criteriile de escaladare și politica de păstrare a datelor." },
          { title: "Conectarea canalelor", desc: "Integrăm numai conturile și sistemele necesare: website, email, CRM, WhatsApp, social media sau instrumente interne." },
          { title: "Testare și aprobări", desc: "Rulăm scenarii normale, excepții și tentative de abatere, apoi configurăm aprobările înaintea acțiunilor sensibile." },
          { title: "Lansare controlată", desc: "Pornim gradual, monitorizăm rezultatele și ajustăm regulile pe baza activității verificate." },
        ],
        faq: [
          { q: "Ce procese pot automatiza agenții AI?", a: "Conversații cu clienții, emailuri și follow-up, pregătirea conținutului social, programarea postărilor aprobate, identificarea și calificarea leadurilor, programări, comenzi, actualizări CRM, documente și rapoarte. Alegem doar procesele care pot fi controlate și verificate." },
          { q: "Pot trimite emailuri sau publica automat?", a: "Da, dacă integrările permit și dacă aceasta este regula agreată. Pentru acțiunile sensibile recomandăm aprobarea umană înainte de trimitere sau publicare, iar toate acțiunile rămân înregistrate." },
          { q: "Cum caută leaduri?", a: "Folosește criteriile agreate și sursele publice sau autorizate pentru a identifica și structura oportunități. Nu contactăm automat persoane și nu folosim date private fără bază legală și aprobare." },
          { q: "Poate inventa informații?", a: "Îl limităm la sursele aprobate și îl instruim să ceară clarificări sau să transfere cazul unui om când nu are suficiente date. Testăm explicit răspunsurile incerte înainte de lansare." },
          { q: "Ce costuri lunare are?", a: "Implementarea pornește de la 500€. Costul lunar depinde de volumul de conversații și de modelul folosit; îți prezentăm o estimare clară înainte de start, iar tu poți seta un plafon." },
          { q: "Se poate integra cu sistemele mele actuale?", a: "Da. Îl putem conecta la magazinul online, la sistemul de programări, la CRM sau la orice serviciu care expune un API." },
          { q: "Cum calific automat cererile primite prin e-mail?", a: "Exemplu fictiv. Un mesaj cere o ofertă pentru două magazine. Agentul identifică serviciul, verifică dacă solicitarea există deja în CRM și propune un responsabil. Dacă lipsesc date sau cererea e ambiguă, un coleg decide ce întrebare să trimită. Testăm pe exemple anonimizate." },
        ],
        ctaTitle: "Ce procese ai vrea să preia agenții AI?",
        ctaDesc: "Pornim de la activitățile repetitive din echipa ta și îți propunem o demonstrație controlată, cu reguli și rezultate verificabile.",
        ctaButton: "Vreau agenți AI personalizați",
        whatsapp: "Bună! Sunt interesat de agenți AI personalizați și automatizări pentru afacerea mea.",
      },
      en: {
        name: "Custom AI agents",
        kicker: "Controlled automation",
        subtitle: "Conversations · Email · Social media · Leads · Operations",
        tagline: "Repetitive processes turned into clear, verifiable workflows.",
        metaTitle: "Custom AI agents and business automation | Avyron",
        metaDescription:
          "AI agents for conversations, email, social media, lead qualification, bookings and operations, with approvals and human control. From €500.",
        heroTitle: "AI agents built around your business processes",
        heroLead:
          "We configure a team of specialized agents that can handle conversations, email, social media activity, leads and repetitive operations using information and rules you approve.",
        intro: [
          "Not every problem needs the same agent. A conversation agent can answer customers and capture requests, while an operations agent prepares email, updates your CRM, tracks bookings or generates reports.",
          "For marketing, we can configure a social media agent that researches topics, prepares the calendar, drafts posts, schedules approved content and tracks results. For sales, an agent can discover and qualify leads from public and permitted sources, without uncontrolled outreach.",
          "Every workflow has approved sources, limited permissions, validation steps and an activity log. Sensitive actions — sending a message, publishing content or changing important data — can require team approval before execution.",
        ],
        highlights: [
          { icon: "cpu", title: "Agents with clear roles", desc: "Conversations, email, social media, leads or operations — each agent receives only the tools required for its role." },
          { icon: "share", title: "Connected channels", desc: "Website, WhatsApp, email, social platforms and CRM connected into one coherent workflow, subject to available integrations." },
          { icon: "zap", title: "Useful actions", desc: "Prepare or execute email, bookings, updates, approved publishing and follow-ups according to defined rules." },
          { icon: "users", title: "Approval and human handoff", desc: "Sensitive cases wait for approval, while exceptions reach the right person with the context summarized." },
          { icon: "chart", title: "Measurable activity", desc: "Track what each agent did, the result it produced, its cost and where your team intervened." },
          { icon: "shield", title: "Controlled data and access", desc: "Approved sources, limited permissions, configurable retention and the ability to stop any automation immediately." },
        ],
        deliverables: [
          "Conversation agent for your website and compatible channels",
          "Agent for email, replies, follow-ups and notifications",
          "Social media agent for research, calendars, content, scheduling and reporting",
          "Agent for lead discovery and qualification from permitted sources",
          "Automation for orders, bookings, documents and CRM updates",
          "Private knowledge base with business information and rules",
          "Approval workflows for messages, publishing and sensitive actions",
          "Human handoff with context summary and recommended next steps",
          "Dashboard for activity, outcomes, errors and usage",
          "Documentation, training and a procedure to stop or change agents",
        ],
        process: [
          { title: "Process mapping", desc: "We select repetitive activities with real impact and define what must remain with a human." },
          { title: "Knowledge and rules", desc: "We prepare approved sources, tone, boundaries, escalation criteria and data-retention policy." },
          { title: "Channel connections", desc: "We integrate only the systems required: website, email, CRM, WhatsApp, social media or internal tools." },
          { title: "Testing and approvals", desc: "We run normal, exceptional and adversarial scenarios, then configure approvals before sensitive actions." },
          { title: "Controlled launch", desc: "We start gradually, monitor outcomes and adjust the rules using verified activity." },
        ],
        faq: [
          { q: "Which processes can AI agents automate?", a: "Customer conversations, email and follow-up, social content preparation, scheduling approved posts, lead discovery and qualification, bookings, orders, CRM updates, documents and reports. We select only processes that can be controlled and verified." },
          { q: "Can they send email or publish automatically?", a: "Yes, when integrations support it and this is the agreed rule. For sensitive actions, we recommend human approval before sending or publishing, and every action remains logged." },
          { q: "How do they find leads?", a: "They use agreed criteria and public or authorized sources to identify and structure opportunities. We do not automatically contact people or use private data without a legal basis and approval." },
          { q: "Can they invent information?", a: "We limit agents to approved sources and instruct them to ask for clarification or hand the case to a person when data is insufficient. Uncertain answers are explicitly tested before launch." },
          { q: "What are the monthly costs?", a: "Implementation starts at €500. The monthly cost depends on conversation volume and the model used; we present a clear estimate before starting and you can set a cap." },
          { q: "Can it integrate with my current systems?", a: "Yes. We can connect it to your online store, booking system, CRM or any service that exposes an API." },
          { q: "Can AI qualify sales leads from my inbox?", a: "Consider a sample request for two online stores. The workflow extracts the service, checks for an open deal and suggests an owner. An unclear request goes to a person for review before any reply. Use anonymised examples to test duplicates and exceptions." },
        ],
        ctaTitle: "Which processes would you like AI agents to handle?",
        ctaDesc: "We start with repetitive work in your team and propose a controlled demo with clear rules and verifiable outcomes.",
        ctaButton: "I want custom AI agents",
        whatsapp: "Hi! I'm interested in custom AI agents and automation for my business.",
      },
    },
  },
  {
    key: "audit",
    category: "quality",
    icon: "scan",
    path: SERVICE_ROUTES.audit,
    priceRon: 0,
    priceEur: 0,
    from: false,
    duration: { ro: "2–4 zile", en: "2–4 days" },
    accent: {
      from: "from-amber-400",
      to: "to-orange-600",
      border: "border-amber-300/25",
      text: "text-amber-300",
      glow: "bg-amber-400/15",
      chipBg: "bg-amber-300/10 border-amber-300/30",
      chipText: "text-amber-700 dark:text-amber-200",
    },
    copy: {
      ro: {
        name: "Audit Website / Soft Actual",
        kicker: "Raport complet",
        subtitle: "Securitate · Performanță · SEO · Accesibilitate · UI/UX",
        tagline: "Aflăm exact ce te costă site-ul actual.",
        metaTitle: "Audit Website și Software — raport complet SEO, securitate, UX | Avyron",
        metaDescription:
          "Audit complet al website-ului sau aplicației tale: securitate, performanță, SEO tehnic, accesibilitate WCAG, UI/UX și testare în condiții reale. Raport cu priorități și recomandări.",
        heroTitle: "Audit Website / Soft Actual",
        heroLead:
          "Un raport complet și onest despre produsul digital pe care îl ai deja: ce funcționează, ce te costă clienți și ce trebuie reparat, în ordinea impactului.",
        intro: [
          "Multe afaceri plătesc lunar pentru un site care nu aduce nimic — nu pentru că e „urât”, ci pentru că se încarcă în 6 secunde pe mobil, nu e indexat corect, are formulare care nu ajung nicăieri sau vulnerabilități pe care nu le vede nimeni până când e prea târziu.",
          "Auditul Avyron trece produsul tău prin cinci filtre: securitate, performanță, SEO tehnic, accesibilitate și UI/UX, plus o testare în condiții reale (mobil pe rețea slabă, browsere diferite, ecrane mari și mici). Adăugăm o analiză scurtă a pieței și a concurenților direcți din nișa ta.",
          "Rezultatul nu e o listă de erori tehnice pe care nu o înțelege nimeni. Este un raport structurat pe priorități, cu impact estimat, efort estimat și recomandări concrete — pe care le poți implementa singur, cu dezvoltatorul tău actual sau cu noi.",
        ],
        highlights: [
          { icon: "shield", title: "Securitate", desc: "Verificăm HTTPS și certificatul, headerele de securitate, expunerea datelor, protecția formularelor, versiunile de dependențe cu vulnerabilități cunoscute și configurările de acces." },
          { icon: "gauge", title: "Performanță", desc: "Core Web Vitals (LCP, INP, CLS), greutatea paginilor, imaginile neoptimizate, scripturile care blochează randarea și comportamentul pe conexiuni lente." },
          { icon: "search", title: "SEO tehnic", desc: "Indexare, robots.txt, sitemap, canonical, hreflang, titluri și meta descrieri duplicate, date structurate, structura de headinguri și linkurile interne rupte." },
          { icon: "accessibility", title: "Accesibilitate", desc: "Contrast, navigare din tastatură, etichete pentru cititoare de ecran, focus vizibil, texte alternative la imagini și conformitate cu criteriile WCAG." },
          { icon: "palette", title: "UI/UX", desc: "Claritatea mesajului, ierarhia vizuală, traseul până la conversie, formulare, comportamentul pe mobil și punctele unde vizitatorul ezită sau abandonează." },
          { icon: "chart", title: "Analiză de piață", desc: "Comparație cu 2–3 concurenți din nișa ta: ce cuvinte cheie acoperă, cum arată prezența lor și unde ai un avantaj de exploatat." },
        ],
        deliverables: [
          "Raport PDF structurat pe priorități (critic / important / recomandat)",
          "Scoruri măsurate pentru performanță, SEO, accesibilitate și best practices",
          "Listă de vulnerabilități de securitate cu nivel de risc",
          "Testare pe dispozitive și browsere reale, cu capturi de ecran",
          "Verificarea formularelor, a emailurilor și a fluxului de conversie",
          "Audit de indexare în Google și cauzele paginilor neindexate",
          "Analiza a 2–3 concurenți direcți din nișa ta",
          "Recomandări concrete cu impact și efort estimat",
          "Plan de acțiune pe 30 / 90 de zile",
          "Ședință de prezentare a raportului (30 de minute)",
        ],
        process: [
          { title: "Acces și context", desc: "Ne spui ce produs auditam, ce obiective ai și ce te nemulțumește. Nu avem nevoie de parole pentru partea publică." },
          { title: "Scanare tehnică", desc: "Rulăm testele automate de performanță, securitate, accesibilitate și SEO pe paginile principale." },
          { title: "Testare manuală", desc: "Parcurgem fluxurile reale pe telefon, tabletă și desktop: căutare, formulare, comandă, contact." },
          { title: "Analiză de piață", desc: "Comparăm rezultatele cu concurenții direcți și identificăm oportunitățile din nișă." },
          { title: "Raport și prezentare", desc: "Primești raportul structurat pe priorități și îl parcurgem împreună într-o ședință de 30 de minute." },
        ],
        faq: [
          { q: "Auditul este cu adevărat gratuit?", a: "Da, auditul de bază este gratuit pentru orice site sau aplicație și include verificările esențiale de performanță, SEO, securitate și UX, plus recomandările prioritare. Pentru platforme complexe (magazine mari, aplicații cu backend, sisteme B2B) putem propune un audit extins, contra cost, pe care ți-l cotăm transparent înainte." },
          { q: "Trebuie să lucrez cu voi după audit?", a: "Nu. Raportul este al tău și îl poți implementa singur sau cu echipa ta actuală. Multe recomandări pot fi aplicate fără ajutorul nostru." },
          { q: "Ce înseamnă testare în condiții reale?", a: "Testăm pe dispozitive fizice și pe conexiuni simulate lente (3G/4G), în browsere diferite, cu și fără cache, inclusiv scenarii de eroare: link rupt, formular trimis greșit, produs indisponibil." },
          { q: "De ce contează accesibilitatea?", a: "Pentru că un site inaccesibil pierde clienți reali (persoane cu deficiențe de vedere, utilizatori pe tastatură, vârstnici) și, în plus, criteriile de accesibilitate se suprapun în mare parte cu semnalele de calitate folosite de Google." },
          { q: "Cât durează?", a: "În general 2–4 zile lucrătoare de la momentul în care primim accesul și contextul necesar." },
        ],
        ctaTitle: "Vrei să știi exact unde stai?",
        ctaDesc: "Trimite-ne adresa site-ului sau a aplicației și primești raportul complet, fără obligații.",
        ctaButton: "Vreau auditul gratuit",
        whatsapp: "Bună! Aș dori un audit complet pentru website-ul / aplicația mea.",
      },
      en: {
        name: "Website / Software Audit",
        kicker: "Complete report",
        subtitle: "Security · Performance · SEO · Accessibility · UI/UX",
        tagline: "Find out exactly what your current site is costing you.",
        metaTitle: "Website & Software Audit — full SEO, security and UX report | Avyron",
        metaDescription:
          "A complete audit of your website or app: security, performance, technical SEO, WCAG accessibility, UI/UX and real-world testing. A prioritized report with concrete recommendations.",
        heroTitle: "Website / Software Audit",
        heroLead:
          "A complete, honest report on the digital product you already have: what works, what costs you clients and what must be fixed, ordered by impact.",
        intro: [
          "Many businesses pay monthly for a site that brings nothing — not because it's \"ugly\", but because it loads in 6 seconds on mobile, isn't indexed properly, has forms that go nowhere or vulnerabilities nobody notices until it's too late.",
          "The Avyron audit puts your product through five filters: security, performance, technical SEO, accessibility and UI/UX, plus real-world testing (mobile on a weak network, different browsers, large and small screens). We add a short market and competitor analysis for your niche.",
          "The result isn't a list of technical errors nobody understands. It's a prioritized report with estimated impact, estimated effort and concrete recommendations — which you can implement yourself, with your current developer or with us.",
        ],
        highlights: [
          { icon: "shield", title: "Security", desc: "We check HTTPS and certificates, security headers, data exposure, form protection, dependency versions with known vulnerabilities and access configuration." },
          { icon: "gauge", title: "Performance", desc: "Core Web Vitals (LCP, INP, CLS), page weight, unoptimized images, render-blocking scripts and behaviour on slow connections." },
          { icon: "search", title: "Technical SEO", desc: "Indexing, robots.txt, sitemap, canonicals, hreflang, duplicate titles and meta descriptions, structured data, heading structure and broken internal links." },
          { icon: "accessibility", title: "Accessibility", desc: "Contrast, keyboard navigation, screen reader labels, visible focus, image alt text and compliance with WCAG criteria." },
          { icon: "palette", title: "UI/UX", desc: "Message clarity, visual hierarchy, the path to conversion, forms, mobile behaviour and the points where visitors hesitate or drop off." },
          { icon: "chart", title: "Market analysis", desc: "A comparison with 2–3 competitors in your niche: which keywords they cover, how their presence looks and where you hold an advantage." },
        ],
        deliverables: [
          "Prioritized PDF report (critical / important / recommended)",
          "Measured scores for performance, SEO, accessibility and best practices",
          "Security vulnerability list with risk levels",
          "Testing on real devices and browsers, with screenshots",
          "Verification of forms, emails and the conversion flow",
          "Google indexing audit and causes of unindexed pages",
          "Analysis of 2–3 direct competitors in your niche",
          "Concrete recommendations with estimated impact and effort",
          "A 30 / 90-day action plan",
          "A 30-minute report walkthrough session",
        ],
        process: [
          { title: "Access and context", desc: "You tell us which product we audit, your goals and what bothers you. No passwords needed for the public side." },
          { title: "Technical scan", desc: "We run automated performance, security, accessibility and SEO tests on the main pages." },
          { title: "Manual testing", desc: "We walk the real flows on phone, tablet and desktop: search, forms, checkout, contact." },
          { title: "Market analysis", desc: "We compare the results with direct competitors and identify niche opportunities." },
          { title: "Report and walkthrough", desc: "You receive the prioritized report and we go through it together in a 30-minute session." },
        ],
        faq: [
          { q: "Is the audit really free?", a: "Yes, the base audit is free for any site or app and covers the essential performance, SEO, security and UX checks plus prioritized recommendations. For complex platforms (large stores, apps with a backend, B2B systems) we may propose an extended paid audit, quoted transparently upfront." },
          { q: "Do I have to work with you afterwards?", a: "No. The report is yours and you can implement it yourself or with your current team. Many recommendations can be applied without our help." },
          { q: "What is real-world testing?", a: "We test on physical devices and simulated slow connections (3G/4G), across browsers, with and without cache, including error scenarios: broken links, mis-submitted forms, out-of-stock products." },
          { q: "Why does accessibility matter?", a: "Because an inaccessible site loses real customers (people with visual impairments, keyboard users, older visitors) and accessibility criteria largely overlap with the quality signals Google uses." },
          { q: "How long does it take?", a: "Usually 2–4 working days from the moment we receive access and the necessary context." },
        ],
        ctaTitle: "Want to know exactly where you stand?",
        ctaDesc: "Send us your site or app address and receive the full report, with no obligations.",
        ctaButton: "I want the free audit",
        whatsapp: "Hi! I'd like a complete audit for my website / app.",
      },
    },
  },
  {
    key: "qa-testing",
    category: "quality",
    icon: "bug",
    path: SERVICE_ROUTES.qa,
    priceRon: 1600,
    priceEur: 300,
    from: true,
    duration: { ro: "3–10 zile", en: "3–10 days" },
    accent: {
      from: "from-lime-400",
      to: "to-emerald-600",
      border: "border-lime-300/25",
      text: "text-lime-400",
      glow: "bg-lime-400/15",
      chipBg: "bg-lime-300/10 border-lime-300/30",
      chipText: "text-lime-700 dark:text-lime-200",
    },
    copy: {
      ro: {
        name: "Testare QA Web & Mobile",
        kicker: "Calitate garantată",
        subtitle: "Funcțional · Regresie · Performanță · Securitate · Mobil",
        tagline: "Găsim bug-urile înaintea clienților tăi.",
        metaTitle: "Testare QA Web & Mobile — servicii de testare de la 1.600 lei | Avyron",
        metaDescription:
          "Servicii profesionale de testare QA pentru site-uri, magazine online și aplicații mobile: testare funcțională, regresie, performanță, securitate și compatibilitate. De la 1.600 lei.",
        heroTitle: "Testare QA Web & Mobile",
        heroLead:
          "Testăm site-ul, magazinul sau aplicația ta exact cum o face un client real — pe telefoane, tablete și desktop — și îți livrăm un raport clar cu fiecare defect, reprodus pas cu pas.",
        intro: [
          "Un bug găsit înainte de lansare costă de zece ori mai puțin decât unul descoperit de client. Testarea QA nu este un lux rezervat companiilor mari: este pasul care oprește comenzile pierdute, formularele care nu trimit nimic și ecranele care se rup pe un telefon vechi.",
          "Lucrăm pe scenarii reale construite din fluxurile tale de business: înregistrare, autentificare, căutare, adăugare în coș, plată, facturare, notificări, upload de fișiere. Fiecare scenariu este rulat manual pe dispozitive și browsere diferite și, unde are sens, automatizat pentru a putea fi repetat la fiecare actualizare.",
          "Primești un raport structurat pe severitate, cu pași de reproducere, capturi de ecran sau înregistrări video și recomandarea de remediere. Poți da raportul direct echipei tale de dezvoltare sau ne poți lăsa pe noi să reparăm defectele găsite.",
        ],
        highlights: [
          { icon: "check", title: "Testare funcțională", desc: "Verificăm fiecare flux critic: cont, căutare, coș, checkout, plată, formulare, emailuri și zona de administrare." },
          { icon: "smartphone", title: "Compatibilitate reală", desc: "Testăm pe telefoane Android și iOS, tablete și desktop, în Chrome, Safari, Firefox și Edge, la rezoluții diferite." },
          { icon: "flask", title: "Testare automată", desc: "Suite de teste end-to-end (Playwright) care rulează la fiecare actualizare și prind regresiile înainte să ajungă în producție." },
          { icon: "gauge", title: "Performanță și stres", desc: "Timpi de răspuns, Core Web Vitals, comportament pe internet lent și sub trafic simultan crescut." },
          { icon: "shield", title: "Securitate de bază", desc: "Validări de input, protecția formularelor, controlul accesului pe roluri, expunerea datelor și configurările de sesiune." },
          { icon: "accessibility", title: "Accesibilitate", desc: "Navigare din tastatură, contrast, etichete pentru cititoare de ecran și criteriile WCAG relevante pentru produsul tău." },
        ],
        deliverables: [
          "Plan de testare adaptat fluxurilor tale de business",
          "Scenarii de test documentate (test cases) pe care le păstrezi",
          "Testare manuală pe dispozitive și browsere reale",
          "Raport de defecte cu severitate, pași de reproducere și capturi",
          "Testare de regresie după fiecare rundă de remedieri",
          "Suită de teste automate end-to-end (opțional, la cerere)",
          "Verificare performanță, securitate de bază și accesibilitate",
          "Testare a fluxului de plată și a emailurilor tranzacționale",
          "Recomandări de prevenire pentru viitoarele lansări",
          "Ședință de prezentare a rezultatelor (30 de minute)",
        ],
        process: [
          { title: "Analiză și plan", desc: "Stabilim ce testăm, pe ce dispozitive și care sunt fluxurile critice pentru afacerea ta." },
          { title: "Scenarii de test", desc: "Scriem cazurile de test, inclusiv scenariile negative: date greșite, conexiune pierdută, stoc epuizat." },
          { title: "Execuție", desc: "Rulăm testele manual pe dispozitive reale și automatizat acolo unde repetabilitatea aduce valoare." },
          { title: "Raportare", desc: "Documentăm fiecare defect cu severitate, pași de reproducere, capturi și impactul asupra utilizatorului." },
          { title: "Retestare", desc: "După remedieri retestăm defectele și rulăm o rundă de regresie pentru zonele afectate." },
        ],
        faq: [
          { q: "Cu ce diferă de audit?", a: "Auditul este o evaluare generală, gratuită, a stării produsului. Testarea QA este un proces detaliat, pe scenarii, care caută defecte concrete în fluxurile tale și le documentează pentru remediere." },
          { q: "Testați și aplicații mobile native?", a: "Da. Testăm aplicații Android și iOS, native sau hibride, inclusiv build-uri de test din TestFlight sau Google Play Internal Testing." },
          { q: "Ce înseamnă testare automată?", a: "Scriem teste end-to-end care simulează un utilizator real și pot fi rulate oricând, automat, la fiecare modificare de cod — astfel prinzi regresiile imediat." },
          { q: "Reparați și defectele găsite?", a: "Putem. Remedierea se cotează separat, în funcție de complexitate, iar dacă lucrezi cu altă echipă raportul nostru este suficient de detaliat pentru ca ei să intervină direct." },
          { q: "Cât costă?", a: "De la 1.600 lei (300€ la afișarea în euro) pentru un site de prezentare. Pentru magazine online și aplicații complexe cotăm în funcție de numărul de fluxuri și de dispozitivele acoperite." },
        ],
        ctaTitle: "Lansezi în curând sau ai deja probleme raportate?",
        ctaDesc: "Spune-ne ce produs ai și primești un plan de testare și o cotație clară în 24 de ore.",
        ctaButton: "Vreau testare QA",
        whatsapp: "Bună! Aș dori o ofertă de testare QA pentru produsul meu web / mobil.",
      },
      en: {
        name: "QA Testing Web & Mobile",
        kicker: "Guaranteed quality",
        subtitle: "Functional · Regression · Performance · Security · Mobile",
        tagline: "We find the bugs before your customers do.",
        metaTitle: "QA Testing Web & Mobile — software testing from 1,600 RON | Avyron",
        metaDescription:
          "Professional QA testing for websites, online stores and mobile apps: functional testing, regression, performance, security and compatibility. From 1,600 RON.",
        heroTitle: "QA Testing Web & Mobile",
        heroLead:
          "We test your site, store or app exactly the way a real customer would — on phones, tablets and desktop — and deliver a clear report with every defect reproduced step by step.",
        intro: [
          "A bug found before launch costs ten times less than one discovered by a customer. QA testing isn't a luxury reserved for large companies: it's the step that stops lost orders, forms that send nothing and screens that break on an older phone.",
          "We work with real scenarios built from your business flows: sign-up, login, search, add to cart, checkout, invoicing, notifications, file uploads. Every scenario runs manually across devices and browsers and, where it makes sense, is automated so it can be repeated on every release.",
          "You receive a report structured by severity, with reproduction steps, screenshots or video recordings and a fix recommendation. Hand it to your development team, or let us fix the defects we found.",
        ],
        highlights: [
          { icon: "check", title: "Functional testing", desc: "We verify every critical flow: account, search, cart, checkout, payment, forms, emails and the admin area." },
          { icon: "smartphone", title: "Real compatibility", desc: "Testing on Android and iOS phones, tablets and desktop, across Chrome, Safari, Firefox and Edge at different resolutions." },
          { icon: "flask", title: "Automated testing", desc: "End-to-end suites (Playwright) that run on every release and catch regressions before they reach production." },
          { icon: "gauge", title: "Performance and stress", desc: "Response times, Core Web Vitals, behaviour on slow networks and under increased concurrent traffic." },
          { icon: "shield", title: "Baseline security", desc: "Input validation, form protection, role-based access control, data exposure and session configuration." },
          { icon: "accessibility", title: "Accessibility", desc: "Keyboard navigation, contrast, screen reader labels and the WCAG criteria relevant to your product." },
        ],
        deliverables: [
          "A test plan tailored to your business flows",
          "Documented test cases that stay with you",
          "Manual testing on real devices and browsers",
          "Defect report with severity, reproduction steps and screenshots",
          "Regression testing after each round of fixes",
          "End-to-end automated test suite (optional, on request)",
          "Performance, baseline security and accessibility checks",
          "Payment flow and transactional email verification",
          "Prevention recommendations for future releases",
          "A 30-minute results walkthrough session",
        ],
        process: [
          { title: "Analysis and plan", desc: "We agree what to test, on which devices and which flows are critical for your business." },
          { title: "Test scenarios", desc: "We write the test cases, including negative scenarios: wrong data, lost connection, out-of-stock products." },
          { title: "Execution", desc: "We run tests manually on real devices and automate wherever repeatability adds value." },
          { title: "Reporting", desc: "Every defect is documented with severity, reproduction steps, screenshots and user impact." },
          { title: "Retesting", desc: "After fixes we retest the defects and run a regression round across the affected areas." },
        ],
        faq: [
          { q: "How is this different from the audit?", a: "The audit is a general, free assessment of your product's state. QA testing is a detailed, scenario-driven process that hunts concrete defects in your flows and documents them for fixing." },
          { q: "Do you test native mobile apps?", a: "Yes. We test Android and iOS apps, native or hybrid, including test builds from TestFlight or Google Play Internal Testing." },
          { q: "What does automated testing mean?", a: "We write end-to-end tests that simulate a real user and can run automatically on every code change — so regressions surface immediately." },
          { q: "Do you also fix the defects?", a: "We can. Fixes are quoted separately based on complexity, and if you work with another team our report is detailed enough for them to act on directly." },
          { q: "How much does it cost?", a: "From 1,600 RON (a fixed €300 display price) for a presentation website. For online stores and complex apps we quote based on the number of flows and the devices covered." },
        ],
        ctaTitle: "Launching soon, or already getting bug reports?",
        ctaDesc: "Tell us what product you have and receive a test plan and a clear quote within 24 hours.",
        ctaButton: "I want QA testing",
        whatsapp: "Hi! I'd like a QA testing quote for my web / mobile product.",
      },
    },
  },
];

/** Services with dedicated landing pages, in display order. */
const ORDER: ServiceKey[] = [
  "premium-website",
  "logo-3d",
  "social-identity",
  "online-store",
  "apps",
  "ai-agent",
  "qa-testing",
];

export const SERVICES: Service[] = ORDER.map(
  (k) => CATALOG.find((service) => service.key === k)!,
);


export function getServiceByPath(pathname: string): Service | undefined {
  return SERVICES.find((service) => service.path.ro === pathname || service.path.en === pathname);
}

export function getService(key: ServiceKey): Service {
  return SERVICES.find((service) => service.key === key)!;
}
