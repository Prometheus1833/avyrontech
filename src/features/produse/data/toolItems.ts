import type { CatalogItem, PropDef } from "./types";

export const hueProp = (def: string): PropDef => ({ key: "color", type: "color", label: { ro: "Culoare", en: "Color" }, default: def });

export const WEB_TOOLS: CatalogItem[] = [
  {
    slug: "convertor-csv-json",
    type: "tool",
    category: "import",
    tech: ["react", "ts"],
    access: "free",
    status: "popular",
    hue: 150,
    weightKb: 2.5,
    released: "2026-09-22",
    name: { ro: "Import / export CSV ↔ JSON", en: "CSV ↔ JSON import / export" },
    short: {
      ro: "Tragi un CSV, vezi tabelul, alegi coloanele și exporți JSON (sau invers) — totul local, fără upload pe server.",
      en: "Drop a CSV, see the table, pick columns and export JSON (or the reverse) — all local, no server upload.",
    },
    desc: {
      ro: "Detectează separatorul (virgulă, punct și virgulă, tab), păstrează diacriticele și ghicește tipurile (număr, text, boolean). Componenta e gata de pus în panoul de admin al unui client.",
      en: "Detects the delimiter (comma, semicolon, tab), keeps diacritics and infers types (number, text, boolean). The component is ready for a client's admin panel.",
    },
    features: {
      ro: ["Detectare separator și tipuri", "Previzualizare tabel", "Export JSON / CSV / descărcare", "Procesare 100% locală"],
      en: ["Delimiter and type detection", "Table preview", "JSON / CSV export and download", "100% local processing"],
    },
    keywords: { ro: ["csv", "json", "import csv", "export json", "convertor"], en: ["csv to json", "json to csv", "csv import", "data import component"] },
    demo: "csv-json",
    source: true,
  },
  {
    slug: "generator-json-ld",
    type: "tool",
    category: "seo",
    tech: ["react", "ts"],
    access: "free",
    hue: 100,
    weightKb: 2,
    released: "2026-09-22",
    name: { ro: "Generator JSON-LD (schema.org)", en: "JSON-LD generator (schema.org)" },
    short: {
      ro: "Completezi câmpurile firmei sau produsului și primești JSON-LD valid pentru Organization, LocalBusiness, Product sau FAQ.",
      en: "Fill in company or product fields and get valid JSON-LD for Organization, LocalBusiness, Product or FAQ.",
    },
    desc: {
      ro: "Copiază scriptul în pagina pe care o descrie. Verifică sintaxa și păstrează aceleași date în textul vizibil și în marcaj.",
      en: "Copy the script to the page it describes. Validate the syntax and keep the markup consistent with the visible content.",
    },
    features: {
      ro: ["4 tipuri de schemă", "Validare pe câmpuri", "Copiere într-un click", "Previzualizare cod"],
      en: ["4 schema types", "Field validation", "One-click copy", "Code preview"],
    },
    keywords: { ro: ["json-ld", "schema.org", "date structurate", "rich snippets"], en: ["json-ld generator", "schema markup", "structured data", "rich results"] },
    demo: "jsonld",
    source: true,
  },
  {
    slug: "generator-meta-tag",
    type: "tool",
    category: "seo",
    tech: ["react", "ts"],
    access: "free",
    hue: 80,
    weightKb: 1.8,
    released: "2026-09-22",
    name: { ro: "Generator meta tag-uri + previzualizare Google", en: "Meta tag generator + Google preview" },
    short: {
      ro: "Scrii titlul și descrierea și vezi pe loc cum arată în Google și pe social, cu avertismente de lungime.",
      en: "Write the title and description and instantly see how they look in Google and on social, with length warnings.",
    },
    desc: {
      ro: "Măsoară lățimea în pixeli, nu doar în caractere, cum face Google. Generează meta, Open Graph și Twitter Card.",
      en: "Measures pixel width, not just characters, like Google does. Generates meta, Open Graph and Twitter Card tags.",
    },
    features: {
      ro: ["Lățime în pixeli", "Previzualizare Google și social", "Open Graph + Twitter", "Copiere cod"],
      en: ["Pixel width", "Google and social preview", "Open Graph + Twitter", "Copy code"],
    },
    keywords: { ro: ["meta tag", "seo title", "meta description", "open graph"], en: ["meta tag generator", "serp preview", "open graph generator"] },
    demo: "meta-tags",
    source: true,
  },
  {
    slug: "verificator-contrast",
    type: "tool",
    category: "a11y",
    tech: ["react", "ts"],
    access: "free",
    hue: 50,
    weightKb: 1.2,
    released: "2026-09-22",
    name: { ro: "Verificator contrast WCAG", en: "WCAG contrast checker" },
    short: {
      ro: "Alegi două culori și afli raportul de contrast și dacă trec AA/AAA pentru text normal și mare, cu sugestie de corecție.",
      en: "Pick two colours and get the contrast ratio and AA/AAA pass for normal and large text, with a fix suggestion.",
    },
    desc: {
      ro: "Formula oficială WCAG 2.2. Dacă nu trece, îți propune cea mai apropiată nuanță care trece.",
      en: "The official WCAG 2.2 formula. If it fails, it proposes the nearest shade that passes.",
    },
    features: {
      ro: ["Formula WCAG 2.2", "AA / AAA, text normal și mare", "Sugestie automată", "Previzualizare live"],
      en: ["WCAG 2.2 formula", "AA / AAA, normal and large text", "Automatic suggestion", "Live preview"],
    },
    keywords: { ro: ["contrast", "accesibilitate", "wcag", "culori"], en: ["contrast checker", "wcag", "accessibility colors"] },
    demo: "contrast",
    source: true,
  },
  {
    slug: "generator-cod-qr",
    type: "tool",
    category: "import",
    tech: ["react", "canvas"],
    access: "free",
    hue: 170,
    weightKb: 9,
    released: "2026-09-22",
    name: { ro: "Generator cod QR", en: "QR code generator" },
    short: {
      ro: "Cod QR pentru link, Wi-Fi, vCard sau text, generat local, cu culori de brand și descărcare PNG/SVG.",
      en: "A QR code for a link, Wi-Fi, vCard or text, generated locally, in brand colours, with PNG/SVG download.",
    },
    desc: {
      ro: "Fără servicii externe și fără urmărire. Corecția de erori se alege, deci poți pune logo în mijloc.",
      en: "No external services and no tracking. Error correction is selectable, so you can place a logo in the middle.",
    },
    features: {
      ro: ["Link, Wi-Fi, vCard, text", "Culori de brand", "PNG și SVG", "Generat local"],
      en: ["Link, Wi-Fi, vCard, text", "Brand colours", "PNG and SVG", "Generated locally"],
    },
    keywords: { ro: ["qr", "cod qr", "generator qr", "qr wifi"], en: ["qr code generator", "wifi qr", "vcard qr"] },
    demo: "qr",
    source: true,
  },
];

export const MEDIA_TOOLS: CatalogItem[] = [
  {
    slug: "generator-favicon",
    type: "tool",
    category: "brand",
    tech: ["react", "canvas"],
    access: "free",
    hue: 320,
    weightKb: 2.2,
    released: "2026-09-24",
    name: { ro: "Generator de favicon", en: "Favicon generator" },
    short: {
      ro: "Creezi un favicon din inițiale, logo sau schiță, îl verifici în file luminoase și întunecate și îl descarci în PNG sau ICO.",
      en: "Create a favicon from initials, a logo or a sketch, preview it on light and dark tabs, and download PNG or ICO.",
    },
    desc: {
      ro: "Importă un PNG, JPEG sau WebP ori pornește de la inițiale. Alege forma, fundalul, culorile și spațiul interior. Imaginea este procesată numai în browser, iar exporturile acoperă filele browserului, pictograma Apple Touch și manifestul PWA.",
      en: "Import a PNG, JPEG or WebP, or start with initials. Choose the shape, background, colours and padding. The image is processed in your browser and exports cover browser tabs, the Apple Touch icon, and the PWA manifest.",
    },
    features: {
      ro: ["Previzualizare la 16 px pe file luminoase și întunecate", "PNG 16–512 px și ICO cu trei dimensiuni", "Fundal transparent, solid sau gradient și trei forme", "Import local de logo sau schiță, fără încărcare pe server"],
      en: ["Actual 16 px preview on light and dark tabs", "16–512 px PNG and three-size ICO", "Transparent, solid or gradient backgrounds and three shapes", "Local logo or sketch import, no server upload"],
    },
    keywords: {
      ro: ["favicon", "generator favicon", "editor favicon", "iconita site", "apple touch icon", "pwa", "ico", "logo", "schita"],
      en: ["favicon", "favicon generator", "favicon editor", "site icon", "apple touch icon", "pwa", "ico", "logo", "sketch"],
    },
    demo: "favicon-studio",
    source: true,
    props: [{ key: "text", type: "text", label: { ro: "Inițiale", en: "Initials" }, default: "AV", max: 3 }],
  },
  {
    slug: "optimizator-imagini-webp",
    type: "tool",
    category: "import",
    tech: ["react", "canvas"],
    access: "free",
    hue: 165,
    weightKb: 2.4,
    released: "2026-09-24",
    name: { ro: "Optimizator de imagini în WebP", en: "WebP image optimiser" },
    short: {
      ro: "Redimensionează și convertește pozele în WebP direct în browser, cu raportul câți kilobiți s-au dus.",
      en: "Resizes and converts photos to WebP right in the browser, reporting how many kilobytes went away.",
    },
    desc: {
      ro: "Pentru pozele primite de la client, care vin de 6 MB direct din telefon. Conversia se face pe canvas, local, așa că imaginile nu pleacă nicăieri — util și când ai voie să nu le urci pe servicii străine.",
      en: "For client photos that arrive at 6 MB straight from a phone. Conversion happens on a canvas, locally, so images never leave — handy when you are not allowed to upload them anywhere.",
    },
    features: {
      ro: ["Până la 8 imagini odată", "Lățime maximă și calitate configurabile", "Arată mărimea înainte și după", "Descărcare individuală, fără server"],
      en: ["Up to 8 images at once", "Configurable max width and quality", "Shows size before and after", "Individual download, no server"],
    },
    keywords: {
      ro: ["optimizare imagini", "webp", "comprimare poze", "redimensionare imagini", "performanta site"],
      en: ["image optimisation", "webp", "image compression", "resize images", "site performance"],
    },
    deps: ["@jsquash/webp"],
    demo: "image-optimizer",
    source: true,
    props: [
      { key: "maxWidth", type: "number", label: { ro: "Lățime maximă", en: "Max width" }, default: 1600, min: 400, max: 3000, step: 100 },
      { key: "quality", type: "number", label: { ro: "Calitate", en: "Quality" }, default: 0.82, min: 0.4, max: 1, step: 0.02 },
    ],
  },
  {
    slug: "generator-palete-contrast",
    type: "tool",
    category: "a11y",
    tech: ["react", "ts"],
    access: "free",
    hue: 88,
    weightKb: 1.9,
    released: "2026-09-24",
    name: { ro: "Generator de palete cu contrast", en: "Contrast-checked palette generator" },
    short: {
      ro: "Din culoarea de brand ies opt trepte, fiecare cu contrastul măsurat față de alb și negru.",
      en: "One brand colour becomes eight steps, each with its measured contrast against white and black.",
    },
    desc: {
      ro: "Răspunde la întrebarea care blochează orice paletă: pe care treaptă pot scrie text? Pragul WCAG de 4,5:1 e marcat pe fiecare rând, iar la final ai variabilele CSS gata de lipit în proiect.",
      en: "It answers the question that blocks every palette: which step can carry text? The 4.5:1 WCAG threshold is marked on each row, and at the end you get CSS variables ready to paste.",
    },
    features: {
      ro: ["Opt trepte dintr-o singură culoare", "Contrast calculat după WCAG 2.1", "Marcaj clar pentru pragul 4,5:1", "Ieșire ca variabile CSS"],
      en: ["Eight steps from a single colour", "Contrast computed per WCAG 2.1", "Clear marker for the 4.5:1 threshold", "Output as CSS variables"],
    },
    keywords: {
      ro: ["paleta culori", "contrast", "wcag", "accesibilitate culori", "variabile css", "design system"],
      en: ["colour palette", "contrast", "wcag", "colour accessibility", "css variables", "design system"],
    },
    demo: "palette-studio",
    source: true,
    props: [hueProp("#8b5cf6")],
  },
];

export const FINANCE_TOOLS: CatalogItem[] = [
  {
    slug: "validator-iban",
    type: "tool",
    category: "company",
    tech: ["react", "ts"],
    access: "free",
    hue: 170,
    weightKb: 1.5,
    released: "2026-09-26",
    name: { ro: "Validator de IBAN", en: "IBAN validator" },
    short: {
      ro: "Verifică IBAN-ul după regula oficială (mod 97) și recunoaște banca din conturile românești.",
      en: "Checks an IBAN by the official rule (mod 97) and names the bank for Romanian accounts.",
    },
    desc: {
      ro: "Prinde greșelile de tastare înainte să ajungă pe o factură sau într-un formular de plată. Verificarea e matematică, deci spune dacă numărul e construit corect — nu dacă contul există sau al cui e, și componenta scrie exact asta sub rezultat. Lista de bănci acoperă câteva uzuale; un cod necunoscut se afișează ca atare, nu se ghicește.",
      en: "Catches typos before they reach an invoice or a payment form. The check is mathematical, so it tells you the number is well-formed — not that the account exists or whose it is, and the component says exactly that under the result. The bank list covers a few common ones; an unknown code is shown as-is rather than guessed.",
    },
    features: {
      ro: ["Cifra de control mod 97, calculată pe bucăți", "Lungimea verificată pe țară", "Banca recunoscută pentru conturile RO", "Spune limpede ce nu verifică"],
      en: ["Mod-97 check digit, computed in chunks", "Length validated per country", "Bank recognised for Romanian accounts", "States plainly what it does not verify"],
    },
    keywords: {
      ro: ["iban", "validare iban", "verificare cont bancar", "mod 97", "cod banca", "facturare"],
      en: ["iban", "iban validation", "bank account check", "mod 97", "bank code", "invoicing"],
    },
    demo: "iban-validator",
    source: true,
    props: [{ key: "iban", type: "text", label: { ro: "IBAN de test", en: "Test IBAN" }, default: "RO49 AAAA 1B31 0075 9384 0000", max: 34 }],
  },
  {
    slug: "calculator-tva",
    type: "tool",
    category: "company",
    tech: ["react", "ts"],
    access: "free",
    hue: 155,
    weightKb: 1.6,
    released: "2026-09-26",
    name: { ro: "Calculator de TVA", en: "VAT calculator" },
    short: {
      ro: "Adaugă TVA la un preț fără TVA sau îl extrage din prețul final, cu cota pe care o setezi tu.",
      en: "Adds VAT to a net price or extracts it from the final price, with the rate you set.",
    },
    desc: {
      ro: "Cota e o setare, nu o constantă îngropată în cod: pui valoarea în vigoare la data facturii și componenta nu pretinde că știe ea mai bine. Afișează bază, TVA și total, formatate în lei, cu cifre aliniate — bun pe pagini de prețuri, în coșuri și în calculatoare de ofertă.",
      en: "The rate is a setting, not a constant buried in the code: you put in the rate in force on the invoice date and the component does not pretend to know better. It shows base, VAT and total, formatted in lei with aligned figures — good on pricing pages, carts and quote calculators.",
    },
    features: {
      ro: ["Ambele sensuri: adaugă și extrage", "Cotă configurabilă, fără valoare impusă", "Formatare în lei, cifre aliniate", "Fără dependențe"],
      en: ["Both directions: add and extract", "Configurable rate, nothing imposed", "Lei formatting with tabular figures", "No dependencies"],
    },
    keywords: {
      ro: ["calculator tva", "tva", "pret cu tva", "pret fara tva", "facturare", "cota tva"],
      en: ["vat calculator", "vat", "price with vat", "net price", "invoicing", "tax rate"],
    },
    demo: "vat-calculator",
    source: true,
    props: [
      { key: "rate", type: "number", label: { ro: "Cota (%)", en: "Rate (%)" }, default: 21, min: 0, max: 30, step: 0.5 },
      { key: "amount", type: "number", label: { ro: "Sumă", en: "Amount" }, default: 1000, min: 0, max: 100000, step: 50 },
    ],
  },
];

export const projectCostTool: CatalogItem = {
  slug: "calculator-cost-proiect",
  type: "tool",
  category: "pricing",
  tech: ["react", "ts"],
  access: "pro",
  priceRon: 50,
  status: "new",
  hue: 265,
  weightKb: 2.5,
  released: "2026-09-26",
  name: { ro: "Calculator de cost pentru proiect", en: "Project cost estimator" },
  short: {
    ro: "Clientul bifează ce vrea și vede intervalul de preț și termenul, înainte să scrie un e-mail.",
    en: "The client ticks what they need and sees a price range and a timeline, before writing an email.",
  },
  desc: {
    ro: "Filtrează cererile nepotrivite fără nicio discuție: cine vede intervalul și tot scrie, scrie în cunoștință de cauză. Intervalul e larg intenționat — un estimator care dă un singur număr minte, iar apoi tu ești cel care explică diferența. Regulile de preț și de termen stau într-un singur obiect, deci le potrivești cu ale tale în câteva minute.",
    en: "It filters out mismatched enquiries with no conversation: whoever sees the range and still writes, writes informed. The range is deliberately wide — an estimator that returns a single number lies, and you are the one who then explains the gap. Price and timeline rules live in one object, so you match them to yours in minutes.",
  },
  features: {
    ro: ["Interval de preț, nu un număr inventat", "Termen estimat în zile lucrătoare", "Reguli într-un singur obiect, ușor de schimbat", "Se leagă de formularul de ofertă"],
    en: ["A price range, not an invented number", "Estimated timeline in working days", "Rules in one object, easy to change", "Hooks into the quote form"],
  },
  keywords: {
    ro: ["calculator cost site", "estimare pret", "oferta site", "cat costa un site", "calculator proiect", "lead magnet"],
    en: ["website cost calculator", "price estimator", "quote calculator", "how much does a website cost", "lead magnet"],
  },
  demo: "project-estimator",
};

export const TOOL_ITEMS = [...WEB_TOOLS, ...MEDIA_TOOLS, ...FINANCE_TOOLS, projectCostTool];

export const TOOL_BY_SLUG = new Map(TOOL_ITEMS.map(item => [item.slug, item]));
