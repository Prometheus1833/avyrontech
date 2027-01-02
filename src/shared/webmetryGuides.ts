import type { Lang, Module } from "./webmetry";
export type Topic = Exclude<Module, "speed">;
type Lesson = [string, string, string, string, string, string, string, string];
type Guide = { ro: Lesson; en: Lesson; source: string; reference: string };
export const guides: Record<Topic, Guide> = {
  field: {
    ro: [
      "core-web-vitals",
      "Core Web Vitals pe mobil și desktop",
      "Cum citești viteza de încărcare, răspunsul la interacțiuni și stabilitatea vizuală a unei pagini.",
      "LCP urmărește când devine vizibil elementul principal. INP arată întârzierea resimțită la interacțiuni, iar CLS cuantifică deplasările neașteptate ale conținutului.",
      "Pe mobil, un buton care se mută în timp ce îl apeși poate duce la o comandă greșită. O imagine întârziată poate ascunde chiar produsul căutat.",
      "Urmărește la percentila 75 un LCP de cel mult 2,5 s, INP de cel mult 200 ms și CLS de cel mult 0,1. Compară mobilul și desktopul separat.",
      "Optimizează imaginea principală, rezervă spațiu pentru imagini și limitează sarcinile JavaScript lungi. Repetă testul în aceleași condiții.",
      "Datele de teren descriu vizitele reale dintr-o perioadă. Datele pentru întregul domeniu nu descriu exact fiecare URL. Un test de laborator ajută la diagnostic.",
    ],
    en: [
      "core-web-vitals",
      "Core Web Vitals on mobile and desktop",
      "Learn how to read loading speed, responsiveness and visual stability for a web page.",
      "LCP tracks when the main element becomes visible. INP measures the delay people experience during interactions. CLS quantifies unexpected layout movement.",
      "If a button shifts under a thumb, someone may order the wrong item. A slow image may hide the very product they came to see.",
      "At the 75th percentile, aim for LCP at or below 2.5 seconds, INP at or below 200 ms and CLS at or below 0.1. Compare desktop and mobile separately.",
      "Optimise the main image, reserve space for media and split long JavaScript tasks. Repeat the test under the same conditions.",
      "Field data reflects actual visits over a period. Origin data may differ from a particular URL. Lab measurements help diagnose individual problems.",
    ],
    source: "web.dev",
    reference: "https://web.dev/articles/vitals",
  },
  seo: {
    ro: [
      "seo-tehnic-indexare",
      "SEO tehnic și indexarea paginilor",
      "Cum verifici dacă motoarele de căutare pot descoperi și interpreta versiunea potrivită a unei pagini.",
      "Descoperirea, accesarea și includerea în index sunt etape diferite. Un link intern ajută la descoperire. Codul HTTP și directivele paginii arată ce poate citi motorul de căutare.",
      "Dacă un produs are mai multe adrese și legăturile interne duc spre variante diferite, motorul poate alege o altă versiune decât cea promovată.",
      "Verifică răspunsul final, robots.txt, directiva noindex și adresa canonical. Compară pagina preferată cu sitemapul și linkurile interne.",
      "Pentru o variantă de produs duplicată, aliniază legăturile și canonicalul. Folosește o redirecționare permanentă doar când vechea pagină a fost înlocuită.",
      "Un răspuns HTTP 200 nu confirmă indexarea. Inspectează URL-ul în proprietatea autorizată și compară data ultimei accesări.",
    ],
    en: [
      "technical-seo-indexing",
      "Technical SEO and page indexing",
      "Check whether search engines can find and interpret the intended version of a page.",
      "Discovery, crawling and indexing are separate stages. Internal links support discovery. Status codes and page directives describe what a crawler can access.",
      "If a product has several URLs and internal links point to different versions, a search engine may choose another page than the one you promote.",
      "Review the final response, robots.txt, noindex directives and the canonical URL. Compare the preferred address with the sitemap and internal links.",
      "For duplicate variants, align canonical signals and internal links. Use a permanent redirect only when the old page has been replaced.",
      "HTTP 200 alone cannot confirm indexing. Inspect the URL in the authorised property and check when it was last crawled.",
    ],
    source: "Google Search Central",
    reference:
      "https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls",
  },
  ai: {
    ro: [
      "bing-vizibilitate-ai",
      "Bing și vizibilitatea în răspunsurile AI",
      "Cum separi accesul la conținut, aparițiile în căutare, citările AI și vizitele pe site.",
      "Un motor poate descoperi o pagină, o poate afișa într-o listă sau o poate indica drept sursă. Fiecare dintre aceste acțiuni are propria dovadă.",
      "Un preț sau un termen de livrare ascuns într-o imagine este greu de verificat. Un răspuns clar, semnat și datat îi ajută pe cititori să confirme informația.",
      "Verifică dacă răspunsul apare în text, sub un titlu precis. Leagă afirmațiile de surse și păstrează consecvența dintre text, autor și datele structurate.",
      "Pentru o întrebare despre livrare, scrie răspunsul direct, precizează excepțiile și indică politica oficială. Revizuiește informația la fiecare schimbare.",
      "Urmărește separat afișările, clicurile și citările oferite de portal. Prezența unui marcaj sau fișier special nu garantează menționarea în AI.",
    ],
    en: [
      "bing-ai-visibility",
      "Bing and visibility in AI answers",
      "Distinguish discoverability, search impressions, AI citations and actual visits to your site.",
      "A search engine may discover a page, display a result or cite the page as a source. Each of these actions requires distinct evidence.",
      "Prices or delivery terms embedded in an image can be hard to verify. A clearly dated and attributed answer helps readers check the facts.",
      "Look for an answer in visible text under a specific heading. Cite sources and keep the author and structured data consistent with the page.",
      "For a delivery question, answer directly, explain exceptions and link to the official policy. Update the text when terms change.",
      "Track impressions, clicks and citations separately in the relevant portal. A markup format or special file cannot guarantee an AI citation.",
    ],
    source: "Bing Webmaster Tools · AI Performance",
    reference:
      "https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview",
  },
  access: {
    ro: [
      "accesibilitate-wcag",
      "Accesibilitate web conform WCAG 2.2",
      "Ce înseamnă nivelurile A și AA și cum verifici un traseu complet cu tastatura și cititorul de ecran.",
      "WCAG organizează criteriile de accesibilitate în jurul conținutului perceptibil, al operării, al înțelegerii și al compatibilității cu tehnologiile asistive. Nivelul AA include și criteriile A.",
      "Un câmp fără etichetă sau un dialog care blochează tastatura poate împiedica finalizarea unei rezervări.",
      "Parcurge pagina cu Tab și Shift+Tab. Urmărește ordinea și vizibilitatea focusului. Verifică etichetele, textele alternative și contrastul textului obișnuit, de regulă cel puțin 4,5 la 1.",
      "Într-un formular de test, trimite un câmp invalid. Leagă mesajul de câmp, explică remedierea și verifică anunțarea erorii cu un cititor de ecran.",
      "Verificările automate acoperă o parte din criterii. Evaluarea conformității presupune și verificare manuală, pe tot traseul.",
    ],
    en: [
      "wcag-accessibility",
      "Web accessibility with WCAG 2.2",
      "Understand levels A and AA and check a complete journey using a keyboard and screen reader.",
      "WCAG organises accessibility around perceivable content, operable controls, understandable interactions and robust support for assistive technology. AA includes the A criteria.",
      "An unlabelled field or a keyboard trap in a dialog can prevent someone from completing a booking.",
      "Navigate with Tab and Shift+Tab. Check focus order and visibility, labels, image alternatives and normal text contrast, typically at least 4.5 to 1.",
      "In a test form, submit an invalid field. Connect the error to the field, explain the fix and listen to the announcement with a screen reader.",
      "Automated checks cover a subset of criteria. Conformance assessment also requires manual review of the complete process.",
    ],
    source: "W3C · WCAG 2.2",
    reference: "https://www.w3.org/TR/WCAG22/",
  },
  quality: {
    ro: [
      "calitate-iso-25010",
      "Calitatea produsului web prin ISO/IEC 25010",
      "Cum folosești modelul de calitate din 2023 pentru a separa observațiile publice de verificările interne.",
      "Cele nouă caracteristici acoperă adecvarea funcțională, performanța, compatibilitatea, interacțiunea, fiabilitatea, securitatea, mentenabilitatea, flexibilitatea și siguranța.",
      "Un formular se poate încărca rapid și totuși să piardă cererea după o întrerupere. Calitatea include și recuperarea, corectitudinea și protejarea datelor.",
      "Pornește de la o sarcină importantă și cere o dovadă pentru fiecare risc. Măsoară durata, verifică rezultatul și stabilește ce trebuie observat în infrastructură.",
      "La rezervări, verifică în mediul de test ce se întâmplă dacă utilizatorul revine după pierderea conexiunii. Confirmă că rămâne o singură rezervare.",
      "Datele publice oferă repere. Evaluarea mentenabilității cere acces la cod și teste. Harta de calitate nu echivalează cu o certificare.",
    ],
    en: [
      "iso-25010-quality",
      "Web product quality through ISO/IEC 25010",
      "Use the 2023 quality model to distinguish public observations from checks requiring internal access.",
      "The nine characteristics cover functional suitability, performance efficiency, compatibility, interaction capability, reliability, security, maintainability, flexibility and safety.",
      "A fast form can still lose a request during an interruption. Quality includes recovery, correctness and protection of user data.",
      "Start with a critical task and gather evidence for each risk. Measure elapsed time, check the outcome and identify what requires internal monitoring.",
      "For bookings, test what happens when someone returns after losing connectivity. Verify that only one reservation exists.",
      "Public observations offer a starting point. Maintainability requires code and test access. This quality map cannot certify a product.",
    ],
    source: "ISO/IEC 25010:2023",
    reference: "https://www.iso.org/standard/25010",
  },
  shop: {
    ro: [
      "audit-magazin-online",
      "Auditul paginii de produs",
      "Cum verifici prețul, stocul, livrarea și datele structurate pentru aceeași variantă de produs.",
      "O pagină de magazin comunică o ofertă. Numele, imaginea, moneda, prețul și disponibilitatea trebuie să descrie aceeași variantă, inclusiv în marcajele Product și Offer.",
      "Un preț afișat pentru altă mărime sau o livrare greu de găsit creează incertitudine chiar înainte de cumpărare.",
      "Selectează o categorie, un produs și pagina de livrare. Verifică legăturile, condițiile de retur și concordanța dintre textul vizibil și oferta din cod.",
      "Alege o variantă fără stoc. Verifică dacă prețul și mesajul se actualizează împreună. Repetă testul pe mobil și cu tastatura.",
      "Scanarea publică nu plasează comenzi. Coșul, plata și confirmarea se verifică separat în mediul de test al magazinului.",
    ],
    en: [
      "product-page-audit",
      "Auditing an online store product page",
      "Check prices, availability, shipping and structured data for the same product variant.",
      "A store page describes an offer. The name, image, currency, price and availability should refer to the same variant, including in Product and Offer markup.",
      "A price for another size or a hard-to-find shipping policy creates uncertainty just before purchase.",
      "Choose a category, product and delivery page. Check links, returns and consistency between visible copy and the offer in the source.",
      "Select an out-of-stock variant. Check whether price and availability change together. Repeat on mobile and with a keyboard.",
      "Public scanning never places orders. Test the basket, payment and confirmation separately in the store’s test environment.",
    ],
    source: "Google Search Central",
    reference:
      "https://developers.google.com/search/docs/appearance/structured-data/product",
  },
  journey: {
    ro: [
      "traseu-conversie",
      "Traseul de la vizită la conversie",
      "Cum identifici obstacole între o pagină de servicii, un formular și confirmarea solicitării.",
      "Conversia este acțiunea urmărită, de exemplu o cerere de ofertă. Traseul include deciziile, butoanele și paginile prin care trece vizitatorul.",
      "O destinație greșită, o cerință explicată târziu sau o eroare fără instrucțiuni poate opri un vizitator interesat.",
      "Alege un obiectiv și urmărește legăturile de la intrare la acțiune. Verifică dacă butonul descrie rezultatul și dacă formularul cere doar informațiile necesare.",
      "Pentru o cerere de ofertă, verifică pe un mediu de test un câmp greșit, păstrarea răspunsurilor și confirmarea clară a trimiterii.",
      "Un link accesibil nu dovedește o conversie. Compară aceeași perioadă și același tip de trafic în datele măsurate cu acord.",
    ],
    en: [
      "conversion-journey",
      "From a visit to a conversion",
      "Find obstacles between a service page, a contact form and confirmation of a request.",
      "A conversion is the intended action, such as a quote request. The journey includes decisions, links and pages the visitor uses along the way.",
      "An incorrect destination, a late requirement or an unexplained error can stop an interested visitor.",
      "Choose one outcome and follow the links from entry to action. Check that the button describes the next step and the form only asks for necessary details.",
      "For a quote request, enter an invalid value in a test environment, check that answers are retained and look for clear confirmation.",
      "A working link cannot prove conversion. Compare equivalent periods and traffic sources using consented analytics.",
    ],
    source: "W3C · WAI",
    reference: "https://www.w3.org/WAI/tutorials/forms/notifications/",
  },
};
export const topics = Object.keys(guides) as Topic[];
export const guidePath = (lang: Lang, k: Topic) =>
  (lang === "ro" ? "/ghiduri/" : "/en/guides/") + guides[k][lang][0];
export function routeTopic(path: string) {
  return topics.find(
    (k) => guidePath("ro", k) === path || guidePath("en", k) === path,
  );
}
