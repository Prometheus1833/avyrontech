# Consum Cloudflare și sănătatea integrărilor

## Verificare și revenire

1. Colectează câte o zi UTC pentru cotele contului și o zi Europe/Bucharest pentru raportare. Compară aceeași perioadă, același cont, același script și aceeași categorie de evenimente. Folosește GraphQL pentru invocări, rezultate CPU și operațiuni facturabile, iar Billing pentru cost. O invocare de consumator este un lot. Citirile, scrierile, confirmările și retryurile din Queue au contoare proprii.
2. Compară șapte zile complete după o eventuală lansare. Verifică separat coada, subcererile, cronurile, autentificarea, checkoutul, livrările Surveys, notificările și dashboardul. Compară ratele pe încărcare de pagină și pe minut vizibil. Verifică `HIT` și `MISS` pe răspunsul public, apoi repetă cu cookie, Authorization, Origin și limbile RO/EN.
3. Verifică D1 Insights pentru cele două UPDATE-uri de recuperare editorială cu `status='generating'` și `updated_at<=?`. Indexul parțial poate reduce scanarea și adaugă întreținere numai cât timp rândul este în starea `generating`. Lasă indexul în baza de date la rollback de cod. Dacă indexul însuși cauzează o regresie măsurată, elimină-l printr-o migrare ulterioară aprobată. Pentru timer, cache și Queue, revino la commitul anterior. TTL-ul configurației publice a promptului este 45 s în răspuns.
4. Menține `run_worker_first` când răspunsul depinde de hostname, redirect canonic, verificări ale perimetrului administrativ sau statusuri 404/403/500/503. Binding-ul de assets posibil în interiorul Workerului economisește un origin fetch, însă invocarea a avut deja loc. Într-un frontend public separat, testează excluderea limitată la fișiere imuabile din `/assets/` și la fonturi publice verificate. Verifică de pe fiecare host inclusiv previews, 404, exact redirecturile, anteturile și navigarea la URL-uri autentificate înainte de o schimbare externă. Cache API local reduce citiri D1 și latență. Eliminarea invocării necesită servire înainte de runtime.

## Verificare operațională

`scripts/check-cloudflare-consumption.mjs` citește contul prin GraphQL și Queue Metrics. Pentru conectorii selectați citește `last_sync_at` din D1, actualizat de reconcilierea de referințe numai după încheierea cu succes. Diferențele, lipsa unui succes și lipsa accesului apar distinct. Verificarea stării unei integrări manuale are sens numai când aceasta are un interval de operare stabilit. Semnalul Stripe nu măsoară livrarea webhookurilor sau încasarea.

Configurează în executorul de monitorizare existent un token dedicat, cu acces la datele analitice și la metricile cozilor din contul țintă. Adaugă D1 Read pentru verificările opționale `sync` și `trendyol`. Păstrează datele de configurare private în executor. Structura fișierului primit de script este următoarea.

```json
{
  "accountId": "<id cont>",
  "queues": [
    { "id": "<id coadă>", "name": "avyron-async-jobs", "warnMinutes": 15, "criticalMinutes": 30 },
    { "id": "<id DLQ>", "name": "avyron-async-jobs-dlq", "deadLetter": true }
  ],
  "sync": {
    "databaseId": "<uuid D1>",
    "maxAgeMinutes": { "stripe": 1440 }
  },
  "trendyol": {
    "databaseId": "<uuid D1 Cutiuța Magică>",
    "orders": { "warnMinutes": 30, "criticalMinutes": 60 },
    "finance": { "warnMinutes": 360, "criticalMinutes": 540 }
  }
}
```

Pornește scriptul cu secretul `AVY_CF_MONITOR_TOKEN` în mediu și calea configurării ca argument. Rulează întâi manual. Programează-l la 5 minute în executorul existent. Trimite către canalul intern confirmat incidentele noi și rezolvările, cu deduplicare după cont, metrică și Worker, coadă sau furnizor. Codul 0 indică măsurători disponibile și sub prag, 1 indică prag atins, iar 2 indică o măsurătoare indisponibilă. Pierderea execuției monitorului însuși necesită un heartbeat în executor. Citirile monitorului folosesc API-ul de administrare Cloudflare și rulează independent de Worker.

| Semnal | Atenționare | Urgent |
| --- | --- | --- |
| Invocări Workers, zi UTC | 25.000 | 80.000 |
| Operațiuni Queue, zi UTC | 6.500 | 8.500 |
| Operațiuni Queue, ultimele 5 minute | 750 | 1.500 |
| D1 rânduri citite, zi UTC | 2 milioane | 4 milioane |
| D1 rânduri scrise, zi UTC | 40.000 | 80.000 |
| Limită CPU / cron eșuat, o oră | 1 | 3 |
| Cel mai vechi mesaj AVYRON | 15 min | 30 min |
| Cel mai vechi mesaj comercial Cutiuța Magică | 60 min | 75 min |
| DLQ | Orice mesaj | Orice mesaj persistent în DLQ |
| Ultimul sync reușit | După intervalul operațional asumat per integrare | Conform impactului comercial |
| Ultima fereastră completă Trendyol, comenzi | 30 min | 60 min |
| Ultimul ciclu complet Trendyol, deconturi | 6 h | 9 h |

La 11 decembrie 2026, cota a crescut de la aproximativ 79% la 100% în cinci minute. Alerta de vârf include primele trei cozi după numărul de operațiuni. Pragurile de vârf sunt provizorii și se ajustează după o săptămână fără incidente. Vârsta comercială include marja pentru livrările intenționat amânate până la 50 de minute. Pragurile de sincronizare se aplică numai automatizărilor Trendyol active. Verificarea comenzilor urmărește finalizarea întregii ferestre, inclusiv în timpul recuperării istorice.

Pragurile de volum folosesc săptămâna auditată și lasă marjă sub limitele Free. Pragurile de vechime sunt inițiale, ancorate în cadența de 15 minute și într-un backlog observat gol la verificare. Recalibrează-le după o săptămână de vârstă măsurată. Pentru o coadă comercială cu confirmare în câteva secunde, pornește cu 5 și 15 minute. Inspecția DLQ se face fără ack automat. Corelează cu outboxul și confirmarea furnizorului înainte de replay, apoi refolosește cheia de idempotency a evenimentului existent. Păstrează evidența și a evenimentelor care necesită intervenție înainte de expirarea retenției. Cererile webhook rămân autentificate prin mecanismul furnizorului și trec fără provocări interactive.

## Aplicare WAF și rate limiting

Validează ruta și hostul real din inventar, clasifică cererile pe metodă, status, periodicitate și semnalele furnizorului pentru crawlere verificate. O sondă pentru o tehnologie absentă justifică o excludere exactă doar după confirmarea că URL-ul nu deservește o aplicație sau integrare a clientului. Păstrează în afara regulii webhookurile, crawlerele verificate și sondele proprii. Pentru login și resetare folosește distinct IP plus identificator hash-uit. Pentru formulare folosește limita per rută și IP sub controlul CAPTCHA existent. Pentru upload și operațiuni costisitoare folosește identitatea ori organizația, dimensiunea și concurența. Pentru căutare folosește IP pentru anonim și identitatea pentru autentificat. Dimensionează pe percentila vârfurilor legitime pe cheie și fereastră, cu marjă pentru IP-uri partajate. Verifică mai întâi rapoartele 429, călătoriile normale și ferestrele de retry. Nu deduce o limită per utilizator din totalul zilnic al unei rute.

[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [Queues metrics](https://developers.cloudflare.com/queues/observability/metrics/) · [Cloudflare monitors](https://developers.cloudflare.com/notifications/monitors/)
