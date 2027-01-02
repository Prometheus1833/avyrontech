# AVYRON: indexare și vizibilitate organică

Acest document separă semnalele tehnice observabile de decizia de indexare a Google. Un sitemap valid, un răspuns `200` și un canonical corect ajută descoperirea, dar nu garantează indexarea, poziții sau trafic.

## Sursele de adevăr

- Codul din `main` și buildul de producție stabilesc ce pagini publică AVYRON.
- `https://avyron.ro/sitemap.xml` enumeră doar URL-uri canonice, indexabile. Articolele primesc `lastmod` din data editorială prezentă în HTML-ul public. Pentru paginile fără o dată verificabilă, câmpul lipsește. Data lansării, data buildului și data fișierului nu sunt semnale editoriale. Paginile RO și EN au propriile URL-uri și legături `hreflang` reciproce.
- `https://avyron.ro/robots.txt` este răspunsul efectiv de la Cloudflare. Cloudflare poate adăuga reguli administrate înaintea fișierului din repository; verificați răspunsul public complet când modificați setările de crawl. Nu blocați prin robots paginile `noindex`: crawlerul trebuie să poată citi instrucțiunea.
- La verificarea publică din 31.10.2026, Cloudflare a adăugat `search=yes` și reguli `Disallow` pentru roboți de antrenare, inclusiv `Google-Extended`. Acest token nu controlează includerea în Google Search; regulile pentru alte servicii AI țin de politica de crawl configurată în Cloudflare și trebuie evaluate separat, după scopul dorit.
- `https://avyron.ro/llms.txt` este o listă orientativă generată din sitemap și HTML. Nu este un mecanism de indexare Google sau o garanție de apariție în răspunsuri AI.
- Google Search Console pentru proprietatea `avyron.ro` arată starea raportată de Google. Rapoartele pot avea întârziere; inspecția URL separă varianta live de ultima versiune cunoscută de Google.

## Verificarea din 1 ianuarie 2027

Pe versiunea publică de după #272, toate cele 141 de pagini din sitemapul principal au răspuns direct cu 200, canonical propriu, titlu, descriere, H1 și date structurate lizibile în HTML. Distribuția era de 67 pagini RO, 64 EN și câte două DE, FR, HU, IT și PL. Diferența RO/EN vine din două studii de caz și pagina de brief. Folosește `hreflang` numai pentru echivalente publicate. Cele patru articole suplimentare din OS se adaugă la cele 137 de adrese ale buildului static. Numărul se poate schimba odată cu publicarea.

Înaintea modificărilor, nouă pagini aveau o singură sursă de linkuri din sitemap. Verifică după publicare legăturile din materiale publicitare spre colantări, din manager de fluxuri spre teste profesionale, din cadouri digitale spre pagini comemorative, din aplicații spre ghidul QA în ambele limbi și din ofertele RO spre `/surveys#alege`. Pe articole verifică dacă utilizatorul poate ajunge la serviciu și la formular inclusiv fără JavaScript. Nu include linkurile cu `?request=` în sitemap.

1. Rulează `npm run build:pages`. Citește `discovery` din `dist/seo-audit.json`. O pagină fără cale de la homepage constituie o eroare. Mai puțin de două surse canonice distincte este un motiv de analiză editorială. Măsura este internă și nu indică un prag impus de Google.
2. După publicarea aprobată rulează `npm run seo:audit:live -- --require-growth-routes --require-product-routes --require-gsc-fixes --require-editorial-discovery --require-service-enquiries`. Verifică separat răspunsurile pentru sitemap, robots, articolele din OS și corespondența cu llms.txt. Pentru [lastmod](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) păstrează data unei modificări relevante. Nu actualiza automat toate datele la build.
3. În GSC verifică data ultimei citiri a sitemapului principal înainte de a compara totalurile. Subdomeniul Surveys apare în rapoarte istorice. Înainte de retragerea sitemapului vechi verifică proprietatea, dependențele și migrarea linkurilor de reluare. O eventuală redirecționare publică se limitează la echivalente confirmate și necesită aprobare de infrastructură.
4. La 7, 28 și 90 de zile compară separat acoperirea sitemapului, interogările de serviciu fără brand, clicurile și cererile confirmate în CRM pe limbă și pagină. Folosește intervale comparabile și agregate fără date personale. Menține separat raportul AI din Search Console. Pentru paginile descoperite dar încă neindexate inspectează întâi serviciile, studiile și ghidurile cu dovezi originale. Verifică accesul, canonicalul ales și conținutul înainte de a solicita recrawl.

### Verificare din 2 ianuarie 2027

Proprietatea Google pentru domeniu arăta 53 de adrese indexate și 87 descoperite fără indexare în filtrul de sitemap, cu date din 28 decembrie. Lista celor 87 include 39 RO, 44 EN, 2 IT și 2 PL. Cele două sitemapuri afișau succes la citiri din 28 și 26 decembrie. Aceste citiri preced mutarea Surveys pe domeniul principal. Nu atribui starea „indexată” prin scădere paginilor rămase în sitemapul de azi.

| Grup cu descoperire fără indexare | Intervenție și verificare |
|---|---|
| 30 pagini de detaliu AVY Studio | Link direct între homepage-uri și căi prin catalog în HTML. Verifică separat cele 16 EN și 14 RO, inclusiv ce poate fi creat și ce necesită ofertă. |
| 21 unelte | Cele 11 unelte în ambele limbi au exemple practice, limite și legături spre servicii. Calculatorul de cost RO lipsește din lista celor 87. |
| 16 articole | Verifică separat destinațiile provenite din OS. Urmărește ghidul QA și traseul de la articol la serviciu și cerere. |
| 20 alte destinații | Prioritate pentru magazine, aplicații și QA. Compară vizibilitatea paginilor de servicii cu cea a editorului și ghidului de produse. Verifică huburile IT și PL separat. |

Bing raporta preluarea cu succes a 141 de destinații pe 31 decembrie. Scanarea din 28 decembrie păstra 140 de erori. Nu relansa aceeași scanare în buclă. Raportul AI Performance pentru 2 octombrie – 1 ianuarie arăta 57 de citări. În eșantionul de interogări era vizibil numai termenul de brand. Nu extrapola acest eșantion la alte sisteme AI.

**Execuție imediată și control la lansare**

- Din homepage verifică în HTML legătura spre cealaltă limbă, serviciul de logo și articolul de testare. Auditul semnalează `deep_page` la peste trei pași și `weak_links` sub două surse distincte. Citește separat raportul static și cel cu articolele din OS.
- Pe `/surveys?service=ecommerce#brief-details` selecția trebuie să fie magazinul. O campanie validată de API are prioritate. Varianta `/en/surveys` trimite numai un identificator fix către formularul englezesc. Câmpul editabil conține trei întrebări. Nu include răspunsuri, parametri sau sesiuni private în sitemap, date structurate, rapoarte publice ori notificări.
- În [Google URL Inspection](https://support.google.com/webmasters/answer/9012289) compară canonicalul, ultima accesare și rezultatul indexării pentru magazine RO/EN, aplicații EN, QA EN și briefuri după ce versiunea aprobată este servită. [Recitirea](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl) este o cerere de procesare. Nu retransmite zilnic aceleași URL-uri și nu folosi API-ul de indexare pentru servicii.
- [IndexNow](https://www.indexnow.org/documentation) are un prag de verificare explicit. Înainte de lansare rulează o singură dată `npm run seo:indexnow -- --baseline` în worktree-ul responsabil de lansare. Păstrează local `.security-private/indexnow.json`. Fișierul conține numai URL-uri publice și amprente. După lansare rulează `npm run seo:indexnow`. Verifică lista și identificatorul `review`. Numai după aprobarea trimiterii și validarea fișierului oficial de proprietate pe apex furnizează `INDEXNOW_KEY` prin mediu și rulează `npm run seo:indexnow -- --submit <review>`. La rezultat incert verifică mai întâi Bing. HTTP 202 înseamnă validare în curs. Păstrează aceeași stare între rulări.
- La schimbări de domeniu, erori HTTP, redirecturi, pagini necanonice sau dispariții din sitemap, oprește notificările și verifică manual. Numai retragerile deja cunoscute cu 404 sau 410 pot intra în lista de eliminări. O rută eliminată și din registru necesită revizuire separată. Rulează `node --test scripts/indexnow.test.mjs` pentru gardurile de trimitere.

### Măsurare locală, 2 ianuarie 2027

Mediana LCP în milisecunde din trei încărcări Chromium per rută și lățime, comparată cu `798094ee`. HTML și resurse din buildul local, fără servicii externe, mișcare redusă, observație până la 2,4 secunde după DOMContentLoaded. Nu este o simulare de rețea mobilă. Încărcarea CPU a variat între serii. Nu extrapola la vizitatori reali.

| Rută | 390 px, înainte → după | 1440 px, înainte → după |
|---|---:|---:|
| `/` | 192 → 276 | 476 → 500 |
| `/en` | 208 → 220 | 416 → 360 |
| `/servicii` | 280 → 308 | 284 → 320 |
| `/surveys` | 224 → 192 | 236 → 252 |
| `/blog` | 224 → 240 | 248 → 260 |
| `/unelte/generator-cod-qr` | 148 → 152 | 152 → 172 |

Mediana CLS a rămas zero în toate perechile. Pe homepage resursele JS măsurate au crescut de la 732392 la 738707 octeți. Verifică izolarea datelor de brief și a textelor de editor înainte de extinderea catalogului. Pentru concluzii despre utilizatori compară separat p75 mobil și desktop în datele de teren disponibile.

### Trasee de verificat în preview și după lansare

| Destinații | Surse canonice publice înainte → preview | Ce trebuie să poată face vizitatorul |
| --- | --- | --- |
| [Brief RO](https://avyron.ro/surveys) | 1 → 6 | Alege serviciul, începe brieful sau revine la contact. |
| [Brief EN](https://avyron.ro/en/surveys) | pagină nouă → 6 | Duce întrebările despre serviciu în formularul de ofertă. |
| [Colantări RO](https://avyron.ro/colantari-auto-design) · [EN](https://avyron.ro/en/studio/brand/vehicle-and-fleet-branding) | 1 → 3 fiecare | Continuă din oferta de materiale publicitare. |
| [Pagini comemorative RO](https://avyron.ro/pagini-comemorative) · [EN](https://avyron.ro/en/studio/memories/memorial-pages) | 1 → 3 fiecare | Descoperă alternativa din categoria de amintiri digitale. |
| [Teste profesionale RO](https://avyron.ro/teste-profesionale) · [EN](https://avyron.ro/en/studio/business/professional-assessments) | 1 → 3 fiecare | Continuă din pagina despre gestionarea fluxurilor. |
| [Ghid QA RO](https://avyron.ro/blog/qa-website-browsere-dispozitive-2026) · [EN](https://avyron.ro/en/blog/cross-browser-website-testing-devices-2026) | 1 → 3 fiecare | Ajunge din QA și din aplicații, apoi poate cere testarea unui flux. |
| [Studiu magazin](https://avyron.ro/blog/cutiuta-magica-magazin-online-experienta-cadouri) · [Studiu B2B](https://avyron.ro/blog/benvora-masaj-la-birou-website-prezentare-b2b) | Verificare de conversie | Ajunge la serviciu și la cererea de ofertă specifică proiectului. |

În preview s-a folosit routerul Pages local cu cele patru articole publicate. Din cele 142 de adrese ale sitemapului, 33 sunt la un pas de homepage, 76 la doi și 32 la trei. Homepage-ul însuși este punctul de pornire. Cele 138 de pagini statice au trecut auditul de descoperire. Cele 199 de adrese statice cu noindex includ trei demonstrații excluse din cercetarea de cuvinte-cheie. Comparația privește HTML-ul inițial. După o schimbare în OS verifică din nou sursele, deoarece legăturile din articole și numărul de adrese se pot modifica.

## Ce trebuie indexat

Paginile de servicii, articolele, huburile publice și paginile strategice din registrul Produse au conținut și intenții distincte și intră în sitemap. Paginile utilitare ale catalogului au `noindex, follow`: rămân accesibile utilizatorilor și crawlerelor, dar nu concurează cu huburile prin rezultate aproape duplicate. Paginile de autentificare, administrare, erori și sistem au `noindex` la nivel HTTP. URL-urile vechi din registrul de redirecturi sunt configurate cu `301` spre canonicalul actual.

Cele patru pagini noi trebuie să apară separat după release:

| Limbă | Serviciu | URL |
| --- | --- | --- |
| RO | SEO și vizibilitate AI | `/servicii/seo-ai-visibility-performance` |
| EN | SEO and AI visibility | `/en/services/seo-ai-visibility-performance` |
| RO | Marketing și reclame | `/servicii/digital-marketing-ads` |
| EN | Marketing and ads | `/en/services/digital-marketing-ads` |

## Verificare înainte și după release

1. Pe branch: `npm run build`, `npm run seo:audit`, `npm run build:pages`, `npm run build:worker`. Auditul verifică HTML prerandat, canonical, noindex, sitemap, `hreflang`, imagini și `llms.txt`.
2. După ce commitul aprobat este în producție: `npm run seo:audit:live -- --require-growth-routes --require-product-routes`. Comanda citește sitemapurile publice, verifică răspunsurile și cere explicit prezența paginilor prioritare din registrul catalogului.
3. În Search Console, proprietatea **Domain: avyron.ro**, verificați `Sitemapuri` și `Indexarea paginilor`, apoi inspectați cele patru URL-uri noi. Confirmați că Google vede `200`, canonicalul declarat și selectat, indexarea permisă și pagina mobilă redată. Trimiteți sitemapul sau solicitați indexarea numai după ce URL-urile răspund corect live.
4. Pentru clasele `Descoperită, momentan neindexată` și `Accesată cu crawlere, momentan neindexată`, exportați URL-urile și inspectați eșantioane din fiecare tip de pagină. Verificați conținutul distinct, linkurile interne vizibile, redirecturile, canonicalul ales și data ultimei accesări. Păstrați filtrarea paginilor utilitare. Extindeți registrul numai când o pagină are o intenție distinctă, funcționalitate disponibilă și text propriu.
5. Pentru `404`, identificați dacă URL-ul trebuie să existe, să redirecționeze permanent spre un echivalent real sau să rămână `404/410`. Pentru `Exclus prin noindex` și `Pagină alternativă cu etichetă canonical`, comparați cu lista intenționată; aceste stări pot fi corecte.
6. Revedeți rapoartele după procesarea Google. Notați data raportului, exemplele și decizia pe fiecare clasă de URL-uri; nu marcați problema rezolvată doar pentru că testul live sau cererea de indexare a reușit.

## Verificare Search Console — 11 noiembrie 2026

La 6 noiembrie, raportul proprietății avea 23 URL-uri indexate și 110 neindexate. Raportul filtrat după sitemapul AVYRON avea 22 indexate și 54 neindexate: 46 descoperite, 6 accesate și 2 erori 404 istorice. Acest raport precedă citirea reușită a sitemapului din 10 noiembrie (79 URL-uri); cifrele sunt din momente diferite. Sitemapul Surveys a fost citit cu succes și conține un URL.

Inspecția individuală din 11 noiembrie confirmă indexarea paginii Website la 0 lei și a ghidului despre importanța unui website pentru afacere. Pagina Magazin Online este încă neindexată la inspecție, deși URL-ul live este indexabil. Pentru Portofoliu, Google a confirmat în testul live că pagina poate fi indexată, apoi a confirmat solicitarea de indexare. Urmăriți aceste pagini, apoi aplicațiile, automatizările, QA și ghidurile comerciale. Comparați inspecțiile cu raportul actualizat și cu data ultimei accesări Google.

Cele două exemple din raportul 404 răspund acum cu 200, iar URL-ul istoric `/?q={search_term_string}` redirecționează la homepage. Validările acestor două categorii erau deja deschise. Cele 47 excluderi `noindex`, cele 3 redirecționări și cele 2 variante cu canonical corect se interpretează separat de paginile comerciale neindexate. Google nu a raportat probleme de securitate sau acțiuni manuale.

Sitemapul live folosea o singură dată de lansare pe 74 din 79 URL-uri. Corecția aplică numai date editoriale verificabile și adaugă legături HTML din ghiduri spre serviciile relevante, inclusiv magazin online, website de prezentare, SEO, marketing și mentenanță. După publicarea corecției, verificați sitemapul și legăturile live înainte de a cere accesarea unei pagini actualizate. Cererile repetate nu accelerează procesarea.

## Surse oficiale

- [Google: ghidul pentru sitemapuri](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Google: canonicalizarea URL-urilor](https://developers.google.com/search/docs/crawling-indexing/canonicalization)
- [Google: versiuni localizate și hreflang](https://developers.google.com/search/docs/specialty/international/localized-versions)
- [Google: robots.txt și limitele sale](https://developers.google.com/search/docs/crawling-indexing/robots/intro)
- [Google: funcțiile AI din Search](https://developers.google.com/search/docs/appearance/ai-features)
- [Google: rolul tokenului Google-Extended](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers)
- [Cloudflare: reguli robots.txt administrate](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/)

## Descoperire și măsurare — actualizare 6 noiembrie 2026

`seo:audit` urmărește acum și linkurile HTML din pagina principală, inclusiv huburile publice `noindex, follow`. Un URL prezent doar în sitemap, fără traseu prin linkuri, oprește buildul. Raportul `seo-audit.json` include `discovery.orphanPages`, numărul de pagini accesibile și traseele de peste trei linkuri. Legăturile spre alte gazde nu sunt folosite pentru a ascunde o pagină orfană. Navigarea publică include carierele și demonstrațiile interactive, identificate explicit drept demo-uri.

Politica comună a Workerelor aplică `X-Robots-Tag: noindex, nofollow` tuturor răspunsurilor de pe `app.avyron.ro`, inclusiv replicilor unor rute publice. HTML-ul aplicației este `private, no-store`; bundle-urile statice păstrează cache-ul existent. Pe gazda canonică publică nu se schimbă eligibilitatea. Headerul HTTP prevalează asupra unui meta tag mai permisiv dintr-un fișier public reutilizat; autorizarea documentelor rămâne separată și obligatorie.

Tagul GA4 folosește coada `Arguments` cerută de Google. Descărcarea cu succes a `gtag.js` singură nu dovedește primirea evenimentelor. După lansare, verificați cererea `g/collect`, ID-ul fluxului și pagina de timp real din proprietatea corectă. Un test tehnic trebuie identificat drept test, nu raportat drept creștere organică.

Analiza rămâne condiționată de consimțământ. Codul exclude subdomeniile aplicației/API/Surveys, rutele private și preview-urile serviciilor; scoate query-ul și fragmentul din locația trimisă și păstrează doar originea referrerului. La retragerea acordului sau intrarea în cont, semnalul oficial `ga-disable-<ID>` suprimă și tagul deja încărcat. În GA4, păstrați măsurarea îmbunătățită automată oprită pentru acest flux: aplicația trimite explicit afișările și acțiunile publice, fără dubluri prin history și fără autocaptura formularelor/descărcărilor private. Nu înlocuiți lipsa acordului printr-un proxy de tracking.

## Bing și celelalte motoare

Meta tagul public `msvalidate.01` din `index.html` este dovada Bing pentru domeniul AVYRON, nu o cheie API. După deploy, în contul corect Bing Webmaster Tools confirmați verificarea prin HTML, trimiteți sitemapul canonic și verificați rezultatul real. Adăugarea unui domeniu cu starea `Not verified` nu înseamnă conexiune finalizată. Nu importați alte proprietăți Google și nu creați credențiale sau servicii plătite pentru această verificare.

Cloudflare Crawler Hints este mecanismul nativ ales pentru notificările IndexNow. În configurația domeniului AVYRON a fost găsit activ pe planul Free; revalidați starea înainte de a o raporta ulterior. Nu se adaugă alt serviciu, cheie publicată, cron sau registru de notificări paralel. Semnalele Crawler Hints și acceptarea unui sitemap reprezintă notificare/descoperire, nu confirmarea indexării de către fiecare motor. Google se verifică separat în Search Console.

Nu publicați în Git rapoarte Analytics private, exporturi brute de cont sau tokenuri. Păstrați dovezile operaționale în raportul privat al sesiunii. Dispozitivele reale, traficul organic, datele de laborator și rapoartele Core Web Vitals sunt dovezi distincte.

- [Google: instalarea tagului și coada Arguments](https://developers.google.com/tag-platform/gtagjs)
- [Google: dezactivarea măsurării](https://developers.google.com/tag-platform/security/guides/privacy)
- [Cloudflare: Crawler Hints și disponibilitatea Free](https://developers.cloudflare.com/cache/advanced-configuration/crawler-hints/)

## Audit de piață pentru servicii și produse

Verificare calitativă din 14 noiembrie 2026. Exemplele sunt oferte publice pe piața românească și produse comparabile. Expresiile sunt ipoteze editoriale, fără volum de căutare sau poziții atribuite.

| Pagină | Intenție și expresii | Ce clarifică AVYRON |
| --- | --- | --- |
| Site de prezentare profesional | creare site de prezentare pentru firme, site la comandă | Design, pagini de servicii, portofoliu, administrare și ofertă. |
| Website prin abonament | site cu 0 lei pentru dezvoltare, hosting și mentenanță lunară | Ce acoperă costul lunar, pachetele și momentul primei plăți. Piața include atât servicii realizate de agenții, cât și editoare self-service. [T-Media](https://t-media.ro/site-gratuit/), [CloudCity](https://www.cloudcity.ro/creare-site-prezentare?lang=ro) |
| Magazin online | creare magazin Shopify, WooCommerce, magazin online custom | Fluxul de comandă, procesatorul de plăți, curierii și opțiunile pentru Merchant Center. |
| Aplicații web și mobile | dezvoltare iOS și Android la comandă, PWA, portal clienți | Alegerea platformei pornind de la utilizare, de exemplu programări, echipe pe teren sau portaluri. |
| Agenți AI | agenți AI pentru firme, automatizări CRM, calificare solicitări | Surse aprobate, integrare cu CRM și aprobarea operațiunilor sensibile. |
| SEO | audit indexare Search Console, SEO local, optimizare GEO/AEO | Starea paginilor și îmbunătățiri măsurabile. Surse și citări verificabile pentru întrebările clienților. [TargetWeb](https://www.targetweb.ro/servicii-geo/), [Google Search Central](https://developers.google.com/search/docs/appearance/ai-features) |
| Digital Marketing & Ads | administrare Google Ads și Meta Ads, urmărire conversii, buget media | Ce se măsoară, ce optimizează agenția, bugetul platformelor și ce se stabilește în ofertă. [KEPA](https://kepa.ro/oferte/administrare-campanii-google-ads/) |
| Identitate Social Media și QA | kit vizual pentru Instagram, Facebook și TikTok; testare web, mobil și cross-browser | Identitatea vizuală este separată de campanii. QA explică dispozitivele, regresia și verificările înainte de lansare. [BetterQA / Transilvania DIH](https://transilvaniadih.ro/solutions/servicii-de-testare-software/) |
| Produse | componente UI React, template SaaS React și Tailwind, efecte Three.js, generator favicon PNG/ICO, WebP, generator Schema.org | Pe categorii se compară tehnologii și utilizări. Șase produse au explicații proprii despre formate, integrare și deciziile practice. [Aceternity UI](https://ui.aceternity.com/components), [Favicon Generator](https://favicongenerator.io/) |

La 14 noiembrie, sitemapul și auditul verificau 20 de URL-uri RO/EN noi din catalog: patru categorii și șase produse. Fiecare URL are canonical propriu și alternativă reciprocă. Celelalte fișe utilitare păstrează politica existentă. Pentru titluri și descrieri, folosiți întrebări și termeni pe care pagina îi susține în conținut. [Google: titlurile din rezultate](https://developers.google.com/search/docs/appearance/title-link), [Google: descrierile din rezultate](https://developers.google.com/search/docs/appearance/snippet)

## Politica propusă pe 30 noiembrie 2026

Catalogul principal prezintă uneltele autonome și produsele de identitate. Componentele, secțiunile, șabloanele, efectele reutilizabile și integrările de development au acces direct pentru utilizatorii existenți. Rutele eligibile pentru indexare se citesc din registrul de rute al produselor. Exemplele de portofoliu sunt accesibile cu noindex. [Planul AVY Studio și verificările](./avy-studio/IMPLEMENTATION.md).


## Verificarea din 13 decembrie 2026

Raportul „Toate paginile cunoscute” pentru proprietatea de domeniu, actualizat de Google la 7 decembrie, indica 39 URL-uri indexate și 126 neindexate.

| Motiv raportat | URL-uri | Verificare |
| --- | ---: | --- |
| 404 | 3 | Ambele exemple publice răspundeau cu 200. Vechea adresă `/servicii/website-prezentare` răspundea cu 301 către serviciul actual. Google a confirmat începerea unei noi validări la 13 decembrie, cu trei URL-uri în așteptare. |
| Blocată de robots.txt | 1 | Adresa istorică `/?q={search_term_string}` răspundea cu 301 către pagina principală. Validarea era deja începută. |
| Exclusă prin noindex | 53 | Eșantionul conținea pagini de componente și colecții, hostul privat și două adrese vechi de unelte. Calculatorul de proiect și calculatorul TVA au destinații canonice bilingve în noul director. |
| Redirecționare | 3 | Sitemapul include destinațiile canonice. |
| Canonică alternativă corectă | 3 | Variantele duplicate rămân în afara sitemapului. |
| Accesată cu crawlere, neindexată | 6 | Exemplele includeau articolul EN despre SEO, vechiul URL de tarife, documentul de confidențialitate, un host API, biblioteca contului și faviconul. |
| Descoperită, neindexată | 57 | Exemplele includeau articole publice, Cariere și Configurator. Starea validării categoriei era „A reușit”. Indexarea fiecărui URL se verifică prin inspecție. |

În ultima citire din 9 decembrie, Google raporta 89 URL-uri în sitemapul principal, cu starea „Succes”. Sitemapul Surveys raporta un URL la citirea din 6 decembrie.

## Verificarea din 15 decembrie 2026

Raportul „Pagini” actualizat la 11 decembrie arăta 38 URL-uri indexate și 121 neindexate în proprietatea de domeniu. Filtrul sitemapului principal raporta 36 indexate și 53 neindexate pentru cele 89 de adrese ale versiunii anterioare. Între timp, Google a citit cu succes sitemapul de 138 de URL-uri la 13 decembrie. Sitemapul Surveys raporta în continuare o adresă.

Cele două adrese cu noindex din raportul filtrat sunt vechile rute EN ale uneltelor WebP și JSON-LD. În producție, ambele redirecționează cu 301 către adresele actuale din sitemap. Raportul general recalculează excluderile pe măsură ce Google accesează din nou adresele. Inspecția individuală a confirmat că pagina de site de prezentare este indexată, magazinul poate fi indexat conform testului live, iar ghidul SEO în engleză a fost accesat și încă lipsește din index.

Ghidurile pentru website, magazin, aplicații, SEO și Ads au date editoriale proprii în [registrul ghidurilor](../src/data/serviceDecisionGuides.ts). Actualizați `updatedOn` când schimbați substanțial conținutul ghidului. Articolele folosesc data lor editorială. Sitemapul păstrează o adresă canonică pe limbă și exclude parametrii de formular.

După publicarea Pages și a Workerului API, verificați versiunea servită și rutele istorice.

```bash
npm run seo:audit:live -- --require-growth-routes --require-product-routes --require-gsc-fixes --require-service-enquiries
```

Verificați că formularul acceptă o solicitare pentru serviciul ales și că confirmarea conține referința leadului. `generate_lead` se emite după confirmarea salvării, cu consimțământul pentru analiză. În GA4 verificați sosirea evenimentului în fluxul Avyron Web. După confirmare, acesta poate fi marcat ca eveniment cheie cu o numărare pe solicitare. [Documentația GA4](https://support.google.com/analytics/answer/13128484)

În Search Console, inspectați din nou articolul SEO EN și pagina magazinului după verificarea publică a modificărilor. Trimiteți cereri individuale de indexare pentru adresele prioritare actualizate. Google recitește periodic sitemapul deja acceptat. [Inspecția URL](https://support.google.com/webmasters/answer/12482179), [raportul sitemapurilor](https://support.google.com/webmasters/answer/7451001)

HTML-ul prerandat pentru site de prezentare, SEO și Ads include stylesheetul specific paginii. Crawlerul și vizitatorul primesc aspectul paginii înainte de executarea modulului React. Buildul folosește fișierul cu hash din același bundle, cu același URL folosit de încărcătorul Vite.

## Audit public din 25 decembrie 2026

Baza GitHub a lotului este `5395a746`. La verificarea de producție, Workerul `avyrontech` servea versiunea 332, `f4189567-e383-468e-a05b-09da4646b4e9`, la 100%. HTML-ul homepage-ului includea `/assets/index-DoXOVWxN.js`. Metadatele versiunii Cloudflare nu identificau commitul Git al acelui bundle.

| URL sau pereche RO / EN | Dovadă în producție | Rezultat în preview |
| --- | --- | --- |
| `/`, `/en` | La 390 px, cu JavaScript dezactivat, lista serviciilor avea un link SEO vizibil și zero linkuri Ads vizibile. | Ambele servicii sunt vizibile înainte de extinderea listei, pe desktop și mobil. |
| `/servicii/seo-ai-visibility-performance`, `/en/services/seo-ai-visibility-performance` | Ghidul trimitea la un articol SEO. Lipsea trimiterea sa la fișa unui proiect documentat. | Ghidul leagă fișa Masaj la Birou în limba paginii. Formularul de audit păstrează contextul serviciului. |
| `/servicii/digital-marketing-ads`, `/en/services/digital-marketing-ads` | Ghidul explica măsurarea conversiilor și trimitea la auditul site-ului. | Exemplul Cutiuța Magică arată traseul de la produs la coș. Textul folosește funcționalități documentate în portofoliu. |
| `/portofoliu`, `/en/portfolio` | Fișele celor două proiecte trimiteau la site și la discuția comercială. | Ambele fișe au și link la studiul de caz. Versiunea EN indică limba română a articolului. |
| `/blog/benvora-masaj-la-birou-website-prezentare-b2b`, `/blog/cutiuta-magica-magazin-online-experienta-cadouri` | HTTP 200, în sitemap, zero alte pagini cu link HTML către articole. Sufixul de brand apărea de două ori în titlu. | Fiecare articol are două pagini de intrare și un singur sufix de brand în titlu. Pentru aceste două studii există doar ediția RO. |
| `/blog/qa-website-browsere-dispozitive-2026`, `/en/blog/cross-browser-website-testing-devices-2026` | Pereche publicată în AVYRON OS, cu hreflang reciproc și zero pagini de intrare în HTML-ul inițial. | Serviciul QA din fiecare limbă trimite la ghidul său. |
| `/servicii`, `/en/services`, `/?request=seo-ai#cta`, `/en?request=seo-ai#cta` | Huburile și formularul contextual sunt publice. | Traseu testat la 390 și 1440 px, cu și fără JavaScript. Parametrul UTM rămâne în URL. Canonicalul formularului este homepage-ul limbii. |

Registrul public stabilește rutele pe care le construiește prerenderul. Generatorul sitemapului citește același registru și verifică directiva robots a HTML-ului. Auditul compară fișierele găsite pe disc cu registrul, astfel încât un document lipsă sau suplimentar să oprească verificarea. Workerul adaugă separat articolele publicate în AVYRON OS folosind sursa editorială existentă.

Verificarea locală a cuprins 340 de documente prerandate, inclusiv patru pagini de stare. Sitemapul principal static conținea 136 de pagini. În preview-ul cu router Cloudflare și copie locală a celor patru articole publicate, sitemapul avea 140 de pagini canonice cu HTTP 200 și zero articole fără linkuri de intrare. Surveys are sitemap propriu. Cele 199 de pagini publice cu noindex rămân accesibile la adresa lor. În producție, domeniul Surveys primește un 301 de la `/surveys`. Pe localhost, pagina delegată are canonical extern.

Pentru verificarea ulterioară a versiunii aprobate, auditul include o opțiune care cere un link dintr-o altă pagină canonică pentru fiecare articol din sitemap, inclusiv cele publicate din AVYRON OS.

```bash
npm run seo:audit:live -- --require-growth-routes --require-product-routes --require-gsc-fixes --require-service-enquiries --require-editorial-discovery
```

Arhiva privată a auditului conține inventarul pe URL și reconcilierea cu rapoartele Google. Datele de cont și inspecțiile individuale se consultă în proprietatea de domeniu. Ghidurile oficiale susțin conținutul verificabil și ușor de găsit și folosirea unei date editoriale pentru modificările semnificative. [Google Search Central, funcțiile AI](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [Google Search Central, sitemapuri](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) · [Bing Webmaster, vizibilitatea în răspunsuri AI](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview)

## Expresii de căutare și măsurare pe limbă, 1 ianuarie 2027

[Harta editorială a celor 141 de pagini canonice](seo/search-intent.csv) atribuie fiecărui URL o expresie principală și o căutare mai specifică, formulate în limba paginii. Sunt ipoteze editoriale. Volumul de căutare, poziția și conversiile se validează separat în rapoartele proprietății. La publicarea sau retragerea unei pagini, compară din nou coloana `path` cu elementele directe `url/loc` din sitemapul servit la edge, inclusiv articolele din AVYRON OS.

- **Homepage și servicii.** Homepage-ul prezintă agenția, hubul ajută vizitatorul să aleagă o categorie, iar pagina serviciului răspunde la întrebările despre colaborare. Căutările despre promovare plătită duc la Ads. Cele despre crawl, indexare și vizibilitate în căutare duc la SEO. Pe fiecare urmărește accesarea proiectului relevant și a acțiunii de contact.
- **Portofoliu și studii de caz.** Portofoliul permite compararea lucrărilor. Studiile documentează separat un proiect nominalizat. Benvora și Cutiuța Magică au studii publicate în română. Legătura din engleză indică limba destinației. Adaugă un alternate EN numai după publicarea traducerii.
- **Produse, Studio și unelte.** Catalogul de produse ajută la alegere, serviciul de logo răspunde unui brief, iar editorul și generatorul răspund unor sarcini practice. În DE, FR, HU, IT și PL sunt localizate huburile de produse și de unelte. Păstrează canonicalul propriu, alternativele reciproce și indicarea limbii editorului la trecerea din hub în editor.
- **Contact și pagini utilitare.** CTA-urile și briefurile din Smart Surveys sunt destinații de conversie. Perechea `/surveys` și `/en/surveys` răspunde intenției de pregătire a unui brief și apare în sitemapul principal al buildului. Include numai adresa de bază. Nu publica parametri de campanie sau linkuri de reluare. Paginile private, filtrele, variantele UTM, paginile de stare și destinațiile cu noindex nu primesc expresii în sitemapul principal. Parametrii campaniei sunt păstrați la navigare, iar canonicalul indică URL-ul curat.

### Verificări pentru unelte și servicii

- Pentru fiecare editor public RO și EN, `seo:audit` cere o legătură HTML către o ofertă indexabilă în aceeași limbă. Alege ruta din registrul existent. Nu include valori introduse, fișiere, rezultate sau identificatori în destinație. Păstrează accesul la editor conform regulilor produsului.
- Verifică separat HTML-ul inițial, intervalul de încărcare a modulului de rută și DOM-ul stabil. La prima încărcare pe aceeași adresă, păstrează canonicalul, alternanțele și graful JSON-LD. La navigarea SPA confirmă că schema anterioară a fost eliminată.
- Studiile de caz publicate din OS pot lipsi din buildul static. Verifică destinațiile și sitemapul live după lansarea aprobată. Pentru un studiu publicat doar în română, marchează limba linkului pe pagina EN. Adaugă alternanța EN după publicarea traducerii.
- Pentru performanță compară cel puțin trei încărcări cu aceeași configurație și profil de mișcare. Verifică poziția introducerii în timpul tranziției și a subsolului la încărcarea catalogului. Separă rezultatele de laborator de datele de teren.

### Control după publicare

- Păstrați data raportului GSC și coloana de stare pe fiecare URL. Comparați separat inspecțiile individuale, cu ultima accesare și canonicalul ales. Excludeți subdomeniile și adresele retrase când calculați acoperirea sitemapului principal. Păstrați exporturile, cifrele din conturi și datele CRM în arhiva privată.
- Folosiți testul de conversie cu adrese fictive din `e2e/growth-services.spec.ts`. Un refuz urmat de o salvare confirmată trebuie să emită exact un eveniment. Verificați separat refuzul consimțământului și nu trimiteți formulare de probă în producție.
- Verificați Bing Live URL separat de index. Revedeți recomandările de descriere din `seo-audit.json`. Păstrați alternativele vide la imaginile decorative. Verificați eligibilitatea paginilor pentru [Crawler Hints](https://developers.cloudflare.com/cache/advanced-configuration/crawler-hints/) și dovada livrării înainte de a introduce altă integrare IndexNow. Omiterea din raport nu justifică trimiterea repetată.
- Dacă [Bing Site Scan](https://www.bing.com/webmasters/help/site-scan-623520c9) raportează uniform 4xx, compară aceeași cale în Bing Index, Live URL → View Tested page → HTTP Response și Security Events, cu fusul orar al scanării. Notează separat categoria 4xx și codul HTTP măsurat. Scannerul poate folosi alte adrese decât crawlerul de indexare.
- Pe planul Free folosește auditul live de mai sus și inspecții individuale. La [`cf-mitigated: challenge`](https://developers.cloudflare.com/cloudflare-challenges/challenge-types/challenge-pages/detect-response/) auditul se oprește ca incomplet. [Bot Fight Mode](https://developers.cloudflare.com/bots/get-started/bot-fight-mode/) nu permite excepții prin reguli WAF. Păstrează protecția și evită excepțiile după User-Agent sau rețea. Reia Site Scan cu un eșantion după remedierea accesului și extinde-l numai după succes.
- Reluați PageSpeed Insights pentru aceeași adresă și același profil de dispozitiv. Notați mediana a trei teste de laborator separat de intervalul de colectare a datelor de teren.

### Verificare publică gratuită pentru Bing și Google

```bash
npm run seo:audit:live -- --public-only --require-gsc-fixes
```

Modul public verifică secvențial sitemapul și HTML-ul inițial, fără urmărirea redirecturilor, acces la hostul aplicației sau verificarea API-ului de documente. Păstrați auditul complet pentru verificările de lansare. Pentru alerte istorice, comparați lista exportată din Site Scan cu sitemapul curent pe URL exact, inclusiv protocol și host. Verificați separat adresele retrase. Un rezultat local 200 nu închide o eroare raportată anterior de Microsoft. Dacă totalul Site Explorer diferă de rândurile verificabile, consemnați diferența separat.

- Unelte mutate. Confirmați 301 într-un singur pas și prezența destinației canonice în sitemap. Păstrați biblioteca privată și excluderile intenționate în afara sitemapului.
- [Căi de navigare](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb). Pentru AVYRON, fiecare părinte din traseul unei pagini indexabile trebuie să fie o destinație publică indexabilă. Verificați pozițiile consecutive, numele și URL-ul final dacă este declarat. Pentru Logo Studio 3D traseul trece prin hubul de produse în limba paginii.
- [Imagini decorative](https://www.w3.org/WAI/tutorials/images/decorative/). Păstrați `alt=""` pentru decor sau emblema alăturată denumirii. Verificați în context alternativele imaginilor informative. Limita editorială de 70 de caractere pentru titlu este convenția proiectului.
- [Recenzii](https://developers.google.com/search/docs/appearance/structured-data/review-snippet). Verificați tipul și entitatea efectiv evaluate. Opriți publicarea recenziilor propriei organizații în JSON-LD. Absența unui raport dedicat în Search Console nu dovedește o eroare. Solicitați validarea unei remedieri doar după verificarea live și evitați cererile repetate pentru aceeași adresă.

### Actualizări Google și vizibilitate în răspunsurile AI

Google a încheiat actualizarea de bază din decembrie pe 18 decembrie. A vizat toate limbile și a inclus îmbunătățiri pentru întrebări lungi și complexe. Actualizarea anti-spam din aceeași lună a fost separată. Actualizarea pentru ianuarie 2027 era doar anunțată la data acestei revizuiri. Pentru întrebările comerciale publică răspunsul în HTML, leagă-l de un exemplu verificabil și datează o modificare numai când conținutul s-a schimbat semnificativ. [Actualizarea de bază](https://status.search.google.com/incidents/AXrqxXXdtSjj3672ux7X) · [Actualizarea anti-spam](https://status.search.google.com/incidents/heo3hA3QQ3rnMjqxFW5z) · [Anunț pentru ianuarie](https://status.search.google.com/incidents/fU879N8NogSGvAqh2dqp)

1. În Search Console, păstrează un reper înainte de lansare pentru Web și un reper separat pentru funcțiile AI. În fiecare raport separă URL-urile și limbile. Verifică prin filtru de pagină care interogări îi aparțin. O interogare la nivel de domeniu nu dovedește ce pagină a apărut. Folosește grupurile de interogări AI și cota de afișări când proprietatea le raportează. [Raportarea Google pentru AI](https://developers.google.com/search/blog/2026/12/search-generative-ai-insights)
2. Pentru efectul unei actualizări Google, compară săptămâni întregi dinainte și de după rollout, lăsând cel puțin o săptămână după încheiere. Notează sărbătorile, numărul mic de afișări și orice lansare concomitentă. Pentru **efectul patchului**, începe comparația numai după publicare și recrawl pe URL. Urmărește afișări, clicuri, CTR și inițieri de contact, cu intervale și surse identice. [Îndrumări pentru core updates](https://developers.google.com/search/docs/appearance/core-updates)
3. Inspectează separat fiecare URL prioritar. Înregistrează ultima accesare, canonicalul declarat, canonicalul ales de Google și verdictul de indexare. Un HTTP 200 sau preluarea cu succes a sitemapului confirmă accesibilitatea. Verdictul de indexare vine din URL Inspection.
4. În Bing Webmaster Tools verifică proprietatea exactă, trimite sitemapul principal o singură dată și păstrează starea preluării. Rulează Site Scan pe domeniul public. Pentru fiecare avertisment verifică individual URL-urile publice afectate în HTML și clasifică rezultatul ca defect, excludere intenționată sau verificare în așteptare. După publicarea unui remediu, repetă scanarea pentru acel URL. Raportul AI Performance măsoară citările separat de clicuri. [Ghidul Google pentru AI](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) · [Bing AI Performance](https://blogs.bing.com/webmaster/2026/2/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview)

Fișierul public `llms.txt` preia titlul, descrierea și limba din paginile canonice. Pentru articolele publicate în AVYRON OS, routerul completează lista la edge. Verificarea de acceptanță compară legăturile cu sitemapul și verifică limba destinației. Indexarea și citările se măsoară în rapoartele motoarelor.
