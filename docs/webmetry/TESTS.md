# Webmetry • starea verificărilor

Bază `3b44f82da57adb3b662ce303835cfa67b0bddeec`. Sursa testelor este în [Vitest](../../src/test/webmetry.test.ts), [intrarea Worker](../../src/test/webmetry-worker.test.ts), [Chromium](../../e2e/webmetry.spec.ts) și [auditul istoric](../../e2e/compliance-audit.spec.ts). Identificatorii sunt cei din mandat. Acoperirea parțială nu este acceptare pentru lansare.

## Matrice de implementare

| # | Implementat și exercitat local | Limita dovezii |
| ---: | --- | --- |
| 1 | RO/EN, formular fără cont, dimensiuni, deschidere cu tastatura, Escape și revenirea focusului | Chromium, fără sesiune cu cititor de ecran uman |
| 2 | Erori anti-spam, adresă păstrată și reluare | Widget și indisponibilitate simulate |
| 3 | Filtrare tracking, refuz URL, descărcări limitate și rezultat parțial | Transport și timeout simulate |
| 4 | Separare laborator și teren, nivel URL/origine, telefon și desktop, lipsa INP | Răspunsuri PSI/CrUX locale |
| 5 | Exemplu static separat, fără declanșare scanare | Raportul procesat folosește HTML sintetic |
| 6 | SKU de 2.500 bani, versiune, ID, proprietar, relectură | Plată simulată |
| 7 | Separare comandă veche de 19.900 bani și Lifetime fără perioade | Fără conversie de date din producție |
| 8 | Acord, factură inițială și reînnoire semnate local, eșec, anulare la termen, expirare și restabilire | Ceas și evenimente simulate. Nu a fost contactat Stripe |
| 9 | Comandă logică unică, semnătură, evenimente duplicate, lipsa confirmării și refuzul datelor incompatibile | Perioadă lipsă recuperată sintetic pe încasare existentă. Mai trebuie reconciliere cu furnizorul |
| 10 | Rambursarea licenței păstrează raportul individual, combinația de planuri active e blocată | Disputele și rambursarea parțială intră în revizuire. Este necesară politica pentru modificarea accesului și upgrade |
| 11 | Middleware real de cont, rol, MFA, conflict 409, istoric, revizie și restaurare | D1 emulat prin SQLite și sesiuni sintetice |
| 12 | Pauză, reluare la etapa salvată, anulare și oprirea monitorizării înainte de colectare | Fără costuri reale |
| 13 | Proiect permis/refuzat, 25 de URL-uri, cod unic, revocare și expirare | Export privat, absența mărcii și a datelor altui proiect, contrast și revocare verificate în Chromium pe date sintetice |
| 14 | Schimbare RO/EN, RON, aceleași date, fără debit suplimentar | Checkout simulat |
| 15 | Rute publice și private, canonical, sitemap separat și noindex în preview | Indexare și linkuri comerciale neactivate |
| 16 | Comparație de dovezi, modificări pe pagini, necunoscut când acoperirea lipsește | Se recitesc paginile selectate. Regula filtrează comparația și sursele externe folosite la retestare |
| 17 | Allowlist de host, rute API și CMS separate, răspuns 404 și teste pentru hosturile native | Fără DNS sau TLS noi |
| 18 | Dovada rămâne pe originea veche, deschidere pe hostul de produs cu titularul potrivit | Două origini emulate. Revenirea prin furnizorul real de identitate și plată rămâne neverificată |
| 19 | Origine refuzată, cont străin, sesiune expirată sau revocată, acces de administrator | Sesiuni locale și API în proces |
| 20 | Acțiune și hostname greșite, token consumat și verificare absentă | Turnstile simulat |
| 21 | Cereri concurente pentru ultimul credit, debit unic, limitator separat pentru încercări | Tranzacții SQLite. Se rezervă creditul la deblocare, înainte de livrare. Previzualizarea folosește bugetul separat de scanare |
| 22 | IP-uri interzise, DNS, redirecționare și lipsa credentialelor în colectare | Resolver și transport simulate. Nu există binding autorizat cu control la conectare |
| 23 | Rezervare exclusivă pe etapă, reluare după întrerupere, cron fără pagină deschisă | Parțial. Nu a fost utilizată infrastructura reală Queues, exporturile sunt generate local |
| 24 | O singură încasare în registrul sintetic și document fiscal pending, acces valid | Oblio indisponibil. Fără emitere, transmitere sau dovadă de retry extern |
| 25 | Revizia veche este refuzată și comanda salvată păstrează suma | Parțial. SKU și prețuri fixe în cod, fără editor complet de prețuri noi în OS |
| 26 | Fără lead implicit, formular cu cerere explicită și deduplicare în handlerul nativ | Niciun email sau raport trimis |
| 27 | React afișează text inert, protecție CSV, descărcare PDF A4 locală și tipărire | Fără serviciu PDF extern. Verificarea manuală a fiecărei combinații de conținut rămâne deschisă |
| 28 | Oprire comenzi noi, păstrare documente, politică și host dezactivabile separat | Mod read-only verificat la rutare. Testul real de revenire rămâne înainte de ofertare |

## Integrări pentru preview

[Scenariile de activare](../../src/test/webmetry-activation.test.ts) folosesc schema completă SQLite, routerul Hono, handlerul Stripe nativ, criptarea AVYRON și deliverMail. Dincolo de aceste limite, HTTP, KV, identitatea, ceasul și expeditorul sunt simulate. Nu s-au colectat date de la terți. [Pașii externi și revenirea](OPERATIONS.md) cer verificări separate.

| Domeniu | Control local | Dovada necesară pentru etapa următoare |
| --- | --- | --- |
| Google | Proiect și browser, stare nereutilizabilă, refuzul unui scope mai larg, verificarea proprietății, Search Analytics, Inspection și deconectare | Client de test, consimțământ, URL-prefix HTTPS și răspunsuri pentru pagina respectivă |
| Bing | GetUserSites, respingerea unei proprietăți neverificate, GetPageStats și reînnoire incertă fără repetarea apelului | Aplicație și proprietate Bing verificate, flux OAuth complet prin portal |
| Stripe | Trei SKU-uri și oaspete, refuz în producție, sesiune reluată, sumă și metadate, refuzul evenimentului cu SKU greșit, fără acces acordat din redirect | Identitatea contului de test, webhook semnat de Stripe, retur din Checkout, reînnoire și rambursare în sandbox |
| Email | Acces plătit sau credit, corp text și HTML, destinatar permis, două preluări concurente și acceptare incertă fără retrimitere | Permisiune de expediere, domeniu și binding confirmate, primire în inbox și valorificare din alt browser |
| Panou și browser | Confidențialitatea callbackului, refuzul unei redirecționări străine, afișarea stărilor și contoarelor, indexare oprită în preview | Host și auth izolate, Turnstile, roluri și permisiuni de proiect reale |
| Colectare și monitorizare | Limitarea eșantionului, oprire la ultima conexiune revocată, Cost Guard și contractul de transport | Binding cu validarea IP la conectare, bugete aprobate, cron și coadă în mediu izolat |

### Test de integrare în Workers

Rulează `npm run test:webmetry:runtime` din rădăcină după instalarea dependențelor. [Scenariul nativ](../../scripts/test-webmetry-runtime.mjs) face parte și din `test:providers:runtime` în CI. Testează tranzacțiile și migrațiile în D1 local, criptarea în KV, o confirmare Stripe semnată cu secret efemer și repetată, consumul unui credit, două procesări ale aceleiași notificări și acceptarea unică de bindingul Email local. Pentru Google și Bing verifică redirecționări refuzate, autorizare, reutilizare refuzată, citire, deconectare și ștergerea grantului. Identitatea este sintetică. Traficul spre furnizori este interceptat în Miniflare.

Cu data de compatibilitate a proiectului, 2026-10-09, am reprodus refuzul opțiunii de redirect `error` și urmărirea implicită a unui 307 la Checkout. Cererile folosesc `manual` și refuză statusurile 3xx. [Comportamentul Request în Workers](https://developers.cloudflare.com/workers/runtime-apis/request/) explică diferența față de un test cu fetch înlocuit în Node. [Verificările remote și limitele de acces](OPERATIONS.md) sunt consemnate separat.

### Verificare locală după integrarea adaptoarelor

- 70 de teste trecute în 9 suite Webmetry, Compliance și Billing. Comanda a fost `npm test -- src/test/webmetry src/test/compliance src/test/billing --maxWorkers=1 --testTimeout=60000 --hookTimeout=60000` după build.
- Chromium pe buildul Worker a trecut 8 scenarii Webmetry și scenariul AVYRON OS cu stări simulate. Include 360, 390, 768, 1366 și 1920 px, ambele limbi, verificarea axe, raport A4, acces prin link, revocare, callback OAuth și conflict de revizie.
- Tipuri aplicație și Worker, Pages cu build static, Worker standalone, API și email dry-run, patch separat, audit SEO, controlul secretelor și audit D1 local cu 345 de tabele. Ultimele detalii ale panoului au fost verificate local pe Worker. Lint fără erori, cu patru avertismente React Refresh din componentele existente de logo. Inventarul ASVS global are în continuare 7 FAIL și 278 NOT_VERIFIED.
- Fără migrare remote, email, plată sau conectare de proprietăți reale. Rezultatele CI pentru commitul curent se urmăresc în [PR #274](https://github.com/Prometheus1833/avyrontech/pull/274).

## Capturi și măsurători

[Raport client cu date sintetice](client-ro.jpg) · [AVYRON OS cu valori ipotetice de cost](admin-ro.jpg). [Testul panoului](../../e2e/leads-services-config.spec.ts) înlocuiește răspunsurile de rețea local, parcurge secțiunile, verifică marja și simulează conflictul 409. Testul Worker separat verifică rolul și MFA.

| Lățime | RO | EN | Audit anterior |
| ---: | --- | --- | --- |
| 360 | [RO](webmetry-ro-360.jpg) | [EN](webmetry-en-360.jpg) | — |
| 390 | [RO](webmetry-ro-390.jpg) | [EN](webmetry-en-390.jpg) | [RO](old-ro-390.jpg) · [EN](old-en-390.jpg) |
| 768 | [RO](webmetry-ro-768.jpg) | [EN](webmetry-en-768.jpg) | — |
| 1366 | [RO](webmetry-ro-1366.jpg) | [EN](webmetry-en-1366.jpg) | [RO](old-ro-1366.jpg) · [EN](old-en-1366.jpg) |
| 1920 | [RO](webmetry-ro-1920.jpg) | [EN](webmetry-en-1920.jpg) | — |

Măsurători anterioare adăugării ghidurilor. Chromium local, trei contexte noi per combinație, același calculator, mișcare redusă, trafic extern blocat, înălțime 740 px pe mobil și 768 px pe desktop. LCP median citit prin PerformanceObserver. Serverul Vite a livrat auditul vechi și simulatorul loopback a livrat produsul. Diferența de server și variația încărcării locale limitează comparația. CLS maxim observat a fost 0 înainte și 0,00225 după. Fără date CrUX reale și fără extrapolare la utilizatori.

| Lățime și limbă | Înainte, ms | Webmetry, ms |
| --- | ---: | ---: |
| 390 RO | 420 | 100 |
| 390 EN | 392 | 100 |
| 1366 RO | 448 | 144 |
| 1366 EN | 492 | 148 |


## Progres P0 și P1 • revizia a doua

| Arie | Implementat și testat local | Simulat, indisponibil sau neactivat |
| --- | --- | --- |
| Flux comercial P0 | Scanare, explicații, rezumat, comandă, drept verificat, raport, retestare, istoric, PDF descărcabil și CSV. Control pe SKU, revizie, proprietar, preț și consimțământ. Revenire RO/EN în formularul Stripe nativ, stare în așteptare și reverificare limitată | Semnături și sesiuni sintetice. Nicio cerere reală de checkout pentru SKU-urile noi. Prețurile sunt fixe în cod. Validarea nominală Stripe, catalog, taxe și Oblio necesită mediu autorizat |
| Facturare | Plată unică, licență fără scadență, abonament cu perioadă achitată, reconciliere pentru perioadă lipsă pe comandă deja încasată. Reîncercarea după refund integral păstrează vechea comandă. Evidență separată de dispute și refund parțial | Intervenție necesară pentru dispute, eveniment de reînnoire lipsă fără comandă și schimbarea Anual → Lifetime. Anularea și metoda de plată depind de portalul nativ. Nicio emitere fiscală reală |
| Colectare și analiză | Analiză inertă, sitemapuri imbricate, adâncime și legături observate, entități JSON-LD, diferență de text HTML/DOM, indicii comerciale, dependențe și semnale pentru căutare. Verificări WCAG și hartă orientativă ISO | Eșantionul nu demonstrează că o pagină este orfană, indexată sau citată. Fără verdict juridic, certificare, test live cu browser extern sau trimitere de formulare |
| Cost și administrare | Nouă file OS, oprire per ofertă și sursă, reguli, revizii, jurnal, incidente comerciale, reînnoiri, rezervare nativă AVY Cost Guard, cache privat și blocarea repetării unui apel incert | Ipoteze de marjă locale. Costurile reale ale randării, stocării și furnizorilor nu sunt cunoscute. Transportul privat depinde de binding, de verificarea serviciului și de cote autorizate |
| Continuitate | Coada existentă, mesaj v1, stare durabilă, pauză, anulare, recuperare din cron, mod arhivă și păstrarea accesului istoric | Consumator testat local. Lipsesc confirmarea cu Queues real, TLS, Turnstile și sesiuni reale în cele două origini |
| Utilizare Pro P1 | Proiecte native, maximum 25 pagini HTML și trei aprofundate, comparații pe același proiect și origine, nume client persistent, cod separat, delegare revocabilă și monitorizare săptămânală pe o regulă per raport | Proprietăți și granturi sintetice. Alerta rămâne în istoric. Nicio notificare externă. Identitatea vizuală personalizată se limitează la denumire și prezentare fără marca Webmetry |
| Surse P1 | Contracte URL Inspection, Search Analytics, GetPageStats și portal Bing. Revocare în cont. Rezultatele private sunt excluse din rezumat și din raportul delegat | Serviciul OAuth și autorizarea proprietăților reale sunt neconectate. [Pași și limite](OPERATIONS.md) |
| P2 | Amânat conform mandatului | Widget, API extern, importuri avansate, backlinkuri, cuvinte-cheie și concurență |

## Verificările reviziei pentru examinare

- P0 include acces individual fără cont cu dovada inițială, registrul nativ și plata simulată, plus mesaj tranzacțional simulat pentru cont și oaspete. Teste pentru destinatar, cont neconfirmat, confirmare, idempotență, rezultat incert, cod de unică folosință, expirare, rambursare și recumpărare. Un rezultat incert nu provoacă încă o trimitere. Expedierea externă și livrarea în inbox nu au fost activate.
- Șapte ghiduri în două limbi. Testul verifică toate cele 16 destinații din sitemap, comutatorul de indexare, excluderea rutelor private, metadatele localizate și accesul cu tastatura. Butoanele tematice deschid ghiduri și nu pornesc o scanare. Pagina exemplu rămâne separată.
- 62 de teste distincte din cele opt suite Webmetry, Compliance și Billing au trecut local în execuții succesive. Prima execuție a fost întreruptă la crearea bazei temporare Compliance din lipsă de spațiu. Reluarea acestei suite a trecut împreună cu Webmetry. Versiunea finală a webmetry.test.ts a trecut toate cele 30 de verificări.
- Șapte scenarii Chromium trecute pe buildul Worker. Vizualizare în fereastră separată a raportului plătit fără cont și descărcare directă. Exemplul shop.example.org/product a produs un PDF A4 de o pagină pentru rezumat și trei pagini pentru raport. Ambele documente conțin marcajul de simulare și text în limba română.
- Tipuri, lint cu patru avertismente React Refresh preexistente, audit D1 local cu 342 tabele, control de secrete, patch de activare, build static prin Pages, Worker independent și API dry-run reușite. Ambele builduri includ 14 ghiduri și cele două pagini de intrare. Auditul SEO pe site-ul principal a raportat 137 de pagini indexabile, 199 publice noindex și 37 URL-uri strategice.
- [Meniu pe mobil](menu-ro.jpg) · [Ghid](guide-ro.jpg) · [Acces și export](delivery-ro.jpg) · [Subsol](footer-ro.jpg). Cele zece capturi ale paginii de intrare au fost regenerate în ambele limbi. Pentru condițiile de activare, vezi [operare](OPERATIONS.md).

## Verificări anterioare versiunii cu ghiduri și livrare

Pe primul commit, Verify AVYRON a trecut inclusiv browserul. Auditul dependențelor și două semnalări CodeQL au necesitat remedieri. Revizia a doua actualizează ambii arbori de dependențe, tratează punctele din expresia de test ca literale și păstrează în sessionStorage doar un termen numeric. Politica de siguranță a repository-ului și workflow-urile au rămas neschimbate.

- Instalări curate în ambele proiecte, npm audit fără vulnerabilități în ambele, typecheck aplicație și Worker. Lint fără erori. Patru avertismente React Refresh din componentele de logo. Avertismentul nou de dependențe React a fost corectat, iar verificarea fișierelor afectate a trecut.
- Audit D1 local cu 341 de tabele și integritate OK. Auditul intern de securitate are zero erori de script și zero secrete detectate. Inventarul ASVS global păstrează 7 FAIL și 278 NOT_VERIFIED.
- Build static prin build:pages, pachetul Pages și build:worker au trecut. Audit SEO cu 137 pagini indexabile, 199 publice noindex și 37 URL-uri strategice pe site-ul principal. Webmetry rămâne noindex în preview. Rollup raportează avertismente de dimensiune și directive în dependențe.
- Regresii locale în 11 suite de facturare, Stripe, raport istoric, catalog și Webmetry. 126/127 la prima rulare. Cazul ENOENT pentru dist/_wm/ro.wm a citit în timpul regenerării dist. După build au trecut împreună ambele suite Webmetry, 27/27, inclusiv acel caz, cu un singur worker și limite locale de 60 s. Rezultatele complete ale CI se urmăresc în PR.
- API dry-run, controlul tipurilor Wrangler, igiena secretelor și aplicabilitatea patchului au trecut. Nicio aplicare de patch sau migrare remote.
- Chromium local pe buildul Worker. Cinci teste Webmetry și un test de administrare reușite. Ambele capturi de raport client și panou au fost actualizate. Verificări de reîncărcare, dovadă HttpOnly, plată, titlu de client salvat, cod de acces separat, retragere, raport istoric, PDF A4 și CSV. Rularea din browser a folosit date sintetice și răspunsuri simulate pentru OS.
- Pe 8d35504b au trecut toate verificările GitHub. Vitest a raportat 1.714 trecute și 1 omis, Chromium a raportat 665 trecute, 3 omise și un caz de coș la 1440 px trecut la reîncercare. Controlul suplimentar la 390 px cu Lifetime, două eșantioane de câte 25 de URL-uri în același proiect, comparație și pornire/oprire monitorizare a trecut local.
- Am reprodus local suprapunerea notificării de produs duplicat peste „Mai multe” la 1440 px. Notificarea din catalogul de cont apare acum sus. Testul verifică geometria înainte să folosească butonul. Au trecut lint, typecheck:app, build:pages și câte două rulări Chromium pentru 320, 390 și 1440 px.
