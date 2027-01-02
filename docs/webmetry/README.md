# Webmetry • jurnal de implementare

Bază 3b44f82da57adb3b662ce303835cfa67b0bddeec. Pe 2 ianuarie 2027, GET public compliance/offer a întors 19900 și 3. Limitele interne curente nu sunt publice. PR #273 atinge SEO separat. Nu schimbați 0134 sau canonicalele în etapa de test.

## Contractele identificate înaintea migrării

- Identitate prin cfAuth, cookie host-only API, JWT în memorie, middleware de rol și MFA. Proiectul aparține registrului projects și granturilor native. Nu deducem o apartenență din URL.
- compliance_reports păstrează documentele istorice și receipt_hash. Un raport nou are instantaneu, stare și versiune proprii. Un ID nu autorizează accesul.
- commerce_orders, billing_order_fulfillments, checkout_receipts, billing_subscriptions și financial_revenues rămân sursele financiare. Reconciliere exclusiv billing_reconcile. Oferta nouă nu recalculează liniile istorice. Documentele companiei și mailerul nu sunt destinații de test.
- ASYNC_JOBS și cronul existent pot relua lucrările din D1. Rate limiting la edge și în D1. Nu există binding pentru transport izolat cu control al IP la conectare. Browser, rețea necontrolată, AI plătit și trimiteri externe oprite.
- Ramura `codex/webmetry-2027-01-02` este pentru examinare. [Matricea celor 28 de scenarii](TESTS.md) distinge simularea de rezultatul în producție.

## Examinare locală

Cu Node 24, rulează `npm ci`, `npm run install:api`, `npm run build` și `npm run webmetry:preview`. Deschide [RO](http://127.0.0.1:4611/) sau [EN](http://127.0.0.1:4611/en). Folosește `https://shop.example.org/` urmat de `/product` sau `https://service.example.org/` urmat de `/contact`. Pentru o legătură ruptă alege `/delivery`. Revino în raport, alege contul de test, apoi plata simulată. Pentru Pro, confirmă separat deblocarea cu un credit. Proiectul alice are proprietatea de magazin verificată doar în baza sintetică. În exemplul de servicii, verificarea proprietății lipsește intenționat.

Preview-ul ascultă exclusiv pe loopback. Este o demonstrație pentru o singură persoană, cu identitate injectată pentru test. Procesează HTML generat local, răspunsuri PSI simulate și evenimente semnate cu chei temporare, pe SQLite în memorie cu toate migrările. Oprirea procesului elimină baza de test. Fără date private sau autentificări reale aici. Ecranele din produs marchează datele de test. Exemplul editorial din pagină nu pornește un job.

### Raport cu acces individual

Pentru o comandă fără cont, deschide un rezumat eligibil și alege „Continuă fără cont”. Folosește Alex Test și alex@example.test. După plata simulată, verifică butoanele pentru PDF, CSV și email. Deschide linkul din mesaj într-o fereastră privată în termen de 24 de ore. Reîncărcarea în aceeași filă folosește sesiunea obținută. Linkul nu se poate valorifica din nou. Pentru contul de test, deschide Cont → Rapoartele mele. La Pro, emailul se generează la deblocarea cu un credit. Nu expediază mesaje în exterior.

### Ghiduri și identitate

Cele șapte subiecte deschid explicații bilingve independente de scanare și de starea raportului. Fiecare explicație indică sursa și pagina permanentă. Pagina principală și ghidurile au canonical propriu, alternative reciproce, date structurate și imagini de distribuire localizate. Sitemapul Webmetry cuprinde 16 URL-uri. Indexarea rămâne oprită. Pagini și capturi pentru examinare într-un [exemplu de ghid](guide-ro.jpg), [meniul mobil](menu-ro.jpg), [livrarea raportului](delivery-ro.jpg) și [subsol](footer-ro.jpg).

Marca W folosește geometrie vectorială în Brand.tsx, cu animație dezactivabilă prin preferința de mișcare redusă. Pentru fișiere transparente 3840 × 3360 și 7680 × 6720, setează WEBMETRY_BRAND_DIR la un director local în afara public/ și rulează node scripts/build-webmetry.mjs după build. Interfața folosește SVG. Modulul PDF se încarcă la cerere.

## Suprafețe și comenzi

| Loc | Control și efect |
| --- | --- |
| `src/shared/webmetry.ts` și `webmetryRules.ts` | Host, limbi, rute, SKU, bani, reguli, severități, comparație și export. 25 lei pentru o versiune, 99 lei/an cu acord explicit, 199 lei Lifetime. Același Pro cu durate diferite. |
| `src/features/webmetry/`, `scripts/build-webmetry.mjs` | Prerandare RO și EN, formular fără cont, explicații, demonstrație, rezumat, raport, dovezi, descărcare PDF A4, print și CSV. Numele organizației este salvat pe raport. Copia delegată păstrează numele ales la emitere. |
| `webmetry.avyron.ro` | Doar /, /en, cele 14 ghiduri în /ghiduri/ și /en/guides/, resursele /_wm, robots.txt, sitemap.xml, rutele private /report/:id, /legacy/:id, /projects, /share/:id și variantele /en. API strict pe aceeași origine. Identificatorul din link nu oferă acces. Codul pentru client se comunică separat și se schimbă o singură dată. Revocarea se verifică inclusiv la export. |
| `avyron.ro`, `www`, `app`, `api`, hosturi demonstrative | Vechiul audit și comenzile rămân pe traseele native. Prima revendicare se face pe originea care păstrează dovada în sessionStorage. Un raport revendicat se citește prin API-ul de cont existent. Cookie-ul de reîmprospătare rămâne pe hostul API. Sunt permise din Webmetry exclusiv refresh și logout prin POST la api.avyron.ro, după activare. |
| `/intern/servicii?service=audit` | Panoul Webmetry în ComplianceSettings, cu autentificare, rol platformă și politica MFA nativă. Prezentare, Pipeline, Reguli, Pachete și abonamente, Furnizori, Costuri și limite, Rapoarte și suport, Conținut și distribuție, Istoric. Prețul istoric și întrerupătorul de urgență rămân în panoul vechi. |
| Comutatoare D1 | Motor, scanări anonime, comenzi de test, activări Pro, eșantion extins, distribuire privată, măsurători externe și monitorizare. Toate pornesc oprite. Plafonul pe cont, eșantionul și paralelismul au maxime de 4, 25 și 3. Editare cu motiv și revizie. Conflictul dă 409. Restaurarea creează revizie. |
| Cont și administrare | Istoric de cont, proiecte permise de ACL, acces în Comenzi, retestare, comparație și monitorizare săptămânală pentru proprietăți confirmate. Ultimele 100 de execuții și 200 de poziții de jurnal sunt o fereastră operațională. Pauză, reluare, anulare, retry și revocare limitate de stare. |
| Worker API | `/api/public/compliance/v2`, `/api/compliance/account/v2`, `/api/admin/compliance/webmetry`. Contracte în `cloudflare/workers/api/src/webmetry`. Motorul lucrează cu etape D1, rezervare exclusivă cu expirare și reluare în cronul existent. Nu creează coadă sau cron separat. |
| `0138_webmetry.sql` | Tabele noi pentru configurații, execuții, jurnal, legături comerciale, perioade, consum, delegări și proprietăți. Fără conversie pe bază de sumă și fără rescrierea rapoartelor anterioare. Dovada anonimă expiră la 24 h. Curățare periodică a rapoartelor anonime expirate. |
| `0139_webmetry_operations.sql` | Rezervări per operațiune, rezultate private cu expirare, conexiuni revocabile prin referință opacă și incidente comerciale. Fără secret OAuth în D1. |
| `0140_webmetry_delivery.sql` | Registru de livrare, expirare și invalidare la rambursarea raportului. Stochează doar amprentele linkului și sesiunii. Adresa rămâne în profilul nativ. |
| `0141_webmetry_activation.sql` | Stare OAuth de unică folosință, rezervare pentru reînnoire și intenții de email legate de comanda exactă. În total 15 tabele aditive în 0138–0141. |
| Cont → Rapoartele mele → Google Search Console și Bing Webmaster Tools | Pentru Pro, proiect permis și proprietate HTTPS verificată. Conectarea folosește un client OAuth distinct pentru fiecare furnizor. Se poate opri citirea din cont. |
| AVYRON OS → Furnizori → Pregătire pentru test izolat | Cerințe de mediu pentru Google, Bing, Stripe și email, conexiuni neexpirate, mesaje în așteptare și stări ale livrării. Contoarele sunt locale. Verifică separat politica, transportul și cotele. |

[Contractele de operare și revenire](OPERATIONS.md) descriu arhiva, accesul la date, autorizarea, cotele și operațiunile care rămân blocate.

### Costuri pentru decizia comercială

În „Costuri și limite” se pot completa ipoteze locale. Cost total estimat = numărul de rapoarte × suma costurilor medii alocate pentru scanări gratuite, reîncercări, retestări, randare, stocare, suport și furnizori + taxa unică de încasare. Marja înainte de taxe = 199 lei minus costul total. Costurile și marja reale sunt necunoscute. Citirile din probe sintetice nu se facturează și nu calibrează bugetul de producție.

| Rapoarte pe lună | 1 an, brut lei/raport | 3 ani | 5 ani |
| ---: | ---: | ---: | ---: |
| 1 | 16,58 | 5,53 | 3,32 |
| 4 | 4,15 | 1,38 | 0,83 |
| 10 | 1,66 | 0,55 | 0,33 |

Pilotul este de 4 rapoarte pe lună calendaristică UTC per cont, împărțite între proiecte. Revederea, traducerea, PDF, CSV și reluarea nu debitează. Retestările asociate folosesc zero credite în pilot. Se măsoară separat. Scenariul cu 10 este o analiză de sensibilitate. De aprobat înainte de ofertare sunt numărul de credite, fereastra de resetare, prețul retestărilor și al monitorizării, costul furnizorilor, retenția, perioadele acoperite, anulările, disputele, rambursările parțiale și trecerea de la Anual la Lifetime. Nicio promisiune de consum nelimitat.


## Activare ulterioară, cu aprobare explicită

Acest PR nu aplică niciun pas de mai jos. Începe cu o bază izolată și utilizatori sintetici. Orice publicare, inclusiv Worker, domeniu, DNS, widget, conexiune, cheie, migrare remote, serviciu plătit sau emitere, se aprobă distinct. Folosește fluxul GitHub și release-ul documentat al Workerului `avyrontech` din rădăcină.

1. Salvează și verifică o copie recuperabilă. Confirmă că 0138, 0139, 0140 și 0141 sunt încă libere înainte de integrare și rulează numai migrările aditive pe baza aprobată. Verifică integritatea, FK și că prima politică este oprită. Pentru revenire păstrează tabelele.
2. Verifică `git apply --check docs/webmetry/activation.patch`. [Patchul separat](activation.patch) propune un singur custom domain în configurația principală, cu toate comutatoarele false și run_worker_first păstrat. Nu îl aplica automat. După aprobare verifică TLS, hostul exact, ASSETS și lipsa fallback-ului pe rute străine. La revenire păstrează interfața actuală AVYRON.
3. Nu adăuga subdomeniul la lista globală de origini. Verifică excepția restrânsă de refresh/logout. Include hostname-ul exact în widgetul aprobat și în TURNSTILE_ALLOWED_HOSTNAMES. Verifică VITE_TURNSTILE_SITE_KEY, TURNSTILE_SECRET, compliance-scan și contact-demo. Dezactivarea motorului oprește admiterea.
4. Numai într-un mediu aprobat și izolat, verifică WEBMETRY_UI, autentificare, doi utilizatori, roluri, MFA, preflight, expirare, revenirea din login, revendicarea veche și exporturile. Verifică serviciul extern din spatele adaptorului cu rezoluție verificată, IP fixat la conectare, TLS pentru numele original, fără proxy liber sau cookie-uri, validare la fiecare redirect și limitare de volum. Verifică-l împotriva testelor probe.ts înainte de conectare. Fără binding și versiune compatibilă, isolatedTransport oprește admiterea.
5. Conectează exclusiv sandboxul de plată aprobat la checkoutul canonic. Acum ambele intrări în Checkout live sunt închise pentru SKU-urile noi. Verifică versiunea reală Stripe, metadata abonamentului, cantitate, perioadă, preț anual, moneda și semnătura. Contractul local pentru invoice.paid solicită parent.subscription_details.metadata cu sku, order_id și user_id, o singură linie cu interval anual și perioadă. Datele incomplete opresc acordarea. Verifică revenirea din Checkout și reconcilierea cu furnizorul, inclusiv evenimente lipsă, reordonări, anulări, rambursări și indisponibilitatea Oblio. Păstrează reconcilierea nativă la oprirea vânzărilor.
6. Confirmă limitele de consum, retenția, conturile de plată, catalogul, fiscalitatea și separarea plăților de drepturi. Activează treptat motorul, apoi fiecare modul aprobat. Pentru PSI și CrUX validează cheile, cotele, costul și răspunsurile pentru fiecare dispozitiv. Pentru GSC trebuie un grant revocabil webmasters.readonly și verificarea proprietății exacte pe fiecare proiect. Pentru Bing, verifică GetPageStats și păstrează portalul pentru funcțiile fără API. Nu presupune acces API la vizibilitatea AI. Nu activa servicii cu costuri înainte de măsurarea bugetului. Oprirea trebuie să lase citirea și reconcilierea funcționale.
7. Testează toate linkurile istorice RO/EN de pe originile inițiale. Nu transfera dovada anonimă între domenii. Confirmă în Comenzi deschiderea exactă a raportului achitat. Păstrează excepțiile pentru report, order, checkout și servicePreview.
8. Numai după aprobarea finală aliniază catalogul, CTA, sitemapurile, canonical și legăturile interne către hostul nou. WEBMETRY_REDIRECT și WEBMETRY_INDEX sunt independente. Fă un test fără cache înainte de 301. Verifică versiunile RO și EN, /en/, robots, metadatele și absența URL-urilor private. Nu trimite automat la indexare.

**Revenire.** Oprește întâi vânzările sau doar modulul afectat din panou. Oprește redirecționarea, revino la linkurile vechi și oprește indexarea. O revizie anterioară se restaurează ca revizie nouă. Nu șterge date, comenzi, drepturi sau evenimente. Până la prima vânzare se poate opri WEBMETRY_UI. După vânzări, oprirea completă a hostului ar bloca vizualizatorul. Înaintea unei astfel de reveniri este obligatoriu un traseu de citire alternativ pentru rapoartele noi, verificat cu un titular real autorizat. Păstrează vizualizatorul și procesarea plăților până atunci.

## Repere tehnice pentru revizuire

- [PSI](https://developers.google.com/speed/docs/insights/v5/get-started), [CrUX](https://developer.chrome.com/docs/crux/api), [Core Web Vitals](https://web.dev/articles/vitals), [URL Inspection](https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect), [limite](https://developers.google.com/webmaster-tools/limits), [Bing Webmaster](https://learn.microsoft.com/en-us/bingwebmaster/).
- [Versiuni localizate](https://developers.google.com/search/docs/specialty/international/localized-versions), [politici Google](https://developers.google.com/search/docs/essentials/spam-policies), [evaluare WAI](https://www.w3.org/WAI/test-evaluate/tools/), [ISO 25010](https://www.iso.org/standard/25010).
- [D1](https://developers.cloudflare.com/d1/worker-api/d1-database/), [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), [Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [Queues](https://developers.cloudflare.com/queues/reference/delivery-guarantees/), [Browser Run](https://developers.cloudflare.com/browser-run/pricing/).
- [Stripe Checkout](https://docs.stripe.com/checkout/fulfillment), [abonamente](https://docs.stripe.com/billing/subscriptions/webhooks), [webhookuri](https://docs.stripe.com/webhooks), [prețuri](https://docs.stripe.com/products-prices/manage-prices).
- [sessionStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/sessionStorage), [cookie-uri](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie), [CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html), [SSRF](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html).
