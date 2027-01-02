import type { Lang } from "@/i18n/translations";
import { SERVICE_ROUTES } from "./serviceRoutes";

export type GrowthServiceKey = "seo-ai" | "marketing-ads";
type Copy = {
  name: string;
  eyebrow: string;
  title: string;
  lead: string;
  metaTitle: string;
  metaDescription: string;
  promise: string;
  scopeTitle: string;
  scopeLead: string;
  signals: string[];
  pillars: { title: string; text: string }[];
  processTitle: string;
  process: { title: string; text: string }[];
  deliverablesTitle: string;
  deliverables: string[];
  measurementTitle: string;
  measurement: string;
  faq: { q: string; a: string }[];
  ctaTitle: string;
  ctaText: string;
  ctaButton: string;
};

export const GROWTH_SERVICES: Record<GrowthServiceKey, {
  path: { ro: string; en: string };
  copy: Record<Lang, Copy>;
}> = {
  "seo-ai": {
    path: SERVICE_ROUTES.seoAi,
    copy: {
      ro: {
        name: "SEO & AI Performance and Visibility",
        eyebrow: "Căutare organică · vizibilitate AI · viteză",
        title: "Cum găsesc clienții serviciile tale?",
        lead: "Audităm site-ul firmei tale și identificăm ce împiedică indexarea în Google. Primești o listă de priorități pentru paginile de servicii, răspunsurile utile în căutările AI și traseul până la cererea de ofertă.",
        metaTitle: "Servicii SEO, indexare Google și optimizare GEO/AEO | AVYRON",
        metaDescription: "Audit de indexare în Search Console, SEO local și optimizare GEO/AEO pentru întrebările clienților. Vezi ce verificăm și compară planurile.",
        promise: "Vizibilitatea începe cu o sursă clară și credibilă.",
        scopeTitle: "Un sistem de descoperire, nu o listă de trucuri.",
        scopeLead: "Legăm arhitectura site-ului, conținutul, datele structurate și performanța de întrebările pe care le pun clienții tăi.",
        signals: ["Descoperire", "Înțelegere", "Încredere"],
        pillars: [
          { title: "SEO tehnic & indexare", text: "Verificăm accesul crawlerelor, canonical, sitemap, legături interne, pagini duplicate, profilul Google Business și semnalele locale relevante pentru afacerea ta." },
          { title: "Conținut care răspunde", text: "Mapăm intenții și întrebări, apoi structurăm pagini de servicii, explicații și dovezi originale într-un limbaj clar." },
          { title: "AI visibility & autoritate", text: "Pentru GEO și AEO, clarificăm cine oferă serviciul, ce include și din ce surse se pot verifica informațiile. Urmărim citările observabile și verificăm dacă paginile răspund complet la întrebările clienților." },
          { title: "Core Web Vitals & UX", text: "Optimizăm resursele, stabilitatea vizuală și răspunsul la interacțiune pe dispozitive reale și conexiuni mobile." },
        ],
        processTitle: "Din diagnostic în îmbunătățiri verificabile.",
        process: [
          { title: "01 / Bază de referință", text: "Audităm paginile, interogările, indexarea, datele disponibile și experiența mobilă. Stabilim ce se poate măsura." },
          { title: "02 / Arhitectură", text: "Prioritizăm paginile și subiectele după relevanță comercială, claritate și efort tehnic." },
          { title: "03 / Implementare", text: "Corectăm problemele tehnice, îmbunătățim conținutul și datele structurate acolo unde descriu fapte vizibile." },
          { title: "04 / Monitorizare", text: "Urmărim indexarea, vizibilitatea, viteza și conversiile; ajustăm planul în funcție de date." },
        ],
        deliverablesTitle: "Ce poate include colaborarea",
        deliverables: [
          "Audit SEO tehnic și plan de priorități",
          "Cercetare de intenții, termeni și întrebări ale clienților",
          "Arhitectură de pagini, linking intern și briefuri editoriale",
          "Implementare metadata, canonical, sitemap și date structurate adecvate",
          "Optimizare Core Web Vitals și accesibilitate de bază",
          "Tablou de măsurare și raport cu schimbări explicate",
        ],
        measurementTitle: "Măsurăm progresul, nu inventăm certitudini.",
        measurement: "Analizăm Search Console, trafic organic relevant, pagini indexate, Core Web Vitals și solicitări atribuite când există date și consimțământ. Citările AI se pot observa parțial și pot varia; nicio platformă nu garantează afișarea, poziția sau recomandarea.",
        faq: [
          { q: "Puteți garanta prima poziție sau apariția în răspunsurile AI?", a: "Nu. Motoarele de căutare și sistemele AI decid ce afișează. Putem îmbunătăți accesibilitatea, calitatea și măsurarea prezenței tale digitale." },
          { q: "Este nevoie de un site nou?", a: "Nu neapărat. Începem cu un audit al site-ului existent și recomandăm modificări numai acolo unde aduc claritate sau rezolvă probleme măsurabile." },
          { q: "Cât durează până vedem rezultate?", a: "Depinde de istoricul domeniului, concurență, ritmul de implementare și procesarea de către motoarele de căutare. Stabilim repere și evaluăm evoluția periodic." },
          { q: "Cât costă auditul SEO & AI inițial?", a: "Este gratuit și nu creează obligații contractuale. Abonamentele încep de la 690 lei/lună, iar lucrările unice de optimizare de la 550 lei pentru 5–15 pagini." },
          { q: "De ce Google a descoperit o pagină, dar nu a indexat-o?", a: "Cauza se verifică pentru fiecare URL în Search Console. Pot conta conținutul insuficient diferențiat, legăturile interne, paginile duplicate, semnalele canonical sau timpul de procesare. Audităm exemplele concrete și prioritizăm paginile care răspund unei căutări reale." },
          { q: "Ajută SEO local dacă ofer servicii într-un oraș sau într-o regiune?", a: "Da, când există o prezență locală reală. Aliniem paginile de servicii, datele de contact și profilul Google Business cu aria deservită, fără să generăm pagini de oraș fără informații originale." },
          { q: "Este suficient un fișier llms.txt pentru vizibilitate în căutările AI?", a: "Nu. Pentru experiențele AI din Google contează în primul rând o pagină publică, accesibilă, indexabilă și utilă. llms.txt este doar un document orientativ; nu garantează citarea sau indexarea." },
          { q: "Ce văd într-un raport de indexare Google?", a: "Exemplu. O pagină de serviciu apare în sitemap, dar Google alege adresa veche. Comparăm răspunsul HTTP, canonicalul declarat, linkurile interne și ultima accesare. După corecție verificăm din nou adresa aleasă și urmărim afișările pentru serviciul respectiv." },
        ],
        ctaTitle: "Hai să vedem ce te face greu de găsit.",
        ctaText: "Trimite-ne site-ul și piețele vizate. Începem cu un audit SEO & AI gratuit, fără obligații contractuale, apoi stabilim prioritățile.",
        ctaButton: "Solicită auditul gratuit",
      },
      en: {
        name: "SEO & AI Performance and Visibility",
        eyebrow: "Organic search · AI visibility · speed",
        title: "Can customers find your services?",
        lead: "We check what keeps your service pages out of Google and where visitors lose their way. Your audit prioritises technical fixes, answers buyers can verify in AI search and a clearer path to an enquiry.",
        metaTitle: "Technical SEO, Google Indexing & AI Visibility | AVYRON",
        metaDescription: "Technical SEO, AI visibility, Google indexing review and web performance. Free initial audit; monthly plans from 690 RON/month and one-time work from 550 RON.",
        promise: "Visibility begins with a clear, credible source.",
        scopeTitle: "A discovery system, not a bag of tricks.",
        scopeLead: "We connect site architecture, content, structured data and performance to the questions your customers actually ask.",
        signals: ["Discovery", "Understanding", "Trust"],
        pillars: [
          { title: "Technical SEO & indexing", text: "We review crawler access, canonicals, sitemaps, internal links, duplicates, Google Business Profile and local signals relevant to your business." },
          { title: "Content that answers", text: "We map intent and questions, then structure service pages, explanations and original proof in clear language." },
          { title: "AI visibility & authority", text: "We clarify your entity, services and reliable sources. We track mentions and citations where observable, without promising inclusion in AI answers." },
          { title: "Core Web Vitals & UX", text: "We optimize resources, visual stability and interaction responsiveness on real devices and mobile connections." },
        ],
        processTitle: "From diagnosis to verifiable improvements.",
        process: [
          { title: "01 / Baseline", text: "We audit pages, queries, indexing, available data and the mobile experience. We agree what can be measured." },
          { title: "02 / Architecture", text: "We prioritize pages and topics by commercial relevance, clarity and engineering effort." },
          { title: "03 / Implementation", text: "We fix technical issues and improve content and structured data where they reflect visible facts." },
          { title: "04 / Monitoring", text: "We review indexing, visibility, speed and conversions, then adapt the plan to the evidence." },
        ],
        deliverablesTitle: "What the engagement can include",
        deliverables: [
          "Technical SEO audit and prioritized roadmap",
          "Research into intent, search terms and customer questions",
          "Page architecture, internal linking and editorial briefs",
          "Appropriate metadata, canonical, sitemap and structured data",
          "Core Web Vitals and baseline accessibility improvements",
          "Measurement dashboard and an explained change report",
        ],
        measurementTitle: "We measure progress without inventing certainty.",
        measurement: "We review Search Console, relevant organic traffic, indexed pages, Core Web Vitals and attributed enquiries where data and consent allow. AI citations are only partly observable and may vary; no platform guarantees display, position or recommendation.",
        faq: [
          { q: "Can you guarantee first place or inclusion in AI answers?", a: "No. Search engines and AI systems decide what to show. We can improve accessibility, quality and measurement of your digital presence." },
          { q: "Do we need a new website?", a: "Not necessarily. We start with an audit of your existing site and recommend changes where they add clarity or solve measurable problems." },
          { q: "How long until we see results?", a: "It depends on domain history, competition, implementation pace and search engine processing. We agree milestones and review progress regularly." },
          { q: "What does the initial SEO & AI audit cost?", a: "It is free with no contractual obligation. Monthly plans start at 690 RON, and one-time optimization starts at 550 RON for 5–15 pages." },
          { q: "Why has Google discovered a page but not indexed it?", a: "The cause needs a URL-level check in Search Console. Thin or similar content, internal links, duplicate pages, canonical signals and processing time may matter. We review real examples and prioritize pages that answer a distinct search intent." },
          { q: "Can local SEO help if I serve a city or region?", a: "Yes, when the business has a genuine local presence. We align service pages, contact details and Google Business Profile with the area served, without creating city pages that lack original information." },
          { q: "Is an llms.txt file enough for visibility in AI search?", a: "No. For Google's AI search experiences, a useful public page that can be crawled and indexed matters first. llms.txt is an informational file; it does not guarantee citations or indexing." },
          { q: "What would an indexing review show me?", a: "Suppose Google selects an older page for your service. We compare the HTTP response, declared canonical, internal links and last crawl. After a fix we check the selected URL again and track impressions for that service." },
        ],
        ctaTitle: "Let's find what makes you hard to discover.",
        ctaText: "Send us your website and target markets. We start with a free SEO & AI audit, with no contractual obligation, then agree priorities.",
        ctaButton: "Request the free audit",
      },
    },
  },
  "marketing-ads": {
    path: SERVICE_ROUTES.digitalMarketing,
    copy: {
      ro: {
        name: "Digital Marketing & Ads",
        eyebrow: "Strategie · campanii · conversii",
        title: "Ce aduce fiecare campanie?",
        lead: "Pregătim campanii Google Ads și Meta Ads pentru firme care vor să măsoare cereri de ofertă, programări sau comenzi. Stabilim bugetul împreună și verificăm ce se întâmplă după clic, de la pagina de destinație până la conversie.",
        metaTitle: "Administrare Google Ads & Meta Ads | Digital Marketing AVYRON",
        metaDescription: "Administrare Google Ads și Meta Ads, măsurarea formularelor și a vânzărilor, plus optimizarea campaniilor. Bugetul de publicitate se stabilește separat.",
        promise: "Nu cumpărăm trafic. Construim un traseu spre acțiune.",
        scopeTitle: "De la primul semnal la cererea potrivită.",
        scopeLead: "O reclamă bună nu se termină la click. Lucrăm la fiecare punct de contact care schimbă interesul în conversație.",
        signals: ["Atenție", "Interes", "Acțiune"],
        pillars: [
          { title: "Strategie & audiențe", text: "Definim obiectivul, oferta, segmentele și canalele potrivite înainte de a aloca buget." },
          { title: "Search & social ads", text: "Structurăm campanii Google Ads și Meta Ads în funcție de intenție, etapă și materialele disponibile. Alegerea platformelor se face după brief." },
          { title: "Materiale creative și pagini de destinație", text: "Adaptăm mesajele și materialele la formatul canalului și recomandăm îmbunătățiri ale paginilor de destinație. Implementarea se stabilește separat în ofertă." },
          { title: "Tracking & optimizare", text: "Configurăm evenimente și conversii cu respectarea consimțământului, testăm ipoteze și mutăm accentul spre semnalele utile afacerii." },
        ],
        processTitle: "Campanii construite cu ipoteze și dovezi.",
        process: [
          { title: "01 / Brief & ofertă", text: "Înțelegem marja, clientul, ciclul de decizie și obiectivul: cereri, vânzări sau programări." },
          { title: "02 / Pregătire", text: "Verificăm conturile, măsurarea, mesajele, paginile de destinație și materialele aprobate." },
          { title: "03 / Lansare controlată", text: "Pornim structura agreată, verificăm livrarea și citim primele semnale fără concluzii grăbite." },
          { title: "04 / Iterație", text: "Revizuim căutările, audiențele, creativul, costul și calitatea solicitărilor; documentăm deciziile." },
        ],
        deliverablesTitle: "Ce poate include colaborarea",
        deliverables: [
          "Plan de canale, audiențe, mesaje și obiective",
          "Structură de campanii Google Ads și/sau Meta Ads",
          "Texte și direcții creative adaptate formatelor alese",
          "Recomandări sau implementare pentru landing pages",
          "Configurarea măsurării cu respectarea consimțământului",
          "Raport periodic cu cheltuieli, rezultate și decizii",
        ],
        measurementTitle: "Bugetul media și serviciul sunt lucruri distincte.",
        measurement: "Bugetul de publicitate este achitat separat de client și se stabilește distinct de serviciile AVYRON. Urmărim cheltuieli, cereri, vânzări și calitatea leadurilor când infrastructura permite. Atribuirea este imperfectă, iar rezultatele depind de ofertă, piață, buget și timp.",
        faq: [
          { q: "Bugetul reclamelor este inclus?", a: "Nu. Bugetul media se plătește separat de client. Administrarea lunară și configurarea inițială sunt afișate separat în secțiunea de prețuri." },
          { q: "Ce include administrarea Google AdWords?", a: "Google AdWords este vechea denumire a Google Ads. Pentru campaniile în căutare, stabilim cuvintele-cheie, excludem căutările irelevante și urmărim acțiunile care contează pentru afacere, cum ar fi o cerere de ofertă sau o comandă." },
          { q: "Lucrați doar cu Google Ads sau Meta Ads?", a: "Acestea sunt puncte de pornire frecvente. Selectăm canalele după public, obiectiv, piață și resursele disponibile." },
          { q: "Garanți un număr de leaduri sau un ROAS?", a: "Nu promitem un rezultat fix înainte să avem date. Definim indicatori, verificăm măsurarea și optimizăm pe baza calității rezultatelor." },
          { q: "Cum aleg între Google Ads și Meta Ads?", a: "Google Ads poate răspunde unei căutări cu intenție explicită, iar Meta Ads poate construi interes și cerere. Alegerea depinde de ofertă, public, ciclu de decizie și buget; testăm ipotezele în loc să presupunem un canal universal." },
          { q: "Cine deține conturile și datele campaniilor?", a: "Recomandăm conturi publicitare deținute de client și acces acordat echipei AVYRON pentru administrare. Configurația, permisiunile și măsurarea se stabilesc înainte de lansare." },
          { q: "Cum știu dacă reclamele aduc cereri utile?", a: "Separă bugetul plătit către Google sau Meta de costul administrării. Stabilește ce cereri poți prelua și numără o singură dată fiecare solicitare validă. Împarte cheltuiala media la cererile calificate și urmărește câte ajung la ofertă." },
        ],
        ctaTitle: "Hai să construim următoarea campanie cu sens.",
        ctaText: "Spune-ne ce vinzi, cui și ce ai testat până acum. Pornim de la oferta ta și de la datele disponibile.",
        ctaButton: "Discută despre campanii",
      },
      en: {
        name: "Digital Marketing & Ads",
        eyebrow: "Strategy · campaigns · conversions",
        title: "Which ads bring in enquiries?",
        lead: "We plan Google Ads and Meta Ads campaigns around the enquiries, bookings or orders your business needs. We agree a budget, review the landing page and test conversion tracking before launch.",
        metaTitle: "Google Ads & Meta Ads Management | Digital Marketing AVYRON",
        metaDescription: "Compare monthly Digital Marketing & Ads plans for Google Ads and Meta Ads, from campaign setup to conversion tracking and optimization. Media spend is separate.",
        promise: "We build a path to action, not just traffic.",
        scopeTitle: "From the first signal to the right enquiry.",
        scopeLead: "A good ad does not end at the click. We work on each touchpoint that turns interest into a conversation.",
        signals: ["Attention", "Interest", "Action"],
        pillars: [
          { title: "Strategy & audiences", text: "We define the objective, offer, segments and suitable channels before assigning budget." },
          { title: "Search & social ads", text: "We structure Google Ads and Meta Ads campaigns by intent, stage and available assets. Platform selection follows the brief." },
          { title: "Creative assets & landing pages", text: "We adapt messages and assets to the channel and recommend landing page improvements. Implementation is scoped separately in the proposal." },
          { title: "Tracking & optimization", text: "We configure consent-aware events and conversions, test hypotheses and focus on signals useful to the business." },
        ],
        processTitle: "Campaigns built on hypotheses and evidence.",
        process: [
          { title: "01 / Brief & offer", text: "We understand margin, customer, decision cycle and objective: enquiries, sales or bookings." },
          { title: "02 / Preparation", text: "We review accounts, measurement, messages, landing pages and approved assets." },
          { title: "03 / Controlled launch", text: "We start the agreed structure, verify delivery and read early signals without rushed conclusions." },
          { title: "04 / Iteration", text: "We review queries, audiences, creative, cost and enquiry quality, documenting decisions." },
        ],
        deliverablesTitle: "What the engagement can include",
        deliverables: [
          "Channel, audience, message and objective plan",
          "Google Ads and/or Meta Ads campaign structure",
          "Copy and creative direction for selected formats",
          "Landing page recommendations or implementation",
          "Consent-aware measurement configuration",
          "Periodic report on spend, outcomes and decisions",
        ],
        measurementTitle: "Media budget and service fees are separate.",
        measurement: "The client pays advertising spend separately from AVYRON service fees. We track spend, enquiries, sales and lead quality when the infrastructure allows. Attribution is imperfect, and outcomes depend on the offer, market, budget and time.",
        faq: [
          { q: "Is advertising spend included?", a: "No. The client pays media spend separately. Monthly management and initial setup are listed separately in the pricing section." },
          { q: "What does Google AdWords management include?", a: "Google AdWords is the former name of Google Ads. For search campaigns we select keywords, exclude irrelevant searches and track business outcomes such as quote requests or orders." },
          { q: "Do you only work with Google Ads or Meta Ads?", a: "These are common starting points. We select channels based on audience, objective, market and available resources." },
          { q: "Do you guarantee leads or ROAS?", a: "We do not promise a fixed result before we have data. We define indicators, verify measurement and optimize for outcome quality." },
          { q: "How do I choose between Google Ads and Meta Ads?", a: "Google Ads can respond to explicit search intent, while Meta Ads can build interest and demand. The right choice depends on the offer, audience, decision cycle and budget; we test hypotheses rather than assume one universal channel." },
          { q: "Who owns the ad accounts and campaign data?", a: "We recommend client-owned advertising accounts with AVYRON granted management access. Configuration, permissions and measurement are agreed before launch." },
          { q: "How do we measure the cost of a qualified enquiry?", a: "Agree on what makes a lead a fit. Count each accepted request once, even if the form is retried. Divide ad spend by qualified enquiries, report management fees separately and track which enquiries reach a proposal." },
        ],
        ctaTitle: "Let's build the next campaign with purpose.",
        ctaText: "Tell us what you sell, to whom and what you have tried so far. We start with your offer and available data.",
        ctaButton: "Discuss campaigns",
      },
    },
  },
};
