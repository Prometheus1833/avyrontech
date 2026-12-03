# AVY Studio — plan și matrice de implementare

30 noiembrie 2026. Bază verificată în GitHub: main la 56783d6f. Specificația celor 29 de categorii, 44 de concepte, șapte module, adrese propuse și criterii de acceptanță se află în [Product Specifications](./PRODUCT_SPECIFICATIONS.md). Ordinea de mai jos urmărește dependențele. O adresă propusă devine publică după verificarea produsului respectiv.

### Actualizare din 4 decembrie 2026

Configuratoarele sunt prima secțiune de lucru pentru cele 16 servicii publice. Serviciile asistate pot păstra versiuni private ale configurației. AVYRON OS distinge solicitările de configurare de cererile de tipar și păstrează reviziile specificațiilor furnizorilor. Registrul de calificare D1 0132 documentează separat furnizorul, divizia, serviciul și revizia variantei. Albumele editoriale acceptă fotografii proprii cu export offline în HTML și EPUB. Detaliile și pașii de acceptare sunt în [Livrare digitală](./DIGITAL_DELIVERY.md) și [Producție fizică](./PHYSICAL_FULFILLMENT.md).

| Fază | Componente de reutilizat | Stare și criteriu de ieșire |
|---|---|---|
| 0. Inventar și indexare | src/seo/publicRoutes.ts, scripts/prerender.mjs, audit-seo, routerul Pages/Worker, Search Console | IMPROVE. Corectează adresa serviciului, clasifică vechiul catalog și verifică HTML, linkuri și sitemap în ambele limbi. |
| 1. Fundație | Contul AVYRON, Client Portal, codurile comerciale, Supabase complementar | EXTEND / CREATE. Identitate comună, separare pe client, teste între doi clienți, limite și ștergere. Document Center Clients are propriile tabele și fișiere. |
| 2. Comerț | produseCheckoutV2, tabelele D1, Stripe și comenzile existente | EXTEND. Registru credite, rezervare/consum/eliberare, rambursare și reconciliere idempotentă. Teste în mediu de test înainte de activare. |
| 3. Platformă și OS | Hero, UserMenu, Footer, serviciile logo, editorul și contul clientului | EXTEND. Acces public RO/EN, rute proprii, administrare pe produs, istoric și legături existente verificate. |
| 4. Design și identitate vizuală | Motorul Logo Studio, unelte vizuale și exporturi | EXTEND. Opt categorii. Pentru prima categorie verifică generare, salvare, versiuni, export real și drepturi de acces. |
| 5. Passport | Workspace, Document Center Clients, Smart Link | CREATE. Șapte categorii. Validează separarea informațiilor private de cele publicate prin QR. |
| 6. Memories & Creative | Proiecte, colaboratori, media, cote | CREATE. Șase categorii. Verifică accesul pe invitație, revocarea și exporturile. |
| 7. Business Tools | Rezervări, aprobări, notificări, formulare | CREATE / EXTEND. Opt categorii. Verifică fluxul complet și efectele operațiunilor concurente. |
| 8. Extindere comercială | Parteneri, AI Core, cost guard, Brand Kit, Smart Packs și AVY Connect | EXTEND. Fiecare furnizor, cost, integrare și parteneriat necesită dovezi de funcționare. |
| 9. Lansare etapizată | Build static, Pages, Worker, teste, review GitHub și GSC | VERIFY. După publicarea autorizată, verifică răspunsurile reale și rezultatele recrawl pe cohorta publică. |

Arhiva de familie și cartea de povești păstrează în aceeași copie privată membrii, părinții declarați, fotografiile și conținutul editorial. Legăturile circulare, duplicate și referințele orfane sunt respinse. Generațiile derivă numai din relațiile introduse. Edițiile HTML și EPUB includ arborele. O carte nouă poate importa arborele, fotografiile și poveștile din arhivă. În Workspace → Fișiere private → Invitații pentru albume, proprietarul acordă citirea unei versiuni unui cont identificat prin codul său. Accesul expiră după 7 zile și poate fi retras separat pentru fiecare dintre cei cel mult 8 cititori pe versiune. Copiile descărcate rămân la destinatar. Permisiunea se aplică numai descărcării autentificate a obiectului. Migrarea Supabase 20261203232737_album_readers.sql trebuie aplicată înaintea interfeței. Testul PostgreSQL acoperă proprietarul, colaboratorul, al treilea cont, emitentul, expirarea și revocarea. Editarea simultană și reconcilierea contribuțiilor rămân deschise. [Operații Storage și politici de acces](https://supabase.com/docs/guides/storage/schema/helper-functions)

## Proprietatea datelor și verificarea integrărilor

| Domeniu | Referință în repository | Decizie |
|---|---|---|
| Identitate și roluri | hooks/useAuth, workers/api, AVYRON_OS_PRODUCT_MODEL | EXISTING. Reutilizează sesiunile existente inclusiv în Workspace. |
| Documente staff și clienți contractuali | API documente, D1, Document Center intern | EXISTING. Izolează dezvoltarea nouă de aceste date. |
| Spațiu și fișiere noi ale utilizatorilor | OPTIONAL_CONNECTORS_SUPABASE_GOOGLE_DRIVE | CREATE / VERIFY. PostgreSQL și Storage privat cu cote și permisiuni pe obiect. Integrarea opțională existentă nu validează acest flux. |
| Vechiul catalog | features/produse, migrations/0032–0034, ProduseAvyron | EXISTING. Păstrează SKU, licențe, acces direct și achiziții. Vizibilitatea în pagină și indexarea sunt decizii independente de drepturile comerciale. |
| Plăți, sold, activări | PAYMENTS_BILLING_ARCHITECTURE, CLIENT_LOGO_PAID_PRODUCTS | EXTEND. Păstrează fluxurile actuale, verifică separat creditele și drepturile Studio. |
| AI, ateliere și costuri | AVY_SKILLS, AI Core, AVYRON_OS_ARCHITECTURE | EXTEND / VERIFY. Modelele se validează pentru fiecare operație și cotă înainte de activare. |

## Prima unitate și urmărire

În proprietatea de domeniu au fost examinate motivele, URL-urile exemplu și sitemapurile. Raportul include subdomeniile. Separă paginile comerciale, articolele, paginile duplicate, resursele tehnice și catalogul pentru dezvoltatori. Pentru URL-urile descoperite, inspectează URL-ul canonic și ultimul crawl înainte de a modifica pagina. Exemplele Mara Design și Dulce Dor se deschid în browser. Revalidează statusul HTTP și data ultimului crawl înainte de a interveni. Prima fază funcțională nu certifică disponibilitatea comercială a celor 29 de categorii.

Surse Google: [actualizarea din noiembrie](https://status.search.google.com/incidents/WLxcJyC6jMWMfryxsKMc), [anunțul din 24 noiembrie](https://status.search.google.com/incidents/AXrqxXXdtSjj3672ux7X), [cerințe pentru funcții generative](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide).

Următoarea unitate tehnică: verificarea identității Cloudflare → Supabase în mediul de test, permisiuni pentru fișierele noi din Workspace și demonstrarea unui flux de salvare–redeschidere–export cu doi clienți izolați. Următoarea verificare SEO în producție depinde de publicarea autorizată și de recrawl.

## Unitatea 1 · implementată pe branch

- Registrul tipizat din `src/features/avyStudio/registry.ts` conține 8 + 7 + 6 + 8 categorii cu denumiri RO/EN și stadiu. Catalogul intern AVYRON OS permite consultarea acestora pe divizii. Doar atelierele Logo existente sunt legate de noul hub.
- Rutele `/studio` și `/en/studio` refolosesc cele două ateliere Logo, cu acces din Hero, meniul de cont și subsol. Proiectele, drepturile și plățile istorice folosesc implementările existente.
- În catalogul de 87 de fișe sunt 11 unelte autonome și două produse de identitate. Cele 74 de resurse de dezvoltare sunt scoase din lista și căutarea principală. Accesul direct, codurile, colecțiile utilizatorilor și comenzile pot fi folosite în continuare. Catalogul are o selecție SEO separată. Cele trei exemple de portofoliu primesc noindex atât în HTML, cât și la nivel HTTP. Adresa scurtă a site-ului de prezentare primește un redirect 301.
- Primele două migrări din `integrations/avy-studio/supabase/migrations` definesc spațiul personal, Brand Kit și documentele text ale clientului. Izolarea se bazează pe rol, emitent verificat și proprietar. Versiunile împiedică suprascrierea atunci când aplicația trimite revizia așteptată. Nu există migrare din D1.
- Destinația aprobată pentru Workspace și Document Center Clients este [AVY Studio](https://supabase.com/dashboard/project/rwfnnjftbcykcapymvbu), în organizația AVYRON Tech (`vkubtyzwjyvzsretmldp`), pe contul AvyronTech. Proiectul Free a fost creat cu RLS automat pe tabele noi și fără acordarea automată a accesului API. Verifică referința înainte de fiecare operație. În acest proiect, testul SQL cu două identități sintetice a verificat citirea, scrierea, revizia, emitentul și accesul anonim. PostgreSQL a returnat `PASS isolation and rollback` după verificarea eliminării celor trei tabele. Testul anterior pe proiectul AVYRON din altă organizație a fost de asemenea anulat.
- Sesiunea curentă AVYRON este verificată pe server în Cloudflare. Pentru acces Data API cu RLS trebuie implementat și validat emitentul dedicat și stabilită încrederea în Supabase. Politicile au fost verificate la nivel de rol și claims în PostgreSQL. Testul nu simulează autentificarea HTTP a clientului. Nu trimite tokenul de sesiune intern sau cheia lui către Supabase. [Custom OIDC](https://supabase.com/docs/guides/auth/third-party/custom-oidc)
- Stocarea binară, transferul TUS, invitațiile, auditarea, creditele și vânzarea produselor Studio noi rămân de implementat. Pentru Storage, rezervă cota înainte de upload, verifică obiectul și dimensiunea la finalizare, apoi gestionează întreruperile și expirarea rezervărilor. Păstrează bucketul privat și folosește identități cu drepturi minime.

## Unitatea 2 · fișiere private și cote

Migrarea SQL pregătește rezervări pe proprietar și pe cerere pentru bucketul privat `avy-studio-clients`. Administratorul stabilește capacitatea disponibilă după verificarea consumului real al organizației. Lipsa bugetului, a limitei per obiect sau a tipurilor MIME autorizate blochează rezervarea. Capacitatea rezervată rămâne egală cu limita per obiect până la verificarea dimensiunii raportate de Storage. Politicile acceptă încărcarea standard cu identitatea AVYRON și aceeași cheie opacă. Fereastra inițială pentru încărcare este de 15 minute. Înregistrările expirate se reconciliază la apelul de sincronizare. Automatizarea curățării și ștergerea integrală a unui Workspace cu istoric de fișiere trebuie finalizate înainte de lansare.

Testul PostgreSQL cu metadate Storage simulate acoperă separarea a doi clienți, retry, cote per Workspace și proiect, diferențe de dimensiune, acces anonim, emitent, ștergere și expirare. Testul pentru bucket și transferul de fișiere prin HTTP cu identități AVYRON reale rămân de executat după configurarea emitentului. TUS și semnarea uploadurilor necesită verificări distincte. [Supabase Storage: autorizare și expirare](https://supabase.com/docs/guides/storage/uploads/faq)

## Document Center Clients · istoric privat de versiuni

La 30 noiembrie, sesiunea Safari locală AvyronTech a confirmat organizația AVYRON Tech, proiectul `rwfnnjftbcykcapymvbu`, regiunea `eu-west-1` și planul Free. Migrarea propusă păstrează textul și titlul reviziei precedente în tranzacția de salvare. Testul PostgreSQL local acoperă recitirea reviziei, editarea expirată, accesul între clienți, emitentul și ștergerea istoricului împreună cu documentul. Istoricul începe la aplicarea migrării. Verificarea HTTP cu identități AVYRON și exportul din Client Portal sunt în continuare deschise.

Restaurarea unei revizii arhivate folosește funcția PostgreSQL `avy_studio_restore_document_revision` cu ID-ul documentului, revizia sursă și revizia curentă așteptată. La succes întoarce documentul cu titlul și textul restaurate și un număr de revizie nou. Un rezultat gol indică o revizie indisponibilă sau o editare concurentă. Funcția rulează cu drepturile clientului. Conectarea acțiunii din Client Portal urmează după validarea identității Cloudflare.

## Identitatea Studio pe Worker

Ruta POST `/api/auth/studio-token` folosește autentificarea AVYRON existentă și emite pentru client un token ES256 valabil două minute, cu rolul PostgreSQL `authenticated` și audiența proiectului Studio. Secretul opțional `STUDIO_SIGNING_JWK` este o cheie privată P-256 dedicată, separată de cheia sesiunilor. Worker-ul servește metadatele de descoperire și cheia publică exclusiv pe `auth.avyron.ro`. În absența cheii, funcția este indisponibilă. Testul local verifică semnătura cu cheia publicată. Înainte de activare sunt necesare rutarea domeniului, configurarea secretului în mediul autorizat, înregistrarea emitentului în Supabase și verificarea cu două sesiuni prin Data API și Storage. Rotația cheilor trebuie coordonată cu cache-ul JWKS și durata tokenurilor.

## Mentenanța cotelor Storage

Migrarea pentru rezervări expirate recuperează cel mult 100 de rezervări goale pe apel. Verifică din nou existența obiectului după blocarea rezervării și sare peste operațiile concurente. Cu pg_cron instalat, sarcina rulează la cinci minute. În absența extensiei, cererea de rezervare a clientului declanșează curățarea înainte de evaluarea capacității. Înregistrările eliberate păstrează cheia de idempotență. Fișierele prezente în bucket rămân alocate pentru reconcilierea cu dimensiunea reală.

## Prezentarea diviziilor

Pagina publică Studio reunește Design și identitate vizuală, Passport, Memories & Creative și Business Tools în patru carduri și un catalog căutabil. Fiecare divizie și categorie are o pagină RO/EN. Logo Profesional deschide atelierele existente. Cele 27 de categorii în dezvoltare oferă o fișă locală descărcabilă, explică stadiul produsului și au directiva noindex. Editorii comerciali și livrarea în Workspace sunt etape separate.

Calculator Costuri & Rentabilitate funcționează local în RO/EN. Calculează pe lot în RON, rotunjește comisioanele cumulate la un ban, determină cel mai mic preț unitar care acoperă costul după rotunjire și permite compararea, salvarea pe dispozitiv și exportul scenariilor.

## Documentele Studio în contul clientului

Cardul Document Center Clients din pagina principală a contului se activează în buildul de test prin `VITE_STUDIO_PUBLISHABLE_KEY`, cu cheia publicabilă a proiectului AVY Studio. La deschidere solicită Worker-ului o identitate Studio. Încarcă pagini de câte 20 de titluri și citește conținutul la selectarea unui document. Exportul TXT include titlul și textul reviziei deschise. Fișierele binare și editarea documentelor au fluxuri distincte.

Testul de interfață verifică citirea și exportul cu răspunsuri simulate. Verificarea completă pe proiectul de test necesită un emitent acceptat de Supabase și două sesiuni cu Workspace. Testul HTTP pentru cele două conturi se află în `integrations/avy-studio/tests/document_http.mjs`.

Editorul RO/EN permite crearea și modificarea documentelor din cont. Prima salvare creează în aceeași tranzacție Workspace-ul personal dacă lipsește. Reîncercările reutilizează ID-ul documentului. Editarea folosește revizia deschisă, iar în caz de conflict clientul poate păstra textul propriu într-o copie. Înainte de activarea pe proiectul de test trebuie aplicată migrarea `20261130234000_create_workspace_document.sql`. Testele locale acoperă prima salvare, rollback, retry și conflictul între revizii.

## Limite și retenție pentru AVY Studio

Rezervările noi acceptă un bucket privat cu limită de maximum 2 MiB pe obiect. Plafonul pe Workspace este de 10 fișiere active și 10 MiB, iar plafonul cumulat al rezervărilor și obiectelor taxate este de 100 MiB pe proiect. Bugetele configurate mai mici au prioritate. Interfața afișează consumul la deschiderea listei, inclusiv spațiul rezervat, și avertizează la 80% din spațiul personal sau la 8 fișiere. Editorul avertizează la 80% din 32 KiB de text UTF-8. La o editare efectivă păstrează cele mai recente trei versiuni anterioare. Documentul curent și obiectele finalizate rămân disponibile până la ștergere.

Rezervarea expiră după 10 minute. Metadatele rezervărilor eliberate devin eligibile pentru eliminare după 24 de ore, în loturi de maximum 100. Curățarea rulează la alocare și, dacă pg_cron este disponibil, o dată pe zi. Obiectele existente în Storage sunt excluse din această eliminare. Migrarea nu activează bucketul, sincronizarea externă sau un buget nou.

Testul HTTP folosește acum aceeași funcție de primă salvare ca portalul. Pentru două conturi de test distincte, verifică repetarea aceleiași cereri, izolarea, editarea, respingerea unei revizii expirate și redeschiderea textului salvat. La final șterge documentele generate și păstrează Workspace-urile personale. Conturile pot începe fără Workspace. Pentru execuția în staging sunt necesare un emitent accesibil și acceptat de proiect, un Worker local de test, cheia publicabilă și cele două sesiuni de test.

Utilizatorii, clienții și partenerii intră prin formularul public, iar echipa folosește adresa directă `/admin`. Worker-ul verifică rolurile înainte de MFA și de emiterea sesiunii pentru formularul ales. Dashboardul clientului păstrează secțiunile existente, cu acces la catalog în secțiunea de creație. Conturile și rolurile continuă să fie gestionate de autentificarea AVYRON.

În Document Center Clients, clientul poate deschide istoricul unui document editat, poate citi și descărca o revizie anterioară și o poate restaura ca versiune nouă. Istoricul se încarcă la cerere și include cel mult trei revizii. Restaurarea folosește revizia documentului deschis pentru a proteja editările concurente. După o restaurare neconfirmată, clientul redeschide documentul pentru a citi starea de pe server. Reviziile vechi cu text peste limita actuală pot fi exportate. Fluxul folosește politicile și funcția SQL existente.
Testul HTTP de staging verifică și istoricul după editare, vizibilitatea acestuia pentru cele două conturi, restaurarea cu revizia așteptată, repetarea aceleiași cereri și redeschiderea versiunii restaurate.

În Document Center Clients, confirmarea ștergerii afișează titlul documentului și explică efectul asupra istoricului. Cererea DELETE folosește proprietarul, identificatorul și revizia deschisă. Dacă revizia s-a schimbat sau răspunsul s-a pierdut, clientul recitește starea documentului înainte să poată confirma o altă ștergere. Cheia externă existentă elimină istoricul odată cu documentul.

## Fișiere private în Workspace

În contul clientului, Document Center Clients oferă lista fișierelor, starea transferului, descărcarea și ștergerea confirmată. Încărcarea se deschide când proiectul raportează bugetul și limita configurate. Prima încărcare inițializează Workspace-ul personal. Clientul rezervă cota, trimite fișierul prin Storage cu o cheie opacă și confirmă dimensiunea pe server. O reîncercare pentru aceeași selecție păstrează rezervarea. O încărcare întreruptă poate fi reverificată din listă. După ștergerea obiectului, sincronizarea eliberează cota.

Testul `integrations/avy-studio/tests/storage_http.mjs` folosește aceleași patru variabile ca testul pentru documente. Necesită un bucket privat cu buget și acceptarea fișierelor text/plain. Creează doar fișiere sintetice, verifică octeții descărcați și vizibilitatea metadatelor între două conturi, apoi șterge obiectele de test și verifică eliberarea cotei. În lipsa unui Worker de staging, validarea prin serviciile reale rămâne deschisă. Transferurile standard, limitele și acțiunile din browser sunt testate local.

## Brand Kit în cont și în atelierul Logo

Clientul poate salva un nume de marcă și o culoare principală în schema Brand Kit a Workspace-ului personal. Editorul verifică revizia la actualizare. Două prime salvări simultane sau o reîncercare după pierderea răspunsului păstrează înregistrarea câștigătoare. În atelierul Logo, clientul consultă valorile și alege explicit să le aplice formularului. Alte câmpuri ale brief-ului se păstrează. Atelierul Logo acceptă până la 28 de caractere pentru nume. Configuratorul Logo Studio 3D aplică până la 16 caractere și culoarea frontală, păstrând materialul, simbolul și culoarea din spate. Brand Kit extins, mai multe identități și evidența reviziei folosite de fiecare proiect sunt etape ulterioare.

## Calculatorul de costuri · raport privat

Din calculator, un client autentificat poate salva în Document Center Clients un raport cu parametrii lotului și rezultatele afișate în limba aleasă. Formularul utilizează aceeași operație de primă salvare ca editorul și aceeași cheie la reîncercarea unei cereri pentru raportul deschis. Raportul poate fi recitit, exportat sau șters din cont. Istoricul comparativ al scenariilor editabile este în continuare pe dispozitiv.

## Relații și monitorizare în dashboardul staff

Grupul „Clienți și parteneri” reunește registrele CRM și colaboratori. În „Clienți”, directorul de conturi înregistrate se încarcă la cerere și folosește permisiunea existentă de citire a registrului. Afișează starea verificării, ultima autentificare și fișele cu acces acordat direct. Filtrul de partener folosește categoria declarată la înregistrare. Relația contractuală se gestionează în registrul Colaboratori/Parteneri. Administrarea accesului, configurarea integrărilor și sincronizările folosesc controalele existente.

Simulările logo folosesc operațiunile 2D și 3D existente. Celelalte categorii Studio sunt disponibile echipei în „Altele”, grupate pe divizii, până la introducerea unui flux intern dedicat. Lista trimite la instrumentul sau fișa publică. Documentele și fișierele private ale utilizatorilor rămân în Workspace-ul personal.

## Portofelul din Plăți/Istoric

Migrarea D1 0123 păstrează registrul de credite lângă comenzile financiare AVYRON. Cele șase pachete au prețurile din specificație. Activarea fiecărui pachet și a accesului anual la produse cere configurarea articolului, verificarea fiscală și confirmarea recentă a procesatorului în registrul comercial. Codurile și prețurile din comenzi sunt păstrate pentru facturare. Plățile trec prin checkout-ul existent.

În AVYRON OS, „Coduri servicii și produse” grupează beneficiile per abonament, tarifele produselor în credite, activitatea agregată și regulile pentru recomandări și parteneri. Ambele reguli pornesc oprite. Fiecare poate defini beneficiarii, unitățile, pachetul eligibil, valoarea minimă a primului pachet plătit și limita pe titular. Comanda fixează termenii, iar prima decontare eligibilă atribuie recompensa în limita disponibilă. Un cod de partener necesită o relație activă legată de cont. Drepturile la produse, soldul de credite și comisioanele partenerilor au evidențe distincte.

În Financiar → Încasări și plăți, personalul cu drept de citire financiară poate consulta soldul și ultimele 50 de mișcări după ID-ul contului sau al comenzii.

Schimbul de credite pentru un produs disponibil debitează soldul și acordă accesul în aceeași tranzacție. Integrarea generărilor asincrone cu rezervări, expirarea promoțională, reîncărcarea automată și tratarea rambursărilor de procesator rămân etape separate. Aplicarea migrării, activarea comercială și validarea reală la procesator/facturare sunt operațiuni de lansare.

## Achiziție directă și exporturi digitale

[Inventarul produselor, al serviciilor și al formatelor de livrare](DIGITAL_DELIVERY.md) identifică ofertele existente, cele șase generatoare și condițiile de activare. Migrarea 0124 pregătește comenzile directe, exporturile și notificările. Activarea în producție necesită verificarea domeniului Resend, a prețurilor și a configurației procesatorului.

## Exporturi, termene și indexul Studio

Clientul completează datele proiectului și verifică previzualizarea înainte de export sau comandă. Cartea de vizită conține în SVG un QR cu aceeași vCard UTF-8 oferită în VCF. Cele 29 de servicii au pictograme proprii, folosite și ca favicon. Regenerarea se face cu `node scripts/generate-studio-icons.mjs`. [Inventarul curent al celor 16 servicii publice](DIGITAL_DELIVERY.md) descrie configurarea și livrarea fiecăruia.

AVY Smart Expiry generează local un calendar ICS cu mai multe termene, responsabili și alarme. Copia JSON permite redeschiderea și combinarea listelor pe dispozitiv. Alertele sunt interpretate de aplicația de calendar. Monitorizarea centralizată, istoricul, escaladările și legarea de documente private sunt etape ulterioare.

Indexul public `/studio-index.json` este generat din HTML-ul canonic și sitemap. Include titlurile, descrierile, limba, divizia, formatele și adresele alternative. Auditul verifică perechile RO/EN și acoperirea rutelor eligibile. Diagnosticul SEO din AVYRON OS afișează numărul paginilor Studio și semnalează diferențele dintre indexul instalat și sitemap.

Sursele de cercetare au orientat două decizii. Cartea de vizită permite salvarea contactului printr-o scanare, fără instalare. Calendarul oferă un fișier importabil și explică rolul aplicației care îl deschide. [HiHello](https://www.hihello.com/features/share-digital-business-cards) · [Blinq](https://blinq.me/accessories/nfc-business-cards) · [Eight, Japonia](https://ir.corp-sansan.com/en/ir/management/businessinformation_2.html) · [Google Calendar](https://support.google.com/calendar/answer/37118?hl=en) · [Zoho Contracts](https://help.zoho.com/portal/en/kb/contracts/introduction/articles/zoho-contracts-overview).

## AVY Travel Memories

Jurnalul local RO/EN permite crearea și editarea etapelor pe zile, notițe, fotografie sau video, cheltuieli în moneda introdusă și coordonate opționale. Legătura la OpenStreetMap se deschide la cerere. Copia JSON completă se poate redeschide pe dispozitiv. Albumul HTML pentru distribuire conține doar etapele selectate, iar costurile, coordonatele și fișierele media necesită selecție separată. Fotografiile sunt redimensionate local. Videoclipurile sunt incluse ca fișiere originale. Versiunile private și sugestiile AI pentru capitole sunt descrise mai jos.

## Versiunile private ale jurnalului

În jurnalul RO/EN, titularul unui cont de client poate salva explicit o versiune completă în Workspace și o poate redeschide pe alt dispozitiv autentificat. Versiunile sunt fișiere JSON private și imuabile. O salvare după editare creează o versiune nouă. Formularul local și albumul HTML funcționează independent. Editorul se reinițializează la schimbarea identității.

Se folosesc rezervarea, verificarea dimensiunii și politicile de acces existente. Configurarea trebuie să permită MIME application/json în bucketul privat. Se aplică limita efectivă a bucketului, cel mult 2 MiB per fișier. Jurnalele mai mari rămân exportabile local până la 24 MiB. Nu sunt necesare migrări pentru acest flux. Verificarea cu două conturi reale depinde de disponibilitatea identității Studio și a Storage în mediul autorizat.

## Capitole pentru jurnalul de călătorie

Etapele acceptă un titlu de capitol opțional, editabil și păstrat în copiile locale și private. Exportul HTML are un control separat pentru titlurile capitolelor. Jurnalele anterioare se deschid fără conversie.

Pentru conturile de client, interfața AI se activează prin VITE_TRAVEL_CHAPTERS_ENABLED=true. Migrarea D1 0125 înregistrează agentul travel-chapters și politica financiară inițială needs_configuration. Pentru execuție sunt necesare politica activă, cota furnizorului, modelul primar disponibil și bindingul Workers AI. Limita este de cinci cereri pe oră per cont. AI Core rezervă bugetul și solicită un model gratuit. Nu se acordă și nu se debitează credite AVY pentru această sugestie.

Solicitarea explicită transmite numai datele și denumirile celor 2–12 etape alese și, opțional, primele 300 de caractere din notițe. Numele de capitol rămân propuneri până la aplicare. API-ul validează limitele capitolelor și păstrează ordinea cronologică. Ruta nu salvează promptul, răspunsul sau jurnalul în Workspace. Operatorul poate urmări rezervările în registrul financiar existent.

### Pagini publice pentru cele 29 de servicii

Fiecare serviciu public are în RO și EN un exemplu propriu și o acțiune către atelierul sau configuratorul relevant. Cardurile, meniurile, cataloagele și invitațiile folosesc datele din configurator pentru checkout, când oferta este activă. Mostrele de export se deschid separat.

Ambalajele, materialele publicitare, colantările, fluxurile și evaluările folosesc opțiuni specifice. Vizitatorul verifică rezumatul și trimite cererea în fluxul de leaduri AVYRON. Răspunsul conține referința cererii. Prețul, termenul și acceptarea ofertei se stabilesc cu echipa. Dacă există o ofertă activă de personalizare plătită, checkoutul preia configurația verificată. Pașapoartele, cardurile de urgență și fidelitate, cadourile și albumele comemorative păstrează previzualizarea și exporturile proprii.

Pașaportul digital de produs oferă un editor local pentru model, lot, producător, proveniență, materiale și îngrijire. Fișa HTML se poate deschide offline și tipări. Registrul are acum 10 categorii cu instrument, atelier sau exemplu descărcabil și 19 categorii cu fișă pregătitoare. Publicarea la URL persistent, QR-ul găzduit și administrarea comercială a pașapoartelor rămân de integrat.

### Documente de serviciu, pregătire asistată și linkuri QR

Cele 19 servicii cu fișă pregătitoare au acum și un editor de documente adaptat serviciului. Fiecare permite editarea a până la 50 de înregistrări, export HTML imprimabil și salvarea/redeschiderea unei copii JSON. Documentele sunt locale până la o salvare explicită. Pentru conturile configurate, versiunile JSON se pot salva și redeschide din Workspace privat, inclusiv de pe alt dispozitiv. Fișele de proiect în format text se pot păstra în Document Center Clients. Editorul local al unui registru nu efectuează automat rezervări, acordări de puncte sau notificări.

Migrarea D1 0126 înregistrează 19 servicii de pregătire asistată, fără preț inițial și cu verificarea fiscală în așteptare. Catalogul financiar existent stabilește separat prețul și disponibilitatea fiecărui serviciu. O ofertă eligibilă apare în pagina corespunzătoare și trece prin checkout-ul Stripe fără cont, comenzile asistate din Încasări, pregătirea pachetului ZIP și notificările de livrare existente. Copierea brief-ului în comandă este explicită.

Smart Card, Meniu digital și Pașaport de produs au publicare explicită de text prin link stabil cu QR SVG. Sunt necesare migrarea Supabase 20261201010000, cheia publicabilă și VITE_STUDIO_PUBLIC_LINKS_ENABLED=true pentru interfața de publicare. Contul poate menține 25 de pagini active, le poate actualiza sau dezactiva. Citirea publică folosește un identificator aleatoriu în fragmentul URL și returnează doar titlul și conținutul publicat. Tabelele private de documente și fișiere păstrează regulile existente.

Registrele și planșele de producție oferă și CSV pentru foi de calcul. Arhiva de familie, cărțile, cadourile și albumele comemorative oferă EPUB cu un cuprins navigabil. Cardul de urgență exportă contactele în VCF. Structura containerului și navigarea cărții urmăresc [specificația EPUB 3.3](https://www.w3.org/TR/epub-33/).

## Revizuirea produselor și trecerea la producție · 1 decembrie 2026

**Cărți de vizită.** Configuratorul RO/EN acceptă douăsprezece șabloane, trei dimensiuni finite, orientare pentru cele două formate dreptunghiulare, față și verso, font, accent și extensie de 3 mm pentru tăiere. Clientul autentificat poate prelua marca și culoarea din Brand Kit când integrarea este configurată. Fundalul fotografic aparține simulării. Fișierele SVG conțin grafică vectorială. VCF păstrează datele de contact, iar HTML prezintă contactul pe telefon. Comenzile istorice fără opțiuni păstrează formatul implicit de 90 × 50 mm.

**Celelalte generatoare.** Meniurile, cataloagele, invitațiile de calendar, semnăturile și logotipurile au câte trei proiecte demonstrative bilingve reutilizabile în formularul de comandă. Cele 19 editoare de documente oferă modele specifice serviciului și patru machete HTML pentru tipărire. Clientul poate păstra macheta în copia JSON sau în versiunea privată. Documentele salvate anterior folosesc macheta clasică.

### Ce rămâne de făcut și cum se acceptă

| Domeniu | Livrabil rămas | Dovadă pentru acceptare |
|---|---|---|
| Tipar și ambalaje | Selectarea tipografiei, condiții pentru carton, laminare, etichete și tăiere. Stabilirea conversiei SVG RGB în PDF pentru producție după șablonul tipografiei. | Probă față/verso la dimensiune reală, toleranță de tăiere, culori și scanare QR aprobate. Ofertă pe tiraj, termen și transport. |
| Carduri și etichete NFC | Alegerea suportului și cipului, codificare cu URL HTTPS stabil, condiții de reemitere. | Mostră citită de un iPhone și un Android, actualizarea destinației verificată, proces de remediere pentru card deteriorat. |
| Producție fizică | Calificarea furnizorilor de colantare, semnalistică, ambalaje și medalioane. Evidența ofertelor, probelor și comenzilor în fluxul de parteneri. | Responsabil desemnat și probă acceptată pentru fiecare suport, înainte de activarea vânzării. |
| Workspace și roluri | Activarea configurației autorizate și verificarea cu două conturi reale de client, un partener și un membru staff. | Acces interzis între clienți, salvare și recuperare, revocare, limite de stocare și linkuri publice verificate. |
| Plăți și livrare | Confirmarea prețurilor și fiscalității pe SKU, Stripe, factură, Resend și șabloanele WhatsApp pentru canalul activat. | Comandă și rambursare de test, factură reconciliată, fișier corect, e-mail primit și link expirat verificat. |
| Credite și recomandări | Configurarea valorilor și a condițiilor comerciale în AVYRON OS. | Creditare unică și compensarea rambursării. Recompensele rămân dezactivate până la decizia comercială. |
| Pașapoarte și arhive | Fluxurile specializate de garanție și service, transferul între proprietari, permisiunile per colaborator, genealogia și media privată din specificație. | Scenariu complet cu titular, destinatar și revocare pentru fiecare produs. |
| Instrumente business și AI | Integrări de rezervare în timp real, fidelizare tranzacțională, notificări programate și funcții AI care necesită model, buget sau furnizor. | Verificare cu date de test, operațiuni simultane, reluare după eroare și cost per utilizare. |
| Accesibilitate și dispozitive | Audit manual WCAG 2.2 AA și matrice de dispozitive fizice. | VoiceOver, TalkBack, tastatură, zoom, contrast, orientare, descărcare și distribuire pe versiunile de sistem acceptate. |
| Lansare și căutare | Aprobarea PR-ului, a migrărilor și a activărilor comerciale, apoi verificările pe domeniile publice. | Revizie publicată identificată, checkout și livrare verificate, redirecturile și selecția de indexare recitite din producție și Search Console. |

Printcenter publică cerințe pentru fișierul de tipar și bleed. AHA Print prezintă carduri RFID/NFC personalizate. Sunt candidați de evaluat. Relația comercială, prețurile AVYRON și termenele se stabilesc după ofertă și probe. [Printcenter](https://www.printcenter.ro/produs_minimal-1-35-Carti_de_vizita_carton_standard.html) · [AHA Print](https://ahaprint.ro/produs/carduri-rfid-nfc-personalizate)

Pentru evaluarea accesibilității se folosesc criteriile aplicabile din [WCAG 2.2](https://www.w3.org/TR/WCAG22/). Verificările automate și emularea sunt completate la acceptanță prin scenarii manuale pe dispozitive fizice.

### Dovezi de verificare locală pentru configuratoare

- Audit automat cu axe pe catalog și pe cele 29 de servicii în română la 320 px în Chromium, respectiv în engleză la 390 px în WebKit. În cele 60 de încărcări verificate au trecut regulile activate și verificarea depășirii lățimii ecranului.
- Configuratorul de card a fost exercitat în Chromium desktop, Chromium cu profil Pixel 7, WebKit cu profiluri iPhone 13 și iPad, precum și Firefox desktop. Verificarea a inclus selectarea șablonului, orientarea, culoarea, datele clientului și comutarea fundalului de la tastatură.
- Verificările de comerț folosesc procesator și mesagerie simulate. Acoperă persistența opțiunilor, fișierele față/verso, confirmarea și rambursarea. Mostrele descărcabile folosesc contactul demonstrativ, inclusiv după completarea configuratorului cu alte date.

Auditul general de securitate al platformei păstrează șapte controale ASVS marcate FAIL și 278 neverificate în matricea existentă. Evaluarea antetelor, a politicii de parole, a tokenurilor și a parametrilor de hashing ține de acceptanța întregii platforme. [Matricea ASVS 5.0.0](../audits/ASVS_5_0_0_MATRIX.csv)

### Configurare înainte de cumpărare și pregătire pentru producție

Pe paginile de meniu, catalog, invitație de calendar și semnătură de e-mail, vizitatorul poate alege un model și modifica datele cu previzualizare înainte de apariția unei oferte. Când există o ofertă activă, formularul de plată preia aceleași câmpuri. Mostrele continuă să folosească proiecte demonstrative. Meniul poate fi preluat explicit în editorul de linkuri al contului. Butonul principal al fiecărui serviciu duce la configurator, instrumentul local, editorul de document sau atelierele de logo.

Pentru cărți de vizită/NFC, ambalaje, materiale de eveniment, colantări și meniuri există cereri de producție pregătite în aplicația de e-mail a utilizatorului, cu tiraj, material, dimensiuni și termen. Confirmarea furnizorului, proba fizică și comanda de producție rămân etape comerciale separate.

Verificarea locală a cuprins cele 58 de adrese de serviciu, cu titlu, canonical, imagine socială și destinația fiecărui buton din hero prezente în HTML. Auditul automat de accesibilitate a trecut pe toate cele 29 de servicii în Chromium la 320 px (RO) și WebKit la 390 px (EN). Pentru cele patru configuratoare, selecția șablonului, ordinea de focalizare și actualizarea previzualizării au fost verificate și în profilurile Pixel 7, iPad și Firefox desktop.

## Produse fizice și producție externalizată

[Registrul furnizorilor, operarea pilotului, fișierele de producție și criteriile de activare](./PHYSICAL_FULFILLMENT.md). Simulările sunt disponibile echipei în Produse AVYRON și, după alocare explicită, în Colaborările mele. Încasările și comenzile fizice reale necesită integrarea și validările din registru.

## Direcție creativă și buget AI

Fotografiile editoriale prezintă utilizarea serviciului. Coperta de distribuire reia imaginea și titlul localizat. Configuratorul pornește cu datele clientului, iar în pagină se poate solicita o sugestie pentru una dintre cele trei direcții creative ale familiei de servicii.

Generatorul trimite cheia serviciului public, limba și direcția selectată. Serverul verifică autentificarea, adresa confirmată și planul activ înainte de apel. Limitele propuse sunt 1 încercare/zi pentru Free, 3 pentru Pro și 8 pentru Studio, comune tuturor paginilor; bugetul global este de 48 încercări/zi, cu resetare la 00:00 UTC. Rezervarea are loc înainte de inferență, inclusiv pentru încercări fără răspuns acceptabil. AI Core aplică suplimentar limitele modelului, politica financiară și plafonul de 160 tokenuri de ieșire. Se folosește exclusiv o rută gratuită. Aceste praguri de lansare trebuie evaluate pe baza utilizării și a conversiilor efective.

Pentru imagini, planurile Pro și Studio primesc separat 1 și 2 încercări zilnice. Plafonul platformei este de 12 imagini/zi. Instrucțiunile imaginii folosesc serviciul public și direcția selectată. Se rezervă bugetul pentru 512 × 512 px, se verifică tipul binar și dimensiunile, iar rezultatul rămâne în memoria paginii. Clientul poate salva imaginea generată prin dialogul de export.

Domeniul dedicat de identitate servește numai documentele de descoperire și cheia publică. Pentru o cheie ES256 importată, identificatorul din secretul Worker trebuie să coincidă cu cel înregistrat la Supabase. Configurarea și rotația trebuie verificate pe proiectul AVY Studio. [Documentația Supabase pentru chei de semnare](https://supabase.com/docs/guides/auth/signing-keys).

### Vizibilitatea catalogului public

Catalogul AVY Studio folosește o singură pagină pe limbă. Cele patru categorii
afișează serviciile principale și permit extinderea listei în aceeași pagină.
Vechile adrese de divizie redirecționează permanent către catalog.
Registrul consumat de site și AVYRON OS marchează serviciile în dezvoltare.
Aceste pagini răspund cu 404 la edge și sunt excluse din prerandare, sitemap și
navigarea publică. Catalogul intern afișează starea „În dezvoltare” pentru ele.
Păstrăm identificatorii comerciali și înregistrările existente.

În AVYRON OS, inventarul permite echipei să deschidă configuratorul fiecăruia dintre cele 13 servicii în dezvoltare. Editoarele se încarcă la cerere și folosesc controalele de acces existente. Scenariile calculatorului intern există numai în memoria sesiunii. Deschiderea unui configurator nu schimbă vizibilitatea serviciului sau starea aprobărilor comerciale.

Design și identitate vizuală pornește cu Logo Profesional, Carte de vizită și Meniuri digitale. Lista extinsă continuă cu Marketing & Branding Evenimente, Branding Auto & Flote, Studio Ambalaje & Etichete și Studio Produse & Cataloage Digitale. Passport afișează Card Digital, Passport Home și Passport Pet. Pașaportul lucrării rămâne în dezvoltare.

Card Digital reunește Smart Card și cardul de urgență sub adresa canonică `/card-digital`. Legăturile vechi cu `?format=smart` și adresele cardului de urgență au redirecționări. Legăturile QR deja distribuite rămân asociate cheii de serviciu existente. Contactele de urgență, datele Smart Card și exporturile lor sunt separate în editor și între variante. Tiparul rămâne în Carte de vizită.

Navigarea din catalog și din carusel reține poziția și controlul de origine.
La revenire se refac categoriile deschise și poziția orizontală a caruselului, după caz.
Accesarea directă a unei pagini de serviciu oferă un link către catalog.

### Pașaport de produs · identificare în editorul local

Fișa de produs RO/EN aflată în dezvoltare acceptă SKU, EAN/GTIN, model, lot și importator. Exporturile HTML și JSON-LD cer numele produsului și verifică lungimea și cifra de control dacă se introduce GTIN. Codurile păstrează zerourile inițiale. Verificarea locală acoperă cele patru lungimi, cifre de control modificate și șiruri nevalide. Publicarea serviciului, garanțiile și transferul de proprietate rămân deschise.

### Smart Warranty · certificatul local al beneficiarului

În editorul pașaportului de produs, formularul de garanție RO/EN generează un document HTML imprimabil cu produs și model, serie opțională, emitent, beneficiar, data achiziției, durată și condiții. Datele formularului se păstrează în memoria componentei. Descărcarea folosește fluxul comun de export. Fișa publică, JSON-LD și sursa linkului QR primesc exclusiv datele editorului de produs. Ruta rămâne în dezvoltare. Verificarea certificatului prin QR, solicitările de service, istoricul și notificările rămân deschise.
