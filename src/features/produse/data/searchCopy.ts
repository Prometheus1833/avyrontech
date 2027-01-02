import type { INDEXABLE_PRODUCT_SLUGS } from "./routes";

type ProductSearchCopy = {
  title: string;
  description: string;
  question: string;
  answer: string;
};

export const PRODUCT_SEARCH_COPY = {
  "calculator-cost-proiect": {
    ro: {
      title: "Calculator cost site de prezentare și magazin online",
      description: "Alege funcțiile site-ului și compară intervalul de preț și termenul estimat. Pregătește informațiile necesare pentru o ofertă personalizată.",
      question: "Ce poate schimba prețul estimat al unui site?",
      answer: "Adăugarea unui magazin, a unei a doua limbi sau a unui blog schimbă estimarea. Pentru o ofertă, precizează câte pagini și produse ai, cine pregătește textele și ce sisteme trebuie conectate. Intervalul afișat este orientativ. Compară aceeași structură cu și fără programări. Diferența te ajută să alegi ce intră în prima versiune.",
    },
    en: {
      title: "Website and online store cost estimator",
      description: "Select the features you need to estimate the cost and delivery time of a business website or online store. See what to prepare for a quote.",
      question: "What can change a website estimate?",
      answer: "A store, a second language or a blog can change the range. For a tailored quote, include your page and product counts, who will supply the copy and which systems need to connect. The estimate is for planning purposes. Compare the same site with and without booking functionality to decide what belongs in the first release.",
    },
  },
  "calculator-tva": {
    ro: {
      title: "Calculator TVA inclus sau adăugat la preț",
      description: "Calculează prețul cu TVA sau extrage TVA dintr-un total. Alege cota și compară valoarea netă, taxa și prețul final.",
      question: "Cum extragi TVA dintr-un preț final?",
      answer: "Alege opțiunea de extragere și introdu suma cu TVA. Pentru o cotă de r%, prețul net este totalul împărțit la (1 + r/100). Diferența este taxa. Verifică separat ce cotă se aplică tranzacției. La o cotă ipotetică de 10%, dintr-un total de 110 lei rezultă 100 lei net și 10 lei TVA. Confirmă separat cota aplicabilă tranzacției.",
    },
    en: {
      title: "VAT calculator for net and gross prices",
      description: "Add VAT to a net price or remove it from a gross amount. Enter the rate to compare the net price, tax and total.",
      question: "How do I remove VAT from a gross price?",
      answer: "Enter the gross amount and select the option to remove VAT. Divide the total by (1 + rate/100) to get the net price. The difference is the VAT amount. Check which rate applies to your transaction. At an illustrative rate of 10%, a total of 110 splits into 100 net and 10 VAT. Verify which rate applies to the transaction.",
    },
  },
  "convertor-csv-json": {
    ro: {
      title: "Convertor CSV în JSON și JSON în CSV, în browser",
      description: "Convertește local fișiere CSV și JSON. Verifică tabelul, alege coloanele necesare și exportă datele fără să încarci fișierul pe server.",
      question: "Ce verifici înainte de importul unui catalog?",
      answer: "Compară antetele și câteva rânduri din ambele fișiere. Verifică diacriticele, separatorul zecimal și codurile de produs care încep cu zero. Testează importul pe un eșantion înainte de a înlocui catalogul. Pentru un SKU precum 0042, verifică dacă rezultatul păstrează ambele zerouri. Folosește date fictive la test.",
    },
    en: {
      title: "CSV to JSON and JSON to CSV converter",
      description: "Convert a CSV or JSON file in your browser. Review the table, select columns and export the result without sending the file to a server.",
      question: "How do I check a converted product catalogue?",
      answer: "Compare the headers and a few sample rows. Check accented characters, decimal separators and product codes with leading zeros. Test a small import before replacing the catalogue. For a SKU such as 0042, check that both leading zeros survive conversion. Test with fictional records.",
    },
  },
  "generator-cod-qr": {
    ro: {
      title: "Generator cod QR pentru link, Wi-Fi și vCard",
      description: "Creează un cod QR pentru un meniu, un site, o rețea Wi-Fi sau un contact. Alege culorile și descarcă în format PNG sau SVG.",
      question: "Cum verifici un cod QR înainte de tipar?",
      answer: "Tipărește o probă la dimensiunea finală, păstrează o margine liberă și scanează de pe mai multe telefoane. Pentru un meniu verifică și dacă pagina se deschide fără autentificare. Dacă meniul se schimbă săptămânal, folosește adresa stabilă a meniului. Înlocuiește conținutul la acea adresă ca să păstrezi codul tipărit.",
    },
    en: {
      title: "QR code generator for URLs, Wi-Fi and vCards",
      description: "Create a QR code for a menu, website, Wi-Fi network or contact. Choose brand colours and download a PNG or SVG file.",
      question: "How do I check a QR code before printing?",
      answer: "Print a sample at its final size, leave a clear border and scan it on several phones. For a restaurant menu, confirm that guests can open the link without signing in. For a weekly menu, encode its permanent web address. Update the page at that address to keep the printed code useful.",
    },
  },
  "generator-meta-tag": {
    ro: {
      title: "Generator meta tag și previzualizare Google",
      description: "Scrie titlul și descrierea unei pagini și verifică previzualizarea pentru Google și rețele sociale înainte de publicare.",
      question: "De ce poate apărea un alt titlu în Google?",
      answer: "Google poate folosi și textul vizibil din pagină pentru titlu și fragment. Păstrează aceeași ofertă în titlu, H1 și introducere. Previzualizarea este orientativă și poate varia în funcție de căutare. Pentru o pagină de programări, include serviciul în titlu și explică în descriere cum se confirmă ora. Verifică sursa HTML după publicare.",
    },
    en: {
      title: "Meta tag generator and Google snippet preview",
      description: "Draft a page title and meta description. Preview search and social snippets before publishing your page.",
      question: "Why might Google show a different title?",
      answer: "Google can also draw on visible page text. Keep the title, main heading and introduction consistent with your offer. The preview is illustrative and the search snippet can vary by query. For a booking page, name the service in the title and describe how the time is confirmed. Check the published HTML.",
    },
  },
  "generator-palete-contrast": {
    ro: {
      title: "Generator de palete de culori cu verificarea contrastului",
      description: "Creează opt nuanțe din culoarea brandului și compară contrastul fiecăreia cu alb și negru pentru text și fundal.",
      question: "Cum alegi o nuanță pentru un buton?",
      answer: "Compară textul alb și cel negru pe nuanța aleasă. Verifică apoi perechea reală de culori pentru starea normală, la trecerea cursorului și la focalizarea din tastatură. Pe un buton cu gradient, testează textul pe cea mai deschisă și pe cea mai închisă zonă din spatele literelor.",
    },
    en: {
      title: "Colour palette generator with contrast ratios",
      description: "Generate eight shades from a brand colour and compare each shade against white and black for text and backgrounds.",
      question: "Which shade works for a button?",
      answer: "Compare white and black labels on the chosen shade. Check the actual colour pair for the default, hover and keyboard focus states in the interface. For a gradient button, test the label against both the lightest and darkest areas behind the letters.",
    },
  },
  "validator-iban": {
    ro: {
      title: "Validator IBAN pentru România și verificare de format",
      description: "Verifică structura și suma de control a unui IBAN. Pentru conturi românești, identifică banca după codul din IBAN.",
      question: "Un IBAN valid confirmă titularul contului?",
      answer: "Verificarea formatului și a sumei de control poate depista erori de tastare. Titularul, existența și starea contului trebuie confirmate separat prin bancă. Dacă un furnizor anunță un cont nou prin e-mail, confirmă schimbarea la un număr de telefon deja cunoscut înainte de plată.",
    },
    en: {
      title: "IBAN validator and Romanian bank lookup",
      description: "Check IBAN format and checksum. Identify the bank code in a Romanian IBAN and understand what the result can confirm.",
      question: "Does an IBAN checksum verify ownership?",
      answer: "A checksum can catch typing errors. Only a separate bank check can confirm the account holder and whether the account exists and is active. If a supplier emails new payment details, confirm the change using a phone number you already trust before paying.",
    },
  },
  "verificator-contrast": {
    ro: {
      title: "Verificator contrast WCAG pentru text și fundal",
      description: "Compară două culori și verifică raportul de contrast WCAG AA și AAA pentru text normal și mare. Testează ajustarea sugerată.",
      question: "Ce contrast trebuie să aibă textul obișnuit?",
      answer: "Pentru nivelul WCAG AA, textul obișnuit necesită un raport de cel puțin 4,5 la 1. Verifică separat textul mare și stările interactive. O singură pereche de culori nu stabilește accesibilitatea întregii pagini. Textul alb pe negru are un raport de 21 la 1. Pentru o fotografie de fundal, verifică și porțiunea cu cel mai slab contrast de sub text.",
    },
    en: {
      title: "WCAG contrast checker for text and backgrounds",
      description: "Compare two colours and check WCAG AA and AAA contrast for normal and large text. Test the suggested adjustment.",
      question: "What contrast ratio does regular text need?",
      answer: "WCAG AA requires at least 4.5 to 1 for normal text. Check large text and interactive states separately. A single colour pair cannot establish accessibility for an entire page. White text on black has a 21 to 1 ratio. On a background photo, also check the lowest-contrast area under the text.",
    },
  },
  "generator-favicon": {
    ro: {
      title: "Generator favicon online gratuit – PNG și ICO",
      description: "Creează pictograma site-ului dintr-un logo, o schiță sau inițiale. Verifică lizibilitatea la 16 px și descarcă PNG, ICO sau pictograme pentru PWA.",
      question: "Ce fișier favicon folosești pentru fiecare dispozitiv?",
      answer: "Alege ICO pentru compatibilitate cu filele browserelor, PNG de 180 px pentru Apple Touch și PNG de 192 sau 512 px pentru manifestul PWA. Încearcă mai întâi previzualizarea la 16 px: dacă detaliile se pierd, păstrează simbolul sau inițialele. Imaginea importată se prelucrează pe dispozitiv. Verifică la 16 × 16 pixeli dacă inițialele se disting și pe o filă întunecată. Simplifică detaliile fine înainte de export.",
    },
    en: {
      title: "Free online favicon generator – PNG and ICO",
      description: "Make a website icon from a logo, sketch or initials. Check readability at 16 px and download PNG, ICO or PWA icons.",
      question: "Which favicon file should you use on each device?",
      answer: "Use ICO for broad browser-tab compatibility, a 180 px PNG for Apple Touch, and 192 or 512 px PNG for the PWA manifest. Check the 16 px preview first and keep just the symbol or initials if details disappear. The editor processes imported images on your device. Preview the initials at 16 × 16 pixels on a dark tab. Remove fine detail before exporting if the letters blend together.",
    },
  },
  "optimizator-imagini-webp": {
    ro: {
      title: "Comprimă și convertește imagini în WebP online",
      description: "Redimensionează până la opt fotografii și convertește-le în WebP direct în browser. Compară dimensiunea fișierelor înainte și după.",
      question: "Cum alegi lățimea și calitatea pentru imaginile unui site?",
      answer: "Pornește de la dimensiunea la care apare fotografia în pagină. O imagine pentru un card de produs poate avea o lățime mai mică decât fotografia principală. Redu calitatea treptat, compară fișierele și verifică textul și detaliile fine înainte să publici. Pentru o fotografie de produs, compară eticheta la mărimea de afișare pe telefon. Dacă textul devine neclar, crește calitatea înainte de export.",
    },
    en: {
      title: "Compress and convert images to WebP online",
      description: "Resize up to eight photos and convert them to WebP in your browser. Compare file sizes before and after conversion.",
      question: "How should you choose image width and quality for a site?",
      answer: "Start with the size at which the image appears on the page. A product card can use a narrower file than a full-width hero. Lower quality gradually, compare file sizes, and check text and fine details before publishing. For a product photo, inspect the label at mobile display size. Increase quality before exporting if the lettering blurs.",
    },
  },
  "generator-json-ld": {
    ro: {
      title: "Generator JSON-LD online pentru Schema.org",
      description: "Generează date structurate JSON-LD pentru Organizație, Afacere locală, Produs sau FAQ. Completează câmpurile și copiază codul pentru site.",
      question: "Ce tip de date structurate alegi pentru pagina ta?",
      answer: "Folosește Organization pentru identitatea companiei, LocalBusiness pentru datele unei locații și Product pentru o pagină care prezintă un singur produs. Verifică dacă valorile apar și în conținutul vizibil al paginii. Google decide eligibilitatea pentru rezultate îmbogățite în funcție de tipul paginii și de regulile sale. Pe pagina unui produs, compară numele, moneda și disponibilitatea cu oferta vizibilă. Elimină câmpurile fără o sursă verificabilă.",
    },
    en: {
      title: "Online JSON-LD generator for Schema.org",
      description: "Generate JSON-LD structured data for Organization, LocalBusiness, Product or FAQ. Fill in the fields and copy the markup to your site.",
      question: "Which schema type fits your page?",
      answer: "Use Organization for the company identity, LocalBusiness for location details, and Product for a page about one product. Check that the values also appear in the visible page content. Google determines rich result eligibility from the page type and its guidelines. For a product page, match the name, currency and availability to the visible offer. Omit fields you cannot substantiate.",
    },
  },
  "logo-studio-3d": {
    ro: {
      title: "Generator logo 3D online cu previzualizare",
      description: "Alege o monogramă, un simbol, materiale și iluminare. Rotește logo-ul 3D și verifică opțiunile de export pentru web și animație.",
      question: "Ce format de logo alegi pentru web sau animație?",
      answer: "Folosește PNG transparent pentru inserare rapidă în pagini și materiale sociale, SVG pentru forme scalabile și GLB pentru scene 3D interactive. Rotește monograma și schimbă lumina. Înainte de comandă verifică formatele incluse și drepturile de utilizare. Previzualizarea nu include automat fișierele sursă.",
    },
    en: {
      title: "Online 3D logo maker with live preview",
      description: "Choose a monogram or symbol, materials and lighting. Rotate the 3D logo and explore export options for websites and animation.",
      question: "Which logo format fits websites or animation?",
      answer: "Use transparent PNG for quick placement on websites and social graphics, SVG for scalable artwork, and GLB for interactive 3D scenes. Rotate the monogram and adjust the lighting. Check included formats and usage rights before ordering. A live preview does not automatically include source files.",
    },
  },
  "particle-lab": {
    ro: {
      title: "Generator particule 3D pentru Three.js",
      description: "Construiește un efect de particule 3D din forme, text sau imagine. Încearcă scena în browser și exportă configurația pentru integrare.",
      question: "Cum adaptezi un efect de particule pentru mobil?",
      answer: "Începe cu puține particule și verifică dacă textul rămâne lizibil peste scenă. Testează efectul pe telefon înainte să crești densitatea. Pregătește un poster static pentru vizitatorii fără WebGL2 sau care preferă mișcare redusă.",
    },
    en: {
      title: "3D particle generator for Three.js",
      description: "Build a 3D particle effect from shapes, text or an image. Try the scene in your browser and export the settings for integration.",
      question: "How do you adapt a particle effect for mobile?",
      answer: "Start with fewer particles and check that text stays readable over the scene. Test on a phone before increasing density. Provide a static poster for visitors without WebGL2 or those who prefer reduced motion.",
    },
  },
  "template-landing-saas": {
    ro: {
      title: "Template landing page SaaS în React și Tailwind",
      description: "Șablon de pagină pentru lansarea unui produs SaaS, cu demo, funcții, prețuri, întrebări frecvente și bază pentru metadata și date structurate.",
      question: "Ce personalizezi înainte de a publica un landing SaaS?",
      answer: "Arată din primul ecran cui se adresează produsul. Pune un flux real în demo și explică ce primește clientul în fiecare plan. Înlocuiește conținutul demonstrativ, metadata și datele structurate, apoi verifică formularul și încărcarea pe mobil.",
    },
    en: {
      title: "React and Tailwind SaaS landing page template",
      description: "Launch a SaaS product with a landing page template covering demos, features, pricing, FAQs, and a starting point for metadata and structured data.",
      question: "What should you customise before publishing a SaaS landing page?",
      answer: "Make the intended customer clear on the first screen. Show a real workflow in the demo and explain what each price tier includes. Replace sample copy, metadata and structured data, then test the form and loading experience on phones.",
    },
  },
} satisfies Record<string, Record<"ro" | "en", ProductSearchCopy>>
  & Record<(typeof INDEXABLE_PRODUCT_SLUGS)[number], Record<"ro" | "en", ProductSearchCopy>>;
