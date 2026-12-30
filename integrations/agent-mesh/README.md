# AVYRON Agent Mesh · faza 01

**Stare la 20 decembrie 2026.** Biblioteca locală poate coordona revizuiri interne pe rutele AVYRON OS. Administratorul înscrie o identitate cu scop precis, planifică o activitate și primește rezultatul împreună cu proveniența lui. Faza livrează această buclă verificată pe date de test. Conectarea prin internet, înscrierea stațiilor reale și aprobările din dashboard aparțin etapei următoare.

- [Audit, agenți, matrice de reutilizare și costuri](../../docs/audits/AGENT_MESH_PHASE_01.md)
- [Pregătirea Windows Operations Node](./windows/README.md)
- [Specificația de pornire pentru faza 02](#mandat-pentru-faza-02)

## Mac, Windows și USB · pilot local, 30 decembrie 2026

**Ce funcționează acum.** Pe Mac se poate verifica spațiul local, numărul de discuri externe și semnalul de disponibilitate către un Bridge de test. Transportul HTTP a fost verificat pe 127.0.0.1. Validarea JWT folosește chei de test. Windows, conectarea prin Cloudflare și Android fizic rămân de verificat. Nu există un serviciu activ în fundal. Niciun program nu este lansat la autentificarea utilizatorului.

**Model de lucru.** Un singur coordonator deține registrul și consimțămintele. Ambele stații pot fi executori. Fiecare solicită activități pentru identitatea proprie și trimite progres și rezultate. Se poate inversa poziția coordonatorului într-un laborator separat. Nu folosi două registre active pentru același flux. Dacă laptopul găzduiește coordonatorul, păstrează registrul privat în Avyron/Sistem pe HDD-ul confirmat. Oprirea coordonatorului întrerupe legătura. Nu folosi SQLite de pe un share și nu replica fișierul live. Pentru disponibilitate independentă de ambele stații rămâne necesar coordonatorul Cloudflare din faza 02.

### Verificare locală, fără rețea și fără credențiale

Cu Node 22.18+ sau 24, rulează din repository sau din pachetul cu aceeași structură de fișiere.

```sh
node integrations/agent-mesh/host.mjs inspect
```

- Mac folosește spațiul directorului curent și inventarul fizic extern al sistemului. Un disc extern nu este automat un HDD USB.
- Windows numără discurile USB online care nu sunt de sistem și candidații între 950 și 1050 GB. Confirmă fizic HDD-ul și tipul de mediu conform [procedurii Windows](./windows/README.md). Inventarul nu validează volumul, litera sau proprietarul.
- Modul `verify` citește prin stdin un obiect JSON local UTF-8 de maximum 64 KiB, furnizat exclusiv de administrator. Pe Mac folosește `workspace` cu rădăcina absolută. Pe Windows folosește `windows` cu `driveLetter`, `expectedDiskId`, `clients` și `projects`. Apelul fix către VerifyWorkspace recitește discul, structura, drepturile rădăcinii și regulile. Fără copieri, modificări de alimentare sau selecție automată.
- Nu introduce inventarul în Git, argumente de proces sau taskuri. Un raport local nu confirmă conectivitatea cu cealaltă gazdă. Pe Windows folosește aceeași versiune de OperationsNode.ps1 și AGENTS.md cu care s-a pregătit spațiul. Nu trece peste o regulă locală modificată.

### Telefoane și tabletă

Un dispozitiv USB este atașat unei singure gazde la un moment dat. Pentru dispozitive multiple folosește un hub de date alimentat corespunzător. Pentru lucru de pe celălalt calculator, trimite sarcina la gazda cablului. Nu expune ADB, USB/IP, partajări de disc sau desktop la internet.

Pe dispozitive Android dedicate testării, proprietarul poate autoriza individual gazda după verificarea solicitării afișate pe ecran. [Android pe hardware real](https://developer.android.com/studio/run/device) și [comenzile ADB](https://developer.android.com/tools/adb). În lipsa aprobării lasă depanarea oprită. ADB acordă calculatorului drepturi mai ample decât operațiile de aici. Păstrează telefoanele personale în afara pilotului până la o decizie explicită.

Politica locală poate include `android` cu `adb` (cale absolută către utilitarul oficial verificat) și `serials` (lista privată a dispozitivelor necesare acestui grant). Folosește un server ADB local autorizat. Inspectorul verifică starea și corespondența transportului USB. În lipsa câmpului USB acceptă numai selecția fizică unică prin -d cu serie confirmată. La ambiguitate, stare offline, neautorizată sau dispozitiv absent, execuția se oprește. Seriile sunt indicii de selecție locală, fără valoare de acreditare. Raportul local include doar numărul de dispozitive aprobate disponibile. Nu citește conținut, nu instalează aplicații și nu simulează atingeri. Nu există control iOS.

### Pilot între stații

1. Confirmă contul AVYRON, aplicațiile Access, politicile, tunelurile, domeniile și costurile înaintea oricărei activări. Nicio rută publică nu este creată în acest PR. Folosește un mediu de test aprobat, distinct de domeniile site-urilor. [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) pornește conexiunea din interior. Limitează destinația la 127.0.0.1 pe portul local al pilotului, exclusiv calea /v1/executor. Închide celelalte căi. Configurează [Service Auth](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/) exclusiv pentru identitatea stației, fără Bypass sau cookie de browser. Folosește audiență, grant, secret și listener distincte pentru fiecare identitate. Nu trimite secrete prin chat.
2. Pe coordonator deschide Bridge cu un catalog local autorizat și registru privat. Folosește `admin.provision` după validarea proiectului și rutei. Păstrează grantul în depozitul de secrete al stației. Construiește `authorize = accessPolicy(team, audience, grantHash)` cu numele echipei, AUD și SHA-256 hex al grantului. `await listenLocal({enabled:true,executor,authorize,port})` întoarce serverul local. `transport.mjs` verifică [JWT Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), apoi Bridge verifică grantul. Doar operațiile executorului sunt accesibile. Funcția de autorizare injectată în teste rămâne exclusiv în laborator.
3. Pe executor construiește `executor = remoteExecutor({origin,clientId,clientSecret})` pentru originea HTTPS fixă din configurația privată. Apelează `await runHost({executor,token,policy,cycles:1})` din host.mjs. Verifică semnalul în `admin.devices(project)`. Fără preview se transmite doar starea resurselor. Cu `preview: {project,html,css}` pe un sistem suportat, stația poate executa revizuiri Playwright primite prin Bridge pentru exact resursele locale aprobate. Windows 10 rămâne în modul de verificare a resurselor. Nicio comandă, cale sau pagină web primită prin rețea nu este executată.
4. După proba inițială permite sesiuni în prim-plan cu 1–480 cicluri, la cel puțin un minut distanță, cu un executor per grant. Oprirea înainte de ciclul următor se face prin AbortSignal. La lipsa unei dependențe executorul cere `unavailable`. Bridge invalidează semnalul și suspendă sarcinile active sau în coadă ale acelui grant. După reconectare cere resume și o nouă aprobare. Dacă și rețeaua lipsește, coordonatorul află prin expirarea semnalului și a lease-ului. Verifică starea înainte de reluare. Protecțiile sunt la punctele de control ale executorului local de încredere, fără atestare hardware continuă.
5. Pentru acceptare verifică cererile neautorizate, expirarea, retragerea dispozitivului, schimbarea HDD-ului, scoaterea cablului și repornirea. La oprire folosește `admin.emergency(true)` sau `admin.revoke(device)`, oprește sesiunea, închide serverul cu `server.close()`, retrage identitatea Access și ruta de test, apoi revocă autorizarea USB pe dispozitiv. Păstrează istoricul. Nu activa servicii permanente înainte de validarea fizică.

## Stația operațională și Playwright · 30 decembrie 2026

[Configurarea Windows](./windows/README.md) pregătește Avyron Agency și regulile pentru Codex și Muse. Dot, Gemini și Claude sunt rezervate pentru etape viitoare. Dispozitivele mobile se înscriu separat după stabilirea drepturilor.

`reviewPreview` din `playwright-review.mjs` consumă un singur lease eligibil pentru `ai-prod-content/render_spec_review`. Gazda depune un task cu aprobare explicită și folosește `previewReference(project, html, css)` drept brief. Executorul verifică din nou referința înainte de pornire. Orice diferență de proiect, operație sau conținut cere o nouă decizie. Fiecare dimensiune folosește un context Chromium separat, fără scripturi în pagină sau acces la internet. Raportul din registru include dimensiune, depășirea lățimii, titlu, H1, imagini fără alt și controale vizibile fără etichete. Testele interactive ale site-ului folosesc în continuare `npm run test:e2e`.

După buildul Pages și instalarea Chromium folosește `node --test integrations/agent-mesh/playwright-review.test.mjs`. Pe Windows 10 rulează proba pe Mac sau în CI. Rularea nativă pe PC cere o versiune Windows acceptată. [Cerințele Playwright](https://playwright.dev/docs/intro)

## Verificare

Din rădăcina repository-ului, cu Node 22.18+ sau 24 și utilitarul `sqlite3` cu JSON și FTS5:

```sh
node --test integrations/agent-mesh/bridge.test.mjs
```

Testele construiesc un catalog de referință din migrările existente într-un director temporar, îl deschid read-only pentru Bridge și folosesc un registru nou pentru execuții. Nu necesită conturi, fișiere .env sau acces la internet. Configurația implicită a `openBridge` refuză pornirea. Setarea `enabled: true` este un argument al gazdei locale de încredere. Nicio rută a Workerului sau a dashboardului nu importă modulul.

Pentru un catalog SQLite local autorizat, `node integrations/agent-mesh/inventory.mjs <catalog.sqlite>` listează slugs, stări, numere de proiecte și rute eligibile. Citirea se face cu `readOnly:true`. Sursa poate fi un fixture. Raportul identifică explicit sursa locală.

## Limita de încredere

Gazda deține două obiecte returnate de `openBridge({enabled, ledger, catalog})`. `admin` reprezintă administratorul local. `executor` validează un bearer individual cu expirare și revocare la fiecare operațiune. Biblioteca nu constituie o graniță între programe neautorizate care ar avea deja acces la proces sau la fișierul SQLite. Pentru un transport viitor, gazda păstrează exclusiv `admin`, verifică sesiunea, MFA, capabilitatea OS și apartenența la proiect înainte de a apela o metodă. Nu transmite handle-uri SQLite sau obiecte JavaScript executorului. Protejează registrul local cu ACL și stocarea criptată a sistemului înainte de orice date reale.

`registry.mjs` rezolvă proiectul și organizația, agentul activ și versiunea aprobată, asocierea `ready`, ruta `review/codex_review`, politica zilnică și kill switch-urile. Un proiect gestionat pentru un client are nevoie de o organizație identificată și activă. O schimbare a organizației invalidează grantul existent. Un agent devine eligibil prin registrele native. Înregistrarea dispozitivului leagă un agent, o rută și un proiect. Extinderea la alte scopuri cere un grant administrativ distinct. Sursa externă, promptul și rezultatul nu au autoritatea de a modifica granturile.

## Contractele Agent Bridge v1

Contract de apel local. Momentele sunt milisecunde UTC, fusul este IANA, identificatorii sunt opaci. Erorile de domeniu sunt coduri stabile precum `unauthorized`, `invalid_lease`, `scope_changed`, `route_unavailable`, `budget_exhausted`, `emergency_stop`. Un adaptor de transport trebuie să transforme erorile interne în coduri fără stack, SQL sau detalii sensibile.

| Operație | Date și rezultat | Regula de acces |
|---|---|---|
| `admin.provision` | `{project, agent, operation, device, ttlMs?}` → token returnat o singură dată | Gazdă administrativă. Verifică ruta canonică la înscriere. Un ID de grant existent este refuzat. |
| `admin.revoke(device)` | Revocă identitatea și anulează lucrările neterminale ale dispozitivului | Revocarea este permisă inclusiv în emergency stop. |
| `executor.heartbeat` | `(token, freeBytes, {ramFree?,cpuPercent?}?)` → `{available}` | Semnalele sunt declarate de executor. Spațiul redus suspendă lucrările eligibile și produce eveniment pentru administrator. |
| `admin.schedule` | `{project,device,origin,brief,due,zone?,priority?,skill?,dependency?,count?,intervalMs?,requiresApproval?}` → lista ID-urilor | `origin` identifică o activitate a schedulerului revizuirilor. `brief` este referința instrucțiunilor aprobate pentru proiect. Rezolvarea conținutului privat se face de gazda autorizată. |
| `executor.claim(token)` | Următorul task datorat → ID, proiect, agent, operație, referința brief-ului, skill și versiunea publicată, lease și expirare, sau null | Un singur task activ pe dispozitiv. Se verifică aprobare, dependență, prospețimea heartbeatului, quota și capacitatea. |
| `executor.progress` | `(token,id,lease,percent)`, 0–99 monoton în aceeași încercare | Verificare la fiecare actualizare. |
| `executor.complete` | `(token,id,lease,text)` → ID material | Înregistrează rezultatul, proveniența și finalizarea într-o singură tranzacție. Replay identic după pierderea răspunsului returnează același ID. |
| `executor.requestApproval / reportError` | `(token,id,lease)` | Invalidează lease-ul. Solicitarea cere o decizie nouă. Eroarea declanșează retry cu backoff sau eșec terminal. |
| `admin.control` | `(project,id,'approve' / 'suspend' / 'resume' / 'cancel')` | Reluarea revine la aprobare. Suspendarea și anularea invalidează lease-ul imediat. |
| `admin.emergency(boolean)` | Oprire sau reset administrativ. `systemHistory()` dă istoricul global. | Blocare persistentă pentru lucru și înscrieri. Lease-urile în curs sunt suspendate. |
| `admin.calendar(filters?,view?)` | Activități, condiții, stare, progres, recurență și ID rezultat | Vederi master, project, agent și content. Filtre pe proiect, client, agent, dispozitiv, operație, stare. Project și agent cer filtrul aferent. |
| `admin.devices(project) / history(project) / material(project,id)` | Stare hardware, evenimente ordonate, metadata și conținutul rezultatului | Citire de administrator, limitată la proiect în contract. ID-ul unui material din alt proiect returnează null. |

**Idempotency și concurență.** Cheia activității este `(project,origin)`, iar cheia apariției este `(series,occurrence)`. O schimbare semantică la aceeași cheie este refuzată. `BEGIN IMMEDIATE` serializează claim-ul, decizia, finalizarea și auditul între conexiuni. Lease-ul expiră după 5 minute. La următorul claim eligibil, executorul recuperează lease-urile expirate, așteaptă 1 sau 2 minute după eșec și se oprește după cel mult 3 încercări. Idle nu declanșează polling în fundal. Pentru sarcini mai lungi decât lease-ul trebuie proiectată reînnoirea autorizată înainte de activare.

**Calendar și limite.** Programare unică sau serie finită, maximum 31 de apariții la interval absolut. Fusul determină afișarea. Recurența la aceeași oră civilă peste schimbările DST și RRULE arbitrar cer planificatorul nativ sau o extensie verificată. Fiecare apariție are aprobare și istoric proprii. Ruta poate impune aprobare chiar dacă autorul nu o cere. Limita pe agent și operație este cea din catalog, comună dispozitivelor pilotului. Se contorizează fiecare claim, inclusiv retry. Maximum 60 de apeluri autentificate pe minut și grant per proiect. Pentru o integrare distribuită, rezervarea comună în Cost Guard trebuie să includă și alți consumatori ai aceleiași rute.

**Proveniență și stocare.** Pilotul acceptă text de revizuire de până la 256 KiB. Locația logică este perechea proiect/ID din `artifacts` în registrul privat. Acesta păstrează ID-ul, taskul, agentul creator, versiunea, checksum SHA-256, mărimea reală UTF-8, momentul, starea, drepturile și retenția. Materialul se scrie ca BLOB. Proprietarul nu trimite nume de fișiere, căi UNC ori directoare. Datele externe rămân conținut inert și nu se execută. Nu există deschidere de căi de către executor, extragere de arhive sau ștergere. Politica inițială este `hold`. Într-o etapă viitoare, orice ștergere permisă trebuie să verifice creatorul, registrul, retenția și lipsa unei aprobări/publicări/protecții importante. La spațiu redus se suspendă activitatea și administratorul vede evenimentul `low_storage`. Nicio curățare automată.

**Audit și identitate.** Registrul păstrează hashul tokenului și al lease-ului. Evenimentele includ doar ID-uri și tipuri controlate. Tokenurile, materialele, instrucțiunile, mesajele și căile personale nu intră în log. Materialele pot conține date private și rămân accesibile numai în contextul autorizat. Deciziile umane folosesc fluxul de aprobare. Pentru o viitoare PWA, autentificarea, schițele de document și notificările provin din modulele OS. Pentru o integrare MCP se expune numai lista operațiilor de executor aprobate, cu grant explicit. Faza 01 nu are server MCP, shell generic sau port de ascultare.

## Mandat pentru faza 02

> Continuă AVYRON Agent Mesh de pe cel mai recent main și din PR-ul acestei faze. Citește AGENTS.md, proiectul de continuitate, acest contract, auditul și pachetul Windows. Verifică starea PR-ului și revizia testată înainte de a prelua codul. Păstrează serviciul în Cloudflare. Supabase rămâne pentru spațiile clienților. Nu importa conversații și nu duplica agenții, calendarele sau registrele existente.
>
> Într-un branch dedicat, proiectează adaptorul pentru Workerul AVYRON în preview izolat, implicit oprit. Reutilizează sesiunea și MFA ale OS, projectAccess/capabilitățile, operator bindings, Approval Center, Notification Center și reserveAiCost cu cheie de idempotency per apariție. Identifică proprietarul fiecărei operații și propagă revocarea înainte de orice lease sau acces la material. Pentru concurența Cloudflare, implementează o tranzacție echivalentă în mecanismul de coordonare disponibil și demonstrează fencing și deduplicare între două execuții. SQLite local nu se copiază pur și simplu în handlerul Worker. Nu modifica baze sau bindinguri remote fără autorizare separată.
>
> Începe cu o singură revizuire internă pe o rută ready din registru și un proiect de test. Leagă referința brief-ului și revizia skillului de resurse aprobate în acel proiect. Introdu rezultatul ca draft privat, cu checksum și permisiuni. Testează pierderea răspunsului după commit, revocarea în zbor, schimbarea apartenenței la proiect, stop global, epuizarea bugetului, disc absent și două proiecte izolate. Adaugă un panou minimal în dashboard numai după acceptarea contractului. Validează pe desktop, Android și iOS înainte de o PWA.
>
> Pe AVY-WIN-OPS rulează întâi inspecția locală autorizată. Confirmă HDD-ul, ACL-urile, ESU comercial aplicabil și actualizările. Verifică pe Windows reparse points, înlocuirea discului și deschiderea atomică într-un workspace nou înainte de a scrie fișiere ca executor. Documentează rollback-ul și testează-l cu date fictive. Păstrează stația deconectată de conturile clienților până la acceptare. Dot poate avea o vedere administrativă numai după grant explicit. Nu reactiva automatizările, nu crea postări reale și nu conecta furnizori plătiți. Livrează dovezile, costurile măsurate, limitele și PR-ul pentru revizie înainte de orice merge sau deploy.
