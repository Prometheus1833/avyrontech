import { SERVICE_ROUTES, type ServiceRouteKey } from "./serviceRoutes.ts";
import { TOOL_BASE } from "../features/produse/data/routes.ts";
import type { ServiceEnquiryKey } from "../shared/serviceEnquiries.ts";

type GuideCopy = {
  title: string;
  steps: readonly (readonly [string, string])[];
  related: { label: string; path: string };
  project?: { label: string; path: string; hrefLang?: "ro" };
  resource?: { label: string; path: string };
};

type ServiceGuide = {
  route: ServiceRouteKey;
  updatedOn: string;
  ro: GuideCopy;
  en: GuideCopy;
};

export const SERVICE_DECISION_GUIDES: Record<ServiceEnquiryKey, ServiceGuide> = {
  "premium-website": {
    route: "website",
    updatedOn: "2026-12-27",
    ro: {
      title: "Ce pregătești înainte de crearea sau refacerea site-ului firmei?",
      steps: [
        ["Obiectivul", "Alege o acțiune principală pe care un vizitator trebuie să o poată face de pe telefon, cum ar fi o programare sau o cerere de ofertă. Pe fiecare pagină de serviciu, explică ce primește clientul și ce informații ne ajută să estimăm proiectul."],
        ["Migrarea", "Dacă ai deja un site, pornește de la paginile care aduc clicuri și de la adresele cu linkuri externe. Stabilește destinația pentru fiecare adresă mutată, apoi verifică redirecționările 301 și primirea solicitărilor înainte de lansare."],
      ],
      project: { label: "Studiu de caz Benvora · prezentarea unui serviciu B2B", path: "/blog/benvora-masaj-la-birou-website-prezentare-b2b", hrefLang: "ro" },
      resource: { label: "Estimează bugetul și termenul pentru site", path: TOOL_BASE.ro + "/calculator-cost-proiect" },
      related: { label: "Ce merită verificat înainte de redesign", path: SERVICE_ROUTES.audit.ro },
    },
    en: {
      title: "What should you prepare before building or redesigning your business website?",
      steps: [
        ["The goal", "Choose one action visitors should be able to complete on their phones, such as making a booking or requesting a quote. Each service page should explain what buyers get and what information helps scope the project."],
        ["The migration", "If you already have a site, start with pages that receive search clicks or have external links. Map each moved URL to its destination, then verify the 301 redirects and check that enquiries reach your team before launch."],
      ],
      project: { label: "Benvora case study · presenting a B2B service (in Romanian)", path: "/blog/benvora-masaj-la-birou-website-prezentare-b2b", hrefLang: "ro" },
      resource: { label: "Estimate your website budget and timeline", path: TOOL_BASE.en + "/calculator-cost-proiect" },
      related: { label: "What to audit before a redesign", path: SERVICE_ROUTES.audit.en },
    },
  },
  "online-store": {
    route: "onlineStore",
    updatedOn: "2026-12-27",
    ro: {
      title: "Ce verificăm înainte să migrăm un magazin online?",
      steps: [
        ["Catalogul", "Un export de probă trebuie să păstreze codurile SKU, variantele, prețurile și stocul. Identificăm adresele produselor și categoriilor care au deja trafic sau linkuri, ca să le păstrăm ori să le redirecționăm către echivalentele lor."],
        ["Comanda", "Pe telefon, testăm o comandă cu o variantă de produs, confirmarea plății, scăderea stocului și fluxul de livrare convenit. La ofertare contează platforma actuală, dimensiunea catalogului și integrările pe care le folosești în România."],
      ],
      project: { label: "Studiu de caz Cutiuța Magică · alegerea unui cadou în magazin", path: "/blog/cutiuta-magica-magazin-online-experienta-cadouri", hrefLang: "ro" },
      resource: { label: "Optimizează fotografiile produselor în WebP", path: TOOL_BASE.ro + "/optimizator-imagini-webp" },
      related: { label: "Ghid despre variante, stoc și SEO de produs", path: "/blog/variante-produs-magazin-online-ux-seo" },
    },
    en: {
      title: "What should you check before migrating an online store?",
      steps: [
        ["The catalog", "A trial export should preserve SKUs, variants, prices and stock. Identify product and category URLs that already receive traffic or links so they can be retained or redirected to their new equivalents."],
        ["The order", "Test a mobile order with a product variant, payment confirmation, the stock update and the agreed delivery workflow. Your current platform, catalog size and local integrations help define the scope."],
      ],
      project: { label: "Cutiuța Magică case study · choosing a gift online (in Romanian)", path: "/blog/cutiuta-magica-magazin-online-experienta-cadouri", hrefLang: "ro" },
      resource: { label: "Optimise product photos for the web", path: TOOL_BASE.en + "/optimizator-imagini-webp" },
      related: { label: "Read the guide to product variants, stock and SEO", path: "/en/blog/variante-produs-magazin-online-ux-seo" },
    },
  },
  apps: {
    route: "apps",
    updatedOn: "2026-12-27",
    ro: {
      title: "Când alegi o aplicație web și când ai nevoie de iOS sau Android?",
      steps: [
        ["Accesul", "Pentru un portal folosit de pe laptop și telefon, începe evaluarea cu o aplicație web. Dacă ai nevoie de distribuție în App Store ori Google Play, de acces la funcții ale dispozitivului sau de lucru offline, verifică ce cere fiecare scenariu și ce poate susține pe dispozitivele țintă."],
        ["Prima versiune", "Descrie o sarcină completă, cum ar fi preluarea unei comenzi din teren. Pentru estimare stabilim cine are acces, ce se salvează fără conexiune, ce se întâmplă la reconectare și cum testăm rezultatul."],
      ],
      resource: { label: "Testează un import de date din CSV în JSON", path: TOOL_BASE.ro + "/convertor-csv-json" },
      related: { label: "Cum verificăm aplicațiile web și mobile", path: SERVICE_ROUTES.qa.ro },
    },
    en: {
      title: "When is a web app enough, and when do you need iOS or Android?",
      steps: [
        ["Access", "For a portal used on laptops and phones, start by evaluating a web app. If you need App Store or Google Play distribution, device features or offline work, check the workflow and what your target devices support."],
        ["The first version", "Describe one complete task, such as taking an order in the field. Define who has access, what is saved offline, what happens on reconnection and how the outcome will be tested."],
      ],
      resource: { label: "Try converting a sample CSV file to JSON", path: TOOL_BASE.en + "/convertor-csv-json" },
      related: { label: "How we test web and mobile applications", path: SERVICE_ROUTES.qa.en },
    },
  },
  "seo-ai": {
    route: "seoAi",
    updatedOn: "2027-01-01",
    ro: {
      title: "Ce verifici dacă sitemapul a fost citit, iar pagina încă lipsește din Google?",
      steps: [
        ["Accesul Googlebot", "Testează în Search Console adresa publică și verifică dacă pagina răspunde cu 200, poate fi accesată și trimite către adresa canonică pe care vrei s-o găsească utilizatorii."],
        ["Conținutul și legăturile", "Verifică separat verdictul din indexul Google. Dacă pagina este eligibilă, caută legături din paginile relevante și compară ce răspunde ea cu restul site-ului. Condițiile, exemplele și criteriile de decizie ajută clienții să înțeleagă oferta inclusiv când caută sub formă de întrebare."],
      ],
      project: { label: "Masaj la Birou · cum sunt prezentate serviciile pentru companii", path: "/portofoliu#proiect-masajlabirou" },
      resource: { label: "Verifică accesibilitatea, viteza și SEO tehnic", path: SERVICE_ROUTES.audit.ro },
      related: { label: "Ghid pentru indexare și vizibilitate în căutarea AI", path: "/blog/seo-2026-google-ai-search" },
    },
    en: {
      title: "What should you check if Google read your sitemap and a page is still missing?",
      steps: [
        ["Googlebot access", "Test the public URL in Search Console. Check whether it returns HTTP 200, is crawlable and points to the canonical URL you want people to find."],
        ["Content and links", "Check the Google index verdict separately. If the page is eligible, look for links from relevant pages and compare what this page answers with the rest of the site. Specific requirements, examples and decision criteria help buyers understand your offer when they search by asking a question."],
      ],
      project: { label: "Masaj la Birou · how the site explains its corporate services", path: "/en/portfolio#proiect-masajlabirou" },
      resource: { label: "Check accessibility, speed and technical SEO", path: SERVICE_ROUTES.audit.en },
      related: { label: "Guide to indexing and visibility in AI search", path: "/en/blog/seo-2026-google-ai-search" },
    },
  },
  "marketing-ads": {
    route: "digitalMarketing",
    updatedOn: "2027-01-01",
    ro: {
      title: "Ce verifici înainte să plătești pentru primele clicuri din Google Ads?",
      steps: [
        ["Potrivirea cu pagina", "Separă căutările care conțin numele firmei de cele în care oamenii caută serviciul. Trimite anunțul către pagina care explică oferta respectivă, aria deservită și pasul pe care îl poate face vizitatorul."],
        ["Conversia", "Verifică pe telefon că formularul ajunge în registrul de solicitări. Măsoară cererea salvată și urmărește ulterior câte cereri sunt calificate. Pentru magazine, verifică plata confirmată și trimite evenimentul o singură dată pentru aceeași comandă."],
      ],
      project: { label: "Cutiuța Magică · traseul de la prezentarea cadoului la coș", path: "/portofoliu#proiect-cutiutamagica" },
      resource: { label: "Verifică previzualizarea paginii când distribui linkul", path: TOOL_BASE.ro + "/generator-meta-tag" },
      related: { label: "Verifică pagina și măsurarea înainte de campanie", path: SERVICE_ROUTES.audit.ro },
    },
    en: {
      title: "What should you check before paying for your first Google Ads clicks?",
      steps: [
        ["Landing page fit", "Separate searches for your business name from searches for the service. Send each ad to the page that explains the offer, the area served and the next step for the visitor."],
        ["The conversion", "Check on a phone that an enquiry reaches your lead records. Measure saved enquiries, then track how many qualify. For ecommerce, verify payment confirmation and emit one purchase event per order."],
      ],
      project: { label: "Cutiuța Magică · the path from gift selection to the cart", path: "/en/portfolio#proiect-cutiutamagica" },
      resource: { label: "Preview your landing page when sharing a link", path: TOOL_BASE.en + "/generator-meta-tag" },
      related: { label: "Audit your landing page and measurement before launch", path: SERVICE_ROUTES.audit.en },
    },
  },
};

export const serviceEditorialDates = new Map(
  Object.values(SERVICE_DECISION_GUIDES).flatMap(({ route, updatedOn }) => [
    [SERVICE_ROUTES[route].ro, updatedOn],
    [SERVICE_ROUTES[route].en, updatedOn],
  ] as const),
);
