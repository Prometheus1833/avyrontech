# Inventar Cloudflare și matrice de resurse

Inventar confirmat la 2026-09-10. Nu include valori de secrete,
tokenuri, identificatori de cont sau înregistrări de verificare email/DNS.

## Politica de consum și retenție · 1 decembrie 2026

Configurația propusă păstrează eșantionarea logurilor la 10% în producție
și aplică aceeași rată pentru preview și pentru frontendul standalone
`avyron-site`. Cele trei configurații elimină query string din URL în
telemetria platformei. Datele operaționale de audit din aplicație au propriul
ciclu de viață. Efectul asupra volumului se măsoară după release în pagina
Usage, pentru același interval și trafic comparabil.

`avyrontech` deservește domeniul public. `avyron-site` este frontendul
standalone care transmite cererile API către `avyrontech`. O retragere cere
verificarea consumatorilor workers.dev, Pages, a triggerelor de build și a
bindingurilor din alte servicii. Inventarul de mai jos este istoric.

| Date | Retenție și mecanism |
| --- | --- |
| PDF/DOCX generate ca draft | Exportul derivat expiră după 24 de ore. Mentenanța existentă elimină în loturi de până la 20 atât obiectele R2 cât și înregistrările expirate. Documentul sursă poate genera din nou exportul. |
| Material editorial temporar AVYRON WEB | Trei zile pentru material nereutilizabil în stările eligibile. Sarcina orară verifică referințele înainte de a elimina fișierele. |
| Upload multipart R2 nefinalizat | Regula de bucket abandonează părțile după șapte zile. |
| Exporturi aprobate, importuri, fișiere finale și copii de recuperare | Au politici proprii. Un TTL pe întregul bucket ar afecta și aceste clase. |

Observability Free include 0,5 GB de ingestie zilnică pe cont și șapte zile
de retenție de la 1 decembrie 2026. Workers Builds Free include 3.000 minute
pe lună. Minutele de build, cererile de runtime și volumul de loguri au contoare
distincte. [Observability](https://developers.cloudflare.com/observability/pricing/)
· [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/)

Schedulerul verifică outbox-ul pentru livrarea sondajelor înainte de a trimite
mesajul periodic în Queue. O livrare la termen, un lease expirat sau o eroare
de citire D1 păstrează traseul existent prin Queue. La 96 de intervale complet
inactive pe zi, plafonul teoretic economisit este 96 de mesaje și aproximativ
288 de operațiuni standard în absența retry-urilor. [Tarifare Queues](https://developers.cloudflare.com/queues/platform/pricing/)

## Workers și routing

| Resursă | Live | Config repo | Observație |
| --- | --- | --- | --- |
| `avyrontech` | activ, GitHub `main` | `wrangler.jsonc` | Worker central + assets |
| `avyrontech-preview` | activ, izolat, fără cron/rute custom | `env.preview` | AVYRON OS preview + assets |
| `avyron-email` | absent din lista live | `cloudflare/workers/email/wrangler.jsonc` | pregătit local, nu presupune deployment |
| `avyron.ro` | custom domain | declarat | canonic public |
| `www.avyron.ro` | custom domain | declarat | redirect la apex |
| `api.avyron.ro` | custom domain | declarat | API central |
| `app.avyron.ro/api/*` | route | declarat | numai API; frontendul rămâne separat |
| `avyron.eu/*` | route | declarat | DNS apex nu era proxied |
| `*.avyron.eu/*` | route | declarat | DNS wildcard lipsea |

Observabilitate: logs erau active; traces erau inactive. Activarea tracingului
este o schimbare live separată, cu impact de volum/cost, deci nu este inclusă
implicit.

## Storage

| Binding | Producție | Preview | Utilizare |
| --- | --- | --- | --- |
| `DB` | `avyron-db` | `avyron-db-preview` | date relaționale și securitate |
| `KV` | `avyron_kv` | binding preview separat | config/cache, nu auth/RBAC |
| `FILES` | `avyron-files` | `avyron-files-preview` | documente private |
| `MEDIA` | `avyron-media` | `avyron-media-preview` | media aprobate/avataruri |
| `AI` | Workers AI | Workers AI | inferență limitată de runtime |
| rate limiter | producție separat | preview separat | protecție burst |
| `AVYRON_AGENT_RUNTIME` | Durable Object în `avyrontech` | Durable Object în `avyrontech-preview` | coordonare fără date business |

Starea migrărilor este intenționat separată: producția s-a oprit la `0010`, iar
preview are `0001`–`0016`. Repository-ul conține migrațiile append-only
`0011`–`0016`; aplicarea lor în producție este o etapă separată, cu backup și
aprobare explicită.

Worker-ul preview are `JWT_SECRET` și `MFA_ENCRYPTION_KEY`, cache edge pentru
registrul agenților și modelul Workers AI activ. Preview URLs per versiune sunt
indisponibile conform limitării Cloudflare pentru Workers care implementează
Durable Objects; izolarea se face prin Worker-ul `avyrontech-preview`.

## DNS confirmat și diff propus

Nu se schimbă MX, TXT, SPF, DKIM, DMARC, nameservere sau verificări existente.

### `avyron.eu`

| Record | Acum | Propunere | Impact | Rollback |
| --- | --- | --- | --- | --- |
| apex A | DNS-only, target existent | păstrează targetul, activează Proxy | permite route `avyron.eu/*` | Proxy → DNS-only |
| `www` | absent | CNAME `www` → `avyron.eu`, Proxied | redirect HTTPS canonic | șterge recordul |
| `*` | absent | A `*` → `192.0.2.1`, Proxied | demo registry + 404 fail-closed | șterge recordul |

`192.0.2.1` este folosit doar ca adresă de documentație; Worker route răspunde
la edge înaintea oricărui origin. Activarea se face doar după deployul codului
de hostname routing și verificarea certificatului.

### `avyron.ro`

- Nu se adaugă wildcard.
- Rutele exacte `exemplu1`–`exemplu3` rămân pentru compatibilitate.
- `app.avyron.ro` nu se creează până când ținta reală a frontendului este
  confirmată; Workerul deține numai calea `/api/*`.
- `staging.app.avyron.ro` rămâne blocat până la confirmarea TLS pentru hostname
  pe două niveluri și existența unui environment izolat real.

## Reguli de secret management

- valorile secretelor se păstrează numai în Cloudflare;
- repository-ul conține doar numele bindingurilor și lista secretelor necesare;
- outputurile de inventar nu se copiază în documentație dacă includ tokenuri,
  valori DKIM sau identificatori sensibili;
- preview și production au valori și resurse distincte.
- `MFA_ENCRYPTION_KEY` este obligatorie în ambele medii, distinctă de
  `JWT_SECRET`, de minimum 32 de caractere și păstrată cu procedură de recovery;
  pierderea ei invalidează factorii TOTP existenți.
