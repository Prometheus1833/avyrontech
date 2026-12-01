# Backup AVYRON Social Studio

## Surse de adevăr

- Git păstrează regulile editoriale, schema și istoricul revizuit. Fișierul canonic este `config/avyron-social-studio.json`.
- D1 păstrează metadatele operaționale, versiunile profilului de design, registrul activelor și registrul backupurilor.
- bucketul privat R2 `FILES` păstrează manifestele JSON; activele media rămân în bucketurile private și sunt referite prin cheie și checksum.
- un export local reproduce configurația și skillul fără parole, cookie-uri, tokenuri, conversații private sau secrete de conectare.

## Crearea unui backup local

Rulează `npm run backup:social-studio`. Rezultatul este creat sub `.backups/avyron-social-studio/<timestamp>/` și include un manifest cu SHA-256 pentru fiecare fișier.

Backupul local nu este comis. Configurația canonică, migrațiile și codul sunt însă versionate în Git și intră în procesul normal de review.

## Backup din AVYRON OS

Din proiectul AI AVYRON, un administrator cu MFA poate crea un backup de configurație. API-ul:

1. colectează numai datele permise și exclude identificatorii de conexiune și secretele;
2. construiește un document cu versiune de schemă și numărul înregistrărilor;
3. calculează SHA-256;
4. scrie manifestul în R2 privat;
5. păstrează în D1 starea, cheia obiectului, checksumul și rezultatul verificării.

Descărcarea cere autentificare și acces de administrare la proiect. Răspunsul folosește `no-store`.

## Restaurare

Restaurarea este intenționat manuală și controlată: se verifică checksumul, versiunea schemei și proiectul țintă, apoi se creează un plan de import revizuit. Un backup nu suprascrie direct datele active și nu reactivează conexiuni externe.

## Rolul telefonului Android

Samsung-ul este util pentru verificarea finală pe mobil, muzică, stickere, efecte TikTok/Instagram și confirmarea zonelor sigure după publicare. Nu este sursa de adevăr și nu va stoca baza principală de date.

## Retenție și verificare

- recomandare: 90 de zile pentru manifestele operaționale;
- se păstrează minimum ultima copie verificată și câte o copie înaintea schimbărilor structurale;
- checksumurile locale se pot verifica cu `shasum -a 256 -c checksums.sha256` din directorul backupului;
- niciun backup nu include credențiale sau sesiuni de browser.

## Istoric incremental local

Pe Node 22.13+ sau 24, `npm run backup:social-studio -- --incremental` scrie în
`.backups/avyron-social-studio/social-studio.sqlite`. Se aplică aceeași selecție
de fișiere ca la exportul clasic. Fiecare versiune are manifest complet, commit,
dată, cale, dimensiune și SHA-256. SQLite înregistrează manifestul și conținutul
nou într-o singură tranzacție. Conținutul comprimat cu gzip este recitit și
verificat inclusiv la refolosire. Un fișier corupt oprește tranzacția.

- `npm run backup:social-studio -- --list` afișează versiunile.
- `npm run backup:social-studio -- --restore UUID` extrage versiunea într-un director privat nou.
- `--restore UUID --file repository/config/avyron-social-studio.json` extrage un singur fișier.
- `--out DIRECTOR` selectează directorul local al arhivei pentru fiecare comandă.

Restaurarea verifică dimensiunea și SHA-256 pentru fiecare fișier extras înainte
de predare. Exportul clasic își păstrează formatul și devine vizibil la final.
Acest istoric acoperă configurația Social Studio. Recuperarea D1 are un exercițiu
separat în `scripts/verify-local-restore.py`. Arhiva locală are permisiuni private
și necesită protecția discului gazdă. O copie pe același disc nu acoperă pierderea
discului. Transferul extern necesită o destinație, o clasificare și o politică
de criptare și retenție aprobate.

## Pregătirea unei copii pentru Drive

Pentru o predare autorizată, se poate selecta **o singură versiune** și cripta
local înaintea transferului. Folosește un certificat public RSA de minimum
2048 biți al destinatarului. Confirmă amprenta SHA-256 printr-un canal
independent. Cheia privată rămâne la destinatar. Comanda cere OpenSSL 3 și tar;
pentru un executabil aflat în altă locație se poate seta `OPENSSL_BIN`.

```sh
node scripts/export-social-studio-backup.mjs \
  --archive .backups/avyron-social-studio/social-studio.sqlite \
  --snapshot "$SNAPSHOT_ID" --certificate "$RECIPIENT_CERT" \
  --fingerprint "$APPROVED_CERT_SHA256" --out "$PRIVATE_OUTPUT_DIRECTORY"
```

Directorul rezultat conține `snapshot.cms` și checksumul transportului. Certificatul,
destinația exactă Drive, titularul și retenția cer aprobarea operatorului.
Pentru acest volum și până la aprobarea unei politici recurente, predarea manuală
a fișierului criptat evită un proces permanent cu drepturi de scriere. Păstrează
o copie independentă a checksumului și evidența versiunii și a destinatarului.
O copie externă devine verificată după descărcarea din destinația aprobată și
recuperarea pe un disc privat în director nou. Verifică întâi checksumul salvat
independent. Pentru un export de proveniență confirmată:

```sh
openssl cms -decrypt -binary -inform DER -in snapshot.cms \
  -recip "$RECIPIENT_CERT" -inkey "$RECIPIENT_PRIVATE_KEY" -out snapshot.tar.gz
```

Verifică rezultatul comenzii înainte de extragere, apoi compară fiecare fișier
restaurat cu dimensiunea și SHA-256 din manifest. Protejează și elimină copiile
temporare decriptate conform politicii discului. În caz de cheie pierdută,
recuperarea depinde de copia de cheie administrată de destinatar sau de alt backup.

La crearea manifestelor R2, Worker-ul trimite digestul SHA-256 pentru validare de
către R2 și recitește metadatele printr-un HEAD independent. Marchează în D1
`verified` după potrivirea versiunii, dimensiunii și digestului. Pentru descărcare
compară dimensiunea și digestul furnizorului cu înregistrarea din D1. Pentru
obiectele istorice fără checksum nativ verifică fluxul de bytes și servește
numai aceeași versiune. Aceasta adaugă o citire pentru descărcarea istorică.

Citirea arhivei incrementale limitează decompresia fiecărui fișier de configurație
la 32 MiB. Datele media și bazele clienților sunt în fluxurile lor separate.
