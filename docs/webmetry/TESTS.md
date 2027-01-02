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
| 9 | Comandă logică unică, semnătură, evenimente duplicate, lipsa confirmării și refuzul datelor incompatibile | Parțial. Mai trebuie matricea completă de reordonare și reconcilierea cu furnizorul |
| 10 | Rambursarea licenței păstrează raportul individual, combinația de planuri active e blocată | Parțial. Rambursarea parțială, disputele și upgrade-ul comercial necesită politică și execuție suplimentară |
| 11 | Middleware real de cont, rol, MFA, conflict 409, istoric, revizie și restaurare | D1 emulat prin SQLite și sesiuni sintetice |
| 12 | Pauză, reluare la etapa salvată, anulare și oprirea monitorizării înainte de colectare | Fără costuri reale |
| 13 | Proiect permis/refuzat, 25 de URL-uri, cod unic, revocare și expirare | Export privat, absența mărcii și a datelor altui proiect, contrast și revocare verificate în Chromium pe date sintetice |
| 14 | Schimbare RO/EN, RON, aceleași date, fără debit suplimentar | Checkout simulat |
| 15 | Rute publice și private, canonical, sitemap separat și noindex în preview | Indexare și linkuri comerciale neactivate |
| 16 | Comparație de dovezi, modificări pe pagini, necunoscut când acoperirea lipsește | Colectarea repetă paginile selectate. Regula aleasă filtrează comparația |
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
| 27 | React afișează text inert, protecție CSV, print A4 din browser | Fără serviciu PDF extern. Verificarea manuală a fiecărei combinații de conținut rămâne deschisă |
| 28 | Oprire comenzi noi, păstrare documente, politică și host dezactivabile separat | Parțial. Înainte de vânzări trebuie testat accesul alternativ după dezactivarea întregii interfețe |

## Capturi și măsurători

[Raport client cu date sintetice](client-ro.jpg) · [AVYRON OS cu valori ipotetice de cost](admin-ro.jpg). [Testul panoului](../../e2e/leads-services-config.spec.ts) înlocuiește răspunsurile de rețea local, parcurge secțiunile, verifică marja și simulează conflictul 409. Testul Worker separat verifică rolul și MFA.

| Lățime | RO | EN | Audit anterior |
| ---: | --- | --- | --- |
| 360 | [RO](webmetry-ro-360.jpg) | [EN](webmetry-en-360.jpg) | — |
| 390 | [RO](webmetry-ro-390.jpg) | [EN](webmetry-en-390.jpg) | [RO](old-ro-390.jpg) · [EN](old-en-390.jpg) |
| 768 | [RO](webmetry-ro-768.jpg) | [EN](webmetry-en-768.jpg) | — |
| 1366 | [RO](webmetry-ro-1366.jpg) | [EN](webmetry-en-1366.jpg) | [RO](old-ro-1366.jpg) · [EN](old-en-1366.jpg) |
| 1920 | [RO](webmetry-ro-1920.jpg) | [EN](webmetry-en-1920.jpg) | — |

Chromium local, trei contexte noi per combinație, același calculator, mișcare redusă, trafic extern blocat, înălțime 740 px pe mobil și 768 px pe desktop. LCP median citit prin PerformanceObserver. Serverul Vite a livrat auditul vechi și simulatorul loopback a livrat produsul. Diferența de server și variația încărcării locale limitează comparația. CLS maxim observat a fost 0 înainte și 0,00225 după. Fără date CrUX reale și fără extrapolare la utilizatori.

| Lățime și limbă | Înainte, ms | Webmetry, ms |
| --- | ---: | ---: |
| 390 RO | 420 | 100 |
| 390 EN | 392 | 100 |
| 1366 RO | 448 | 144 |
| 1366 EN | 492 | 148 |


## Elemente rămase pentru implementare și validare

**P0**. Sunt exercitabile local scanarea, explicațiile, rezumatul, comanda simulată, acordarea accesului, raportul, exporturile, retestarea și istoricul. Parserul inspectează HTML inițial și traseul între paginile din eșantion. Verificările manuale WCAG și ISO sunt îndrumări. Nu există certificare, test de tranzacție reală, verdict juridic sau garanție de indexare.

- Înainte de trafic extern trebuie implementate și validate transportul izolat, costul la conectare și randare, rezerva pe buget global, integrarea cu AVY Cost Guard, cache-ul privat per dispozitiv și fereastră, rapoartele de cost reale și protecția împotriva reluării unui apel extern deja facturat înainte de o cădere.
- Rămân de extins analiza sitemapurilor și a adâncimii, comparația dintre sursa inițială și pagina randată, analiza avansată a vocabularului, dependențelor, legăturilor, conținutului comercial și referințelor AI. Afirmațiile din raport se limitează la semnalele găsite în paginile efectiv citite. Nu există verificare live în motoare de căutare.
- De închis înainte de ofertare sunt Checkout test autorizat cu revenire în limba inițială, sincronizarea catalogului și a prețurilor în toate suprafețele, recuperarea unei comenzi abandonate sau rambursate, reconcilierea automată a facturilor lipsă, stările disputei și anularea self-service. Evenimentele de analytics sunt pregătite local cu consimțământ. Nu este activată măsurarea conversiilor sau trimiterea GA4, inclusiv deduplicarea de venit între sesiuni.
- Cele nouă secțiuni OS acoperă controalele implementate. Mai sunt necesare verificarea cu o sesiune externă autorizată în OS, gestiunea completă a pachetelor și surselor, configurarea detaliată per modul, incidente, retenție și accesul alternativ la rapoarte în timpul rollbackului complet.

**P1**. Eșantionul de 25 folosește linkuri HTML. Numai selecția de până la trei primește măsurători aprofundate. Proiectele și rolurile provin din AVYRON. Monitorizarea din cron verifică din nou proprietatea, permisiunea și dreptul inclusiv după programare. Alerta este locală în istoric. Mai sunt necesare conexiuni autorizate cu revocare și rotație, acces GSC/Bing de la proprietar, configurarea completă a identității agenției, comparația liberă între versiuni independente și validarea livrării alertelor. Nu se trimit notificări externe.

**P2**. Widget pentru agenții, API extern, importuri avansate, cuvinte-cheie, backlinkuri și concurență rămân în plan după măsurarea costurilor.

## Rezultatele verificărilor locale

- Instalare cu `npm ci` și `npm run install:api`. npm a raportat 14 vulnerabilități în arborele instalat, 8 moderate și 6 ridicate. Nu am rulat actualizări forțate.
- `npm run typecheck` și verificările pe componente după ultimele modificări au trecut. Calculatorul folosește indexarea compatibilă cu ținta TypeScript din proiect. `npm run lint` a trecut cu patru avertismente React Refresh în modulele de logo. Verificarea suplimentară a fișierelor modificate a trecut.
- `npm run build`, `build:pages`, `build:worker` și `build:api` au produs pachetele locale. Pages și Worker au folosit o copie izolată a surselor de build pentru a păstra HTML-ul static citit de Vitest. Etapa de API a rulat numai în dry-run. Auditul SEO a raportat 137 de pagini indexabile, 199 publice noindex și 37 de URL-uri strategice pe site-ul principal. Sitemapul Webmetry are doar / și /en. HTML-ul de preview nu se indexează. Buildurile au raportat avertismente Vite/Rollup privind modulele și dimensiunea unor pachete.
- `audit:d1` a confirmat integritatea locală, 338 de tabele. `audit:security` și verificarea igienei secretelor nu au raportat erori de script sau secrete. Inventarul ASVS global include încă 7 FAIL și 278 NOT_VERIFIED. Nu reprezintă o atestare de securitate.
- `npm test -- --maxWorkers=3` după build a raportat 1.669 trecute, 36 eșuate și 2 omise. Dintre eșecuri, 34 au depășit timpul pe sistemul încărcat. Două teste de factură anuală au rulat în timpul schimbării adaptorului. Am reluat cazurile eșuate separat, cu un singur worker și limite locale de 60 s pentru test și hook. Au trecut 35 + 1. Configurația proiectului nu a fost relaxată. Cele două suite dedicate Webmetry au trecut împreună, 20/20, inclusiv testul adăugat ulterior la intrarea Worker.
- În Chromium au trecut cinci cazuri Webmetry, un caz de audit anterior și un caz de administrare. Două fluxuri de export au trecut din nou după corecția de contrast pentru client. Testul OS a folosit frontendul din buildul Worker și răspunsuri de rețea simulate. Au fost inspectate tastatura, focusul, reducerea mișcării, reflow, axe pentru probleme grave sau critice și contrastul în raportul client. PDF prin print A4 în Chromium și CSV fără formule. Nu s-au rulat toate suitele Playwright ale platformei sau teste pe dispozitive fizice.
- Au trecut separat și cele două teste omise inițial, după generarea dist/_worker.js și activarea locală AVYRON_BENCH_PUBLIC_LIMITS=1 pe trafic sintetic. Rezultatele cumulate acoperă cele 1.707 teste inițiale și testul suplimentar al intrării Worker. Nu există o singură rulare completă verde pe ultimul commit.
