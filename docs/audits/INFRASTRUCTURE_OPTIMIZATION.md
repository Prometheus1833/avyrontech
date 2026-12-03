# Infrastructură AVYRON · registru de decizii

Bază de analiză `56783d6f`. PR #203 dezvoltă AVY Studio pe o ramură separată.
Inventarul versionat și verificările locale descriu codul. Consumul și factura
conturilor, conectivitatea OAuth și serviciile instalate în producție cer dovezi
separate. Valorile necunoscute rămân indisponibile.

## Decizii pe componente

| Modul | Implementare și resurse | Decizie și condiție de acceptare |
|---|---|---|
| AVYRON OS, dashboard, raportare | `osDashboard.ts`, `storageStatus.ts`, `overviewHealth.ts`, diagnostice și registrul de conexiuni. Citiri D1/KV și listări R2 limitate. | OPTIMIZE. Data și proveniența măsurării în panourile existente. O probă R2 măsoară lizibilitatea; restaurarea are exercițiu separat. |
| Identitate, portal, parteneri | Sesiuni Worker, RBAC și apartenență la proiect. | KEEP. Identitatea Cloudflare și scopul clientului se validează server-side. Orice extindere Workspace cere revocare și test între doi clienți. |
| Document Center intern, Avy Skills | D1, R2 privat, backup separat, versionare, export și checksum. | KEEP. Costul este determinat de volum, operații și retenție. Păstrează documentele contabile și contractuale sub politica lor proprie. |
| AVY Studio și Document Center Clients | PR #203 definește Workspace, integrare Supabase privată și livrare. Specificația enumeră 8 categorii Brand, 7 Passport, 6 Memories, 8 Business. | EXTEND prin contractele PR #203. Brand folosește conversia locală și exporturile. Passport și Memories cer separarea datelor private de ce ajunge la destinatar. Business Tools folosește identitatea și drepturile de proiect. Validarea comercială este per produs. |
| AI AVY Prod, agenți, automatizări | `aiCore.ts`, `aiCostGuard.ts`, `agentRuntimePolicy.ts`, `socialModelRouting.ts`, registre D1, cozi, politici și rezervări. | OPTIMIZE. Filtrează modelul după modalitate, mod gratuit și limite înainte de alegerea priorității. Proba de sănătate cere explicit execuție free-only și la rezervare. |
| Site Builder și Logo Engine | Instrucțiuni aprobate în Avy Skills, motoare și proiecte proprii, exporturi. | KEEP. Separă ciornele, randarea deterministă și inferența explicită. Creșterea costurilor sau schimbarea modelului cer benchmark pe briefuri aprobate. |
| Media Manager și procesare | Optimizator WebP Canvas, procesoare de build și stocare privată. | OPTIMIZE. Eliberează bitmapurile și URL-urile la înlocuire și demontare. Beneficiul urmărit este memoria ocupată după sesiuni repetate. |
| CRM Leads și Leads Agency | `leads.ts`, `leadsAgency.ts`, politicile de acces, follow-up, alocări. | KEEP. Calendar, Gmail și People ar implica autorizarea unui cont per client, reconciliere și ștergere. Evită copierea agendei sau a mesajelor în D1. |
| Configurator și Surveys | Configuratoare comerciale și runtime Surveys cu propriile politici de cost. | KEEP. Reutilizează tarifele, exporturile și verificările server-side. Înlocuirea cu Forms/Sheets ar adăuga replicare și acces OAuth la date. |
| Finance Center | Bugete, cote, reconciliere și cheltuieli estimate prin Finance și Cost Guard. | KEEP. Leagă raportarea de cheltuieli de moneda și operațiunea din registru. Un consum estimat nu constituie factură. |
| Notificări și incidente | Coada și registrul operațional existente. | EXTEND după identificarea unui eveniment real. Cheia de deduplicare trebuie să includă sursa, proprietarul și operațiunea. |
| SEO și vizibilitate | Auditul HTML, sitemap și llms este local; raportul GSC citește separat proprietatea agenției. | EXTEND. Interogări/top pagini, interval și inspecție individuală, exclusiv la cerere. Datele GSC se păstrează în contextul autorizat. |
| Marketing Ads, catalog, e-commerce | Produse, conturi comerciale și identificatori de furnizor. | DEFER scrierile Ads și Merchant până la cont, rol, feed și aprobare pe client. Un URL în registru nu dovedește o campanie ori o sincronizare. |
| Backup | R2 pentru documente, manifeste Social Studio, exercițiu local de recuperare SQL. | EXTEND. Istoric local incremental pentru configurația Social Studio. Copia externă necesită clasificare, destinatar, criptare și probă de restaurare. |

### Interfețe pentru consolidarea cu Studio

`GET /api/operations/integrations` extinde aditiv fiecare cont cu `measured_at`
(timestamp în milisecunde sau null, de la snapshotul confirmat). Valorile de
stocare sunt șiruri zecimale în bytes sau null. `GET /api/admin/system/diagnostics`
și acțiunea de rulare expun `evidence` și `checked_at` pentru rezultat.
Accesul și rutele existente se păstrează. PR #203 schimbă porțiunile SEO din
`systemDiagnostics.ts` și `StaffMaintenanceTab.tsx`. La consolidare verifică
atât indexul Studio cât și diagnosticele de resurse. Integrările Supabase,
schema clienților, acordarea accesului, SKU-urile și livrarea sunt în fluxul Studio.

### Raportul Search Console

Un operator cu acces la proprietatea `sc-domain:avyron.ro` furnizează
temporar, prin mediul procesului, `AVYRON_GSC_ACCESS_TOKEN` emis cu
`https://www.googleapis.com/auth/webmasters.readonly`. Comanda explicită
`node scripts/search-console-report.mjs --start 2026-10-01 --end 2026-10-31 --inspect https://avyron.ro/`
verifică întâi proprietatea, apoi citește cel mult 25 de rânduri pentru pagini și
25 pentru interogări. Inspecția este opțională. Păstrează stdout privat.
O interogare fără rânduri este distinctă de o eroare OAuth/HTTP. Fiecare raport
folosește trei cereri sau patru cu inspecție, fără retry automat.
[Referință API](https://developers.google.com/webmaster-tools/v1/api_reference_index)

## Servicii complementare și politica financiară

Deciziile de mai jos privesc oportunitatea în acest proiect. Cotele publicate
sunt plafoane ale furnizorului. Eligibilitatea planului, regiunea selectată,
DPA, transferurile, permisiunile și consumul real trebuie verificate pe contul
destinație înainte de procesarea datelor clienților. Tarifele, capacitatea și
latența care nu au fost măsurate nu primesc un scor numeric.

| Servicii | Decizie și motiv | Referință oficială |
|---|---|---|
| Drive | EXTEND verificarea manuală. Grant limitat la drive.file, fără culegere sau transfer automat. | [Cote și niveluri](https://developers.google.com/workspace/drive/api/guides/quotas) |
| Docs, Sheets, Slides | DEFER export nativ până la alegerea destinatarului. Pentru REST, citiri/scrieri pe minut/proiect: Docs 3000/600, Sheets 300/300, Slides 3000/600; thumbnails Slides 300/minut/proiect. Exporturile documentare existente funcționează local. | [Docs](https://developers.google.com/workspace/docs/api/limits) · [Sheets](https://developers.google.com/workspace/sheets/api/limits) · [Slides](https://developers.google.com/workspace/slides/api/limits) |
| Calendar, Gmail, People | DEFER programare/contacte/comunicare până la consent, cont și minimizarea câmpurilor. Acces separat de Drive. | [Calendar](https://developers.google.com/workspace/calendar/api/guides/quota) · [Gmail](https://developers.google.com/workspace/gmail/api/reference/quota) · [People](https://developers.google.com/people) |
| Cloud Run, Cloud Storage, Cloud Build | DEFER. Hosting, build și stocare sunt deja acoperite. Pentru conversie grea trebuie măsurate timp CPU, memorie, cold start, regiune, egress și cost pe rezultat. Free Tier Cloud cere cont de facturare eligibil. | [Run](https://cloud.google.com/run/pricing) · [Storage](https://cloud.google.com/storage/pricing) · [Build](https://cloud.google.com/build/pricing) · [Free Tier](https://cloud.google.com/free/docs/free-cloud-features) |
| Vision, Document AI, Translation | DEFER extragerea și traducerea documentelor. Benchmark pe fișiere sintetice cu text așteptat, număr de pagini și acuratețe pe câmp. Vision publică primele 1000 unități/lună gratuite conform funcției. | [Vision](https://cloud.google.com/vision/pricing) · [Document AI](https://cloud.google.com/document-ai/pricing) · [Translation](https://cloud.google.com/translate/pricing) |
| Speech-to-Text, Text-to-Speech | DEFER până la cerere audio, limbă, model, durată și acceptarea politicii pentru voce. Verifică mai întâi ruta audio din registrul existent. | [STT](https://cloud.google.com/speech-to-text/pricing) · [TTS](https://cloud.google.com/text-to-speech/pricing) |
| BigQuery | DEFER până la o interogare analitică pe care D1 nu o acoperă eficient. Primul TiB/lună de procesare on-demand este gratuit; stocarea și transferul au tarife distincte. | [BigQuery](https://cloud.google.com/bigquery/pricing) |
| Tasks, Scheduler, Pub/Sub | KEEP Queues, cron și Workflows. Scheduler publică 3 joburi gratuite/lună per cont de facturare. Un al doilea scheduler ar cere deduplicare între furnizori. | [Tasks](https://cloud.google.com/tasks/pricing) · [Scheduler](https://cloud.google.com/scheduler/pricing) · [Pub/Sub](https://cloud.google.com/pubsub/pricing) |
| Logging, Monitoring, Secret Manager | KEEP observabilitatea și secretele Cloudflare. Duplicarea logurilor poate expune identificatori și crește ingestia. | [Observability](https://cloud.google.com/stackdriver/pricing) · [Secret Manager](https://cloud.google.com/secret-manager/pricing) |
| Search Console, GA4 Data, PageSpeed | EXTEND GSC pentru proprietatea agenției. DEFER GA4 până la proprietate și rol. Pentru PSI separă măsurarea Lighthouse de datele de teren disponibile pentru URL/origin. | [GSC](https://developers.google.com/webmaster-tools/limits) · [GA4](https://developers.google.com/analytics/devguides/reporting/data/v1/quotas) · [PSI](https://developers.google.com/speed/docs/insights/v5/get-started) |
| Business Profile, Merchant, Ads, YouTube, Maps | DEFER până la justificare per client. Verifică accesul la locație, comerciant, developer token, canal și SKU Maps. Serviciile implică drepturi și unități diferite. | [GBP](https://developers.google.com/my-business/content/limits) · [Merchant](https://developers.google.com/merchant/api/guides/quotas-and-limits) · [Ads](https://developers.google.com/google-ads/api/docs/best-practices/quotas) · [YouTube](https://developers.google.com/youtube/v3/determine_quota_cost) · [Maps](https://developers.google.com/maps/billing-and-pricing/overview) |
| Flow, generare imagine/video/audio | DEFER. Flow este un produs creativ. Pentru integrare programatică evaluează un model cu API documentat, drepturi comerciale și cost pe rezultat. | [Flow](https://flow.google.com/) · [Imagini](https://ai.google.dev/gemini-api/docs/image-generation) · [Video](https://ai.google.dev/gemini-api/docs/video) · [Muzică](https://ai.google.dev/gemini-api/docs/music-generation) |

### AI AVY Prod și eligibilitatea rutelor

| Furnizor | Decizie și condiție relevantă |
|---|---|
| Cloudflare Workers AI | KEEP registrul pe rol și rezervarea financiară atomică. Cota internă în unități estimate și factura furnizorului sunt evidențe distincte. [Tarife](https://developers.cloudflare.com/workers-ai/platform/pricing/) |
| Google Gemini | DEFER pentru clienți în România. Termenii cer Paid Services pentru aplicațiile oferite utilizatorilor din SEE. Orice evaluare comercială necesită verificarea planului, regiunii și condițiilor aplicabile. [Termeni](https://ai.google.dev/gemini-api/terms) · [Tarife](https://ai.google.dev/gemini-api/docs/pricing) |
| Groq | DEFER până la model/licență, DPA și cote ale organizației. ZDR este o setare explicită, iar funcțiile care depind de retenție au condiții proprii. [Rate limits](https://console.groq.com/docs/rate-limits) · [Date](https://console.groq.com/docs/your-data) |
| OpenRouter | DEFER. Cota pentru modele gratuite depinde de cont și istoricul creditelor. Modelul și furnizorul din aval trebuie fixate și aprobate individual. [Limite](https://openrouter.ai/docs/api-reference/limits) |
| Hugging Face Inference Providers | DEFER. Tabelul actual indică zero credite incluse pentru utilizatorii Free. O licență deschisă a greutăților nu acoperă costul găzduirii. [Prețuri](https://huggingface.co/docs/inference-providers/pricing) |
| Cerebras | DEFER. Limite simultane pe model/organizație, inclusiv tokeni și cereri. Benchmark cu intrări sintetice numai după verificarea eligibilității și retenției. [Limite](https://inference-docs.cerebras.ai/support/rate-limits) |
| Mistral API | DEFER. Modelul Mistral găzduit deja în Workers AI și accesul comercial prin API Mistral sunt destinații diferite. Verifică tier-ul organizației și licența modelului. [Limite](https://docs.mistral.ai/admin/billing-usage/usage-limits) |
| NVIDIA | DEFER. Catalogul găzduit pentru prototipare are condiții diferite de licența de producție NIM. [FAQ NVIDIA](https://docs.api.nvidia.com/nim/docs/product) |

Pentru orice candidat se înregistrează modelul exact, versiunea, contextul, modalitatea,
regiunea și politica de date, RPM/TPM/RPD, latența p50/p95, rata de răspuns acceptat
și costul per rezultat. Benchmark-ul cu date sintetice folosește aceeași sarcină,
volum și criterii pentru ambii candidați. Ponderi pentru o înlocuire: securitate 20,
cost 20, performanță 15, fiabilitate 15, compatibilitate 15, mentenanță 10,
scalabilitate 5. Lipsa dreptului comercial sau a protecției necesare oprește
evaluarea pentru producție. Nu există un benchmark extern efectuat în această etapă.

### Procesarea și retenția

| Clasă de operație | Motor de reutilizat | Prag pentru extindere |
|---|---|---|
| WebP, thumbnails, watermark | Canvas local. Sharp/ImageMagick numai în job izolat dacă lotul sau formatul depășește browserul. | Verifică formatul efectiv, dimensiuni, memorie și calitate pe imagini sintetice. |
| PDF, Office, prezentări, arhive | Exporturile existente, docx, pdfmake și fflate. Chromium/Playwright pentru fidelitate HTML, LibreOffice headless pentru Office. | Corpus de documente cu paginare și fonturi cunoscute; timp și memorie pe pagină. |
| Audio/video, randare 3D | FFmpeg pentru codec/metadata; Blender sau Remotion numai pentru un produs care cere randare. | Durată, rezoluție, codec/licență, transfer și cost pe minut. |
| OCR și viziune | Tesseract pentru text, OpenCV pentru geometrie, Python sau Node pentru coordonarea jobului. | Compară eroarea pe caractere și câmpuri. Document AI sau Vision numai dacă diferența măsurată acoperă costul și transferul. |

Fișierele temporare ale conversiei locale se eliberează odată cu înlocuirea lotului
sau închiderea componentei. Configurațiile versionate se păstrează conform politicii
de proiect. Pentru backupul operațional Social Studio documentul existent propune
90 de zile; noua arhivă locală păstrează versiunile până la decizia operatorului.
Pentru proiecte în lucru și fișiere finale se preiau proprietarul, drepturile,
revizia și expirarea din sistemul care deține datele. Pentru documente contractuale
și contabile se confirmă obligațiile concrete înaintea oricărei ștergeri.
Expirarea în masă, mutarea automată între furnizori și exportul către client
necesită politică, notificare și probă de recuperare.

### Handover operațional

| Responsabilitate | Sursa pe care o poate reutiliza | Următoarea verificare |
|---|---|---|
| Knowledge Auditor | Sursele oficiale și registrul de cunoștințe aprobat | Revizuirea datată a termenilor și tarifelor înainte de activare. |
| Cost Guard | Politici, cote și evenimente financiare | Compararea estimării cu factura și oprire când lipsește o cotă eligibilă. |
| Capacity | Stări de job și resurse OS | Concurență, timp de așteptare și recuperarea jobului întrerupt. |
| Margin | Finance Center, SKU, cost pe operațiune | Calcul numai cu monedă și volum asociate serviciului/clientului. |
| Incident | Diagnostice și registre de backup existente | Dovadă de integritate și recuperare, alertă deduplicată la eșec. |

Acestea sunt interfețe de predare. Automatizarea periodică per agent, raportarea
facturii reale și monitorizarea unei copii externe rămân de implementat/verificat.
Nu se acordă permisiuni de activare a facturării, migrare sau publicare.

## Evidențe de etapă și condiții externe

- **Backup și restaurare locală.** În proba cu 22 de fișiere, conținutul unei versiuni avea 329.773 bytes. Două manifeste pentru aceleași fișiere și conținutul deduplicat ocupau 139.264 bytes în SQLite. A doua versiune a adăugat zero bloburi. Un export al unei versiuni a ocupat 87.056 bytes cu certificatul de test și a trecut decriptarea și toate cele 22 de checksumuri. Dimensiunile depind de conținut și certificat.
- **Recuperare D1.** Exercițiul local a comparat 300 de tabele după restaurare și a verificat integritatea și cheile străine. O probă de recuperare la furnizor rămâne o operațiune separată.
- **Procesare în browser.** Testul înlocuiește lotul de imagini, verifică revocarea ambelor URL-uri și închiderea ambelor bitmapuri. Consumul de RAM în MB pe dispozitive fizice rămâne nemăsurat.
- **Consolidare.** PR #203 la `7b1185fc` corectează și fixture-ul de abonament pentru prima dimineață din lună. A fost preluată aceeași versiune a fișierului. `git merge-tree` a construit arborele ipotetic fără conflicte. Repetă verificarea pentru reviziile finale, inclusiv pentru modificările încă locale în worktree-ul Studio.
- **Stare externă.** Pagina principală și sitemap-ul aveau răspuns HTTP 200 la HEAD. Nu există aici o probă a indexării, a conectării contului Drive, a cotei rămase ori a facturii. Pentru raportul real GSC lipsește tokenul temporar autorizat. Accesul live la backup impune cont, folder, destinatar și probă de restaurare.
- **Faze rămase.** Evaluează sursele comerciale suplimentare per client, rutele AI externe și procesarea specializată după confirmarea unei operațiuni care are nevoie de ele. Integrarea agenților cu incidentele, monitorizarea periodică, evidența costului real și politica de ștergere/avertizare per clasă au încă nevoie de implementare și validare. Cele șapte controale ASVS FAIL și 278 neverificate din matricea existentă rămân vizibile separat.

Raportul operațional `health` citește coada existentă la momentul rulării.
AVY Capacity și AVY Incident pot utiliza numărul de joburi scadente, prima
scadență, execuțiile în curs și rezervările de execuție expirate. Când citirea
eșuează, raportul marchează capacitatea indisponibilă. Fluxul existent păstrează
raportul și notifică destinatarii autorizați ai rulării.

În PR #203, politica Studio la revizia analizată stabilește cel mult 2 MiB per
obiect, 10 fișiere și 10 MiB per Workspace, 100 MiB cumulat per proiect și trei
revizii anterioare pentru text. Rezervările expiră după 10 minute. Valorile sunt
limite de produs pregătite pe branch și se subordonează bugetelor mai mici.
Staging-ul cu două sesiuni, emitentul acceptat de Supabase și verificarea HTTP
sunt dovezi distincte. [Specificații și tracker Studio](https://github.com/Prometheus1833/avyrontech/blob/7b1185fcde21469dc22d771abd90384b827a2680/docs/avy-studio/IMPLEMENTATION.md)

Pentru Social Studio, vechiul statut R2 consemna o scriere reușită. Formatul 44
trimite un checksum nativ și verifică prin HEAD dimensiunea, versiunea și digestul
R2. GUI identifică înregistrările anterioare, iar descărcarea verifică și obiectele
vechi. Proba offline workerd/R2 a executat crearea și recuperarea JSON cu registru
D1 sintetic. [Contractul R2](https://developers.cloudflare.com/r2/api/workers/workers-api-reference/)

### Predare pentru branch-ul de release

Cele trei suite Operations, Avy Skills și Staff Chat pornesc fiecare de la un
șablon SQLite creat din migrările reale și copiază baza pentru fiecare caz.
Au trecut 174 de teste împreună în 90,35 secunde pe mașina de dezvoltare.
Testele arhivei verifică și rollback-ul la căi duplicate sau incompatibile.
Pentru reproducere după buildul Pages:

```sh
node --test scripts/search-console-report.test.mjs scripts/social-studio-archive.test.mjs
node scripts/test-social-backup-runtime.mjs
npm run test:providers:runtime
python3 scripts/verify-local-restore.py
```

La consolidare, rulează verificările PR pe revizia comună și consemnează separat
proba de restaurare externă, rezultatele GSC cu acces autorizat și testul de
izolare între doi clienți Studio. Niciuna dintre aceste trei dovezi de cont nu
este furnizată de fixture-urile locale.
