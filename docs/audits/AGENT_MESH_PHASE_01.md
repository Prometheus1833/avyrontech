# AVYRON Agent Mesh · audit și decizie de arhitectură

**20 decembrie 2026 · bază GitHub main `5395a746`.** Workerul și D1 existente sunt sursa operațională pentru proiecte, agenți, permisiuni și rute. Faza 01 adaugă un registru local izolat pentru activități distribuite și rezultate de revizuire. Supabase rămâne în principal pentru spațiile clienților și este exclus din serviciul Mesh, inclusiv din backlogul său de execuție, memorie și fișiere. [Implementare, contracte și mandatul următor](../../integrations/agent-mesh/README.md)

## Surse și inventar reproductibil

Baza de referință este main la `5395a746`, cu PR-urile #203–206 integrate. Punctele de intrare sunt README, AGENTS, PROJECT_CONTINUITY, PROJECT_GLOSSARY, AVYRON_OS_PRODUCT_MODEL și AVY_SKILLS. Codul Worker, migrările SQL, configurația Wrangler și suitele de integrare documentează implementarea. Registrul nativ și inventarul accesibil operatorului stabilesc starea curentă. Raportul operațional complet a fost livrat separat proprietarului.

Migrările versionate definesc agenți pentru conversație publică, conținut, lead-uri, finanțe, audit de cunoștințe, descoperire Engine, marketing, sondaje și Travel Chapters. Pe catalogul local reconstruit, șapte rute ale agentului `ai-prod-content` și una a agentului `leads` satisfac filtrele Bridge. Testul verifică retragerea eligibilității după dezactivarea rutei. Nu este necesară o personalitate AI nouă. Un agent devine eligibil numai în urma verificării versiunii, proiectului, organizației, asocierii, executorului și opririlor administrative. `inventory.mjs` produce inventarul catalogului autorizat la momentul citirii.

Un chat de dezvoltare, un skill, o automatizare locală și un agent din registrul D1 au identități și permisiuni distincte. Fiecare calendar existent își păstrează proprietarul. Înainte de preluarea unei apariții se verifică proiectul, canalul, materialul, revizia, fusul și ID-ul furnizorului. O livrare cu rezultat necunoscut intră la reconciliere. Cheia unică din registrul local protejează activitățile aceluiași proprietar. Deduplicarea între furnizori independenți necesită confirmare de la destinație.

## Matrice de reutilizare

Cuvântul „implementat” de mai jos descrie codul inspectat. Activarea în cont și conectarea dispozitivelor au cicluri separate de acceptare.

| Componentă | Stare și sursă verificabilă | Decizie în această fază |
|---|---|---|
| OS, acces staff/admin, Command Center | Implementate în `src/components/dashboard/dashboardNavigation.ts`, `DashboardSearch.tsx`, `OperationsConsole.tsx`, `CodexOperatorControl.tsx`; control acces în `authorization.ts`, `aiProjects.ts`. | Viitorul AVY Control se integrează în Operations Console din dashboardul intern. Folosește navigarea autorizată și sistemul vizual existent. Nicio schimbare UI acum. |
| Universal Search și Collaboration Engine | Căutarea din dashboard, `projectChat.ts`, `ProjectConversations.tsx`, `collaborators.ts` și reviziile Studio acoperă funcții parțiale. Specificația Studio descrie un motor transversal mai extins. | Căutare filtrată pe drepturi și handoff cu referințe. Controlul conversațiilor private rămâne indisponibil. |
| AVY AI, AVY Prod, Knowledge Auditor | `aiOs.ts`, `agents/AvyronAgentRuntime.ts`, `aiProjects.ts`, `knowledgeRetrieval.ts`, registrele D1 și versiunile aprobate. Starea agentului se citește din registru. | Bridge citește proiecte, organizații, agenți, asocieri și rute reale. Un nou chatbot sau un al doilea registru de personalități ar dubla funcțiile existente. |
| Avy Skills | `skills.ts`, `skillRuntime.ts`, `avy_skills`, versiuni și resurse aprobate. | Versiune publicată fixată la programare și reverificată la preluare și raportare. Accesul la conținutul brief-ului se validează în adaptorul OS. |
| CRM Leads și Leads Agency | `leads.ts`, `leadFollowUps.ts`, `leadsAgency.ts`, `agent_operator_bindings`, ruta `exact_thread_review`. | Revizuire în scopul proiectului. CRM deține conversația, aprobarea de contact și livrarea. |
| Media Manager și Document Center | `media.ts`, `documentCenter.ts`, `documentPolicy.ts`, R2 FILES/MEDIA, backup separat. | Obiecte locale private cu checksum pentru rezultatele pilotului. Un transfer ulterior în R2 cere ACL, scanare, stare aprobată și referință la versiune. Drive numai documente esențiale/backup selectiv. |
| Approval Center, notificări, audit | `approvalCenter.ts`, `notifications.ts`, `NotificationCenter.tsx`, `ai_project_events`. | Evenimente locale structurate, inclusiv lipsă spațiu. În faza următoare adaptorul OS transmite evenimente deduplicate și revalidează aprobatorul. |
| Cost Guard, oprire, rate limiting | `aiCostGuard.ts`, `financePolicy.ts`, `agentRuntimePolicy.ts`, `ai_kill_switches`, limiter Worker. | Reutilizare directă a funcțiilor de decizie și a cotelor native pentru revizuiri locale. Pentru apeluri cloud este obligatorie rezervarea comună în `reserveAiCost`. |
| Product Registry | `productRegistry.generated.json`, catalogul comercial și `src/features/avyStudio/registry.ts`. | Referințe din proiect când există un produs real. Un SKU nu stabilește clientul sau drepturile executorului. |
| Scheduler, Queue, DO, cron | `asyncJobs.ts`, `operationJobs.ts`, `socialStudioScheduler.ts`, `wrangler.jsonc`. | Refolosire în adaptorul viitor. Preview și producția nu primesc cron, consumatori sau bindinguri suplimentare în această fază. |
| GitHub și Drive | Fluxul GitHub este versionat. `integrationAdapters.ts` și `operations.ts` conțin codul pentru conturi. | GitHub păstrează codul și continuitatea. Folderul de backup necesită grant specific și probă de restaurare. |
| Supabase, Studio client | `integrations/avy-studio/supabase/` aparține produsului și spațiilor existente. | În afara arhitecturii Agent Mesh. Nicio replicare, cheie, migrare, politică RLS sau configurare pentru serviciu. |
| Dispozitive și transport | Dispozitivele mobile și Windows sunt declarate de proprietar. Contractul demonstrat este local. Configurarea unui agent ca „activ” în catalog nu îl conectează la un dispozitiv. | Pachet Windows separat, transport outbound propus, PWA ulterioară și aprobare înainte de pilot hardware. |

## Furnizori AI și transfer

| Furnizor | API, MCP, CLI și remote | Programare, materiale, limite și acces autorizat |
|---|---|---|
| ChatGPT | Interfață disponibilă pentru lucru uman. API Platform are facturare separată. MCP/conectorii sunt condiționați de aplicație și cont. | Handoff manual cu fișier sau referință aprobată. Tasks și acces remote se verifică în cont înainte de delegare. [OpenAI billing](https://help.openai.com/en/articles/9039756-billing-settings-in-chatgpt-vs-platform) |
| Codex | CLI de dezvoltare. Fluxuri de lucru în repo, comenzi locale și integrare MCP documentate. Codex Remote pe MacBook/tabletă nu a fost probat. | Automatizări locale inventariate. Transfer prin branch/PR sau rezultat explicit al taskului. Accesul depinde de grant, plan și limitele contului. [Codex CLI](https://developers.openai.com/codex/cli/) |
| Gemini | Gemini API documentat, Gemini CLI documentează MCP. CLI opțional, cu acces de confirmat înainte de folosire. Acces API și acces remote propriu AVYRON neconfirmate. | Rezultate prin adaptor autorizat sau export manual după validare. Programare și cote ale proiectului neconfirmate. [MCP în Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) · [Limite API](https://ai.google.dev/gemini-api/docs/rate-limits) |
| Claude | API și Claude Code sunt rute distincte. Claude Code documentează CLI, MCP, remote și sarcini programate. CLI opțional, cu acces de confirmat înainte de folosire. | Eligibilitatea, exportul, bugetul și metoda de autentificare sunt neconfirmate pentru AVYRON. Nicio activare. [Documentație Claude Code](https://code.claude.com/docs/en/overview) |
| Muse | Produsul, API-ul, MCP, CLI, remote și drepturile de automatizare nu au fost identificate pentru acest cont. | Exportul, transferul, programarea și tariful rămân neconfirmate. |
| Dot | Coordonator propus pentru o vedere transversală autorizată. API/MCP/CLI, remote și control cross-chat nu sunt validate ca funcții ale contului. | Primește numai referințe și rezultate pentru scopurile aprobate. Niciun grant global sau sincronizare integrală de chat. |
| Workers AI / AVY | Binding, AI Core și Cost Guard în cod. Integrarea internă trece prin Worker. | Inferență zero în Mesh. Înainte de apel se verifică modalitatea, free-only, quota comună și rezervarea atomică. Anumite modele cer plată. [Tarifare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) |

### Social media

Registrul de canale native include Facebook, Instagram, Threads, LinkedIn și TikTok. Un adaptor citește starea din registrul proiectului și verifică separat contul la provider. Pinterest și Google Business Profile nu au rute de publicare confirmate în implementarea analizată. Metricool este un executor extern opțional, după verificarea brandului și a cotelor. Schedulerul de revizuiri interne nu poate publica.

Fluxul pornește din planul AVY Prod. Agentul creează materialul, îl salvează privat și îl trimite pentru revizuire în Media Manager. După aprobarea reviziei exacte, schedulerul responsabil rezervă apariția. Publicarea autorizată este urmată de confirmarea ID-ului la provider, raportare și arhivare. Pilotul acoperă revizuirea și stocarea rezultatului. Reconcilierea livrării folosește aceeași destinație și aceeași revizie înainte de orice retry. Materialele publicate și aprobate se păstrează.

## Dispozitive și cost

| Dispozitiv | Rol și limite |
|---|---|
| AVY-MAC-DEV | Codex, Git, audit, test și coordonare tehnică. Identitatea fizică se verifică înainte de înscriere. Nicio instalare VS Code sau curățare de disc. |
| AVY-WIN-OPS | Nod de execuție pentru activități aprobate, un job simultan. Director nou exclusiv pe USB, ACL restrâns, fără fallback pe SSD. Acceptarea ESU și a căilor pe Windows precede conectarea. |
| AVY-LENOVO-CONTROL | Tabletă Android de control. Calendar, revizuire și aprobări proiectate pentru PWA. |
| AVY-IPHONE-CONTROL | Instrucțiuni, confirmări și notificări în aplicațiile autorizate. Modelul, capacitatea și accesul efectiv la distanță sunt neconfirmate. |

**Estimare incrementală.** Cu flagul oprit, serviciul generează zero invocări Mesh, joburi cloud, stocare R2 sau inferență. Pilotul local folosește resursele gazdei. Această estimare exclude consumul verificărilor punctuale de descoperire și minutele CI ale PR-ului. Exemplu pentru faza 02: un nod activ permanent cu heartbeat la 5 minute ar trimite 288 de cereri/zi; trei noduri ar trimite 864. La zece revizuiri zilnice, cu patru cereri de lucru fiecare, totalul ilustrativ pentru trei noduri este 904 cereri/zi, înainte de retry, autentificare și operații ale UI. Zece rezultate de 256 KiB înseamnă până la 2,5 MiB/zi, circa 75 MiB în 30 de zile, plus metadate. Pragul de spațiu se aplică discului extern. Pentru stocarea R2 se iau în calcul și operațiile de upload/citire.

Workers Free indică 100.000 de cereri/zi la nivel de cont. D1 Free indică 5 milioane de rânduri citite și 100.000 scrise/zi. Încadrarea în plan depinde de traficul existent, numărul de rânduri scanate, indexuri, CPU și rezervările concurente. Nu există rezervare de capacitate pentru Mesh și nicio factură nouă verificată. Măsoară pe preview citirile/scrierile, operațiile Queue, volumul R2 și neuronii înainte de activare. [Workers](https://developers.cloudflare.com/workers/platform/pricing/) · [D1](https://developers.cloudflare.com/d1/platform/pricing/) · [Queues](https://developers.cloudflare.com/queues/platform/pricing/) · [R2](https://developers.cloudflare.com/r2/pricing/)

## Verificare și trasabilitate

Testele Mesh acoperă înscriere, expirare și revocare, lipsă privilegii administrative pentru executor, task complet cu rezultat și audit, idempotency, două conexiuni la același registru, lease expirat, backoff, eșec terminal, slot unic, programare și filtrare, aprobare și emergency stop, izolare per proiect/client, schimbări de eligibilitate în catalog, limite, telemetrie, spațiu redus și protecția stocării. Au trecut 17 teste Mesh și 18 teste native pentru politica agenților, sincronizarea operatorilor/leads și schedulerul social. Typecheck și lint au trecut, cu patru avertismente React Fast Refresh în componente existente. Au trecut buildul static (executat în build:pages), Pages, Worker standalone și dry-run API. Scriptul PowerShell a trecut parserul oficial pe macOS și testul de contract pentru inspecție, volum greșit, reparse, creare exclusivă, WhatIf, setări AC și rollback cu un volum temporar și comenzi Windows simulate. Comenzile hardware, ESU, ACL-urile, junctions și revenirea pe Windows fizic rămân teste de acceptare pe dispozitiv.

| Fișier | Schimbare |
|---|---|
| `integrations/agent-mesh/bridge.mjs` | Serviciu local, executor, administrare și calendare |
| `integrations/agent-mesh/registry.mjs` | Adaptor pentru catalogul nativ și politici Cost Guard/agent |
| `integrations/agent-mesh/inventory.mjs` | Inventar de citire și eligibilitate, pe catalogul furnizat de operator |
| `integrations/agent-mesh/ledger.sql` | Schema exclusiv locală și separată de migrările OS |
| `integrations/agent-mesh/bridge.test.mjs` | Suită de integrare pe date de test |
| `integrations/agent-mesh/README.md` | Contractele, securitatea, politica de stocare și mandatul fazei 02 |
| `integrations/agent-mesh/windows/OperationsNode.ps1`, `windows/OperationsNode.Tests.ps1`, `windows/README.md` | Inspecție, pregătire ulterioară, revenire și acceptanță |
| `docs/audits/AGENT_MESH_PHASE_01.md`, `docs/PROJECT_CONTINUITY.md` | Audit, decizii și punct de continuare |
| `.github/workflows/verify.yml` | Execută testele izolate Mesh în verificarea existentă a PR-ului |
