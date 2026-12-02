# AVYRON — MASTER DEVELOPMENT PROMPT
## AVY Studio · Digital Products & Business Ecosystem
### Full-Stack Development · Client Portal · AI Infrastructure · Commercial Expansion

---

# 01. MISIUNEA ȘI OBIECTIVUL PROIECTULUI

Realizează extinderea instituțională, comercială și tehnologică a ecosistemului AVYRON prin dezvoltarea AVY Studio, o platformă integrată pentru crearea, personalizarea, comercializarea și administrarea produselor digitale.

AVYRON este marca și ecosistemul tehnologic al DIGITAL ECOTECH SOLUTIONS S.R.L.

Obiectivul este dezvoltarea unei noi clase de servicii, distinctă de serviciile profesionale de development, prin care utilizatorii să poată crea, configura, personaliza, achiziționa, exporta, publica și administra independent produse digitale, cu sau fără asistare AI.

Noua infrastructură trebuie să permită monetizare automatizată, punctuală și recurentă, reducând necesitatea intervenției manuale din partea AVYRON.

Proiectul cuprinde:

- 4 divizii comerciale principale.
- 29 de categorii comerciale care reunesc cele 44 de concepte selectate.
- 7 module transversale.
- Extinderea AVY Studio existent.
- Extinderea Client Portal.
- AVY Workspace.
- Document Center Clients.
- Supabase PostgreSQL și Supabase Storage.
- Sistem universal AVY Credits.
- Extinderea sistemului comercial și a abonamentelor.
- Extinderea agenților AI.
- Infrastructură de parteneriate comerciale.
- Pagini individuale, indexabile, pentru produsele și serviciile relevante.
- Administrare centralizată prin AVYRON OS.
- Monitorizare, securitate, documentație și testare continuă.

Acest prompt reprezintă specificația finală consolidată și are prioritate asupra instrucțiunilor anterioare contradictorii privind dezvoltarea AVY Studio.

Nu trata proiectul drept simpla creare a unor pagini frontend.

Construiește infrastructură funcțională, modulară, scalabilă, reutilizabilă și pregătită comercial.

---

# 02. AUDIT INSTITUȚIONAL OBLIGATORIU

Înainte de modificări, analizează integral repository-ul actual AVYRON, infrastructura, documentația și componentele relevante.

Consultă cu prioritate, unde există:

- AGENTS.md
- README.md
- docs/PROJECT_CONTINUITY.md
- docs/PROJECT_GLOSSARY.md
- docs/VISUAL_TECHNIQUES.md
- docs/AVYRON_OS_PRODUCT_MODEL.md
- docs/AVY_SKILLS.md
- Documentația API.
- Configurațiile Cloudflare.
- Configurațiile Stripe.
- Documentația agenților AI.
- Documentația bazelor de date.
- Convențiile comerciale și contabile.
- Documentația de securitate.
- Structura AVY Studio.
- Structura Client Portal.
- Structura AVYRON OS.

Inventariază:

1. Rutele publice și private.
2. Componentele UI și sistemul de design.
3. Atelierele, generatoarele și editoarele existente.
4. Autentificarea și autorizarea.
5. Rolurile și permisiunile staff.
6. Conturile clienților.
7. Bazele de date și relațiile existente.
8. Cloudflare Workers, D1, R2, KV și celelalte resurse.
9. API-urile, hooks, webhooks și serviciile existente.
10. Agenții AI, capabilitățile și responsabilitățile acestora.
11. Modelele AI disponibile.
12. Sistemul comercial, comenzile și abonamentele.
13. SKU, EAN, codurile interne și articolele contabile.
14. Notificările, automatizările și sarcinile programate.
15. Monitorizarea, auditul și backupurile.
16. Sistemele SEO, sitemap, robots, canonical și indexare.
17. Client Portal și spațiile utilizatorilor.
18. Sistemele de documente și resurse multimedia.
19. Integrările externe efectiv configurate.
20. Componentele parțial implementate sau demonstrative.

Clasifică infrastructura astfel:

- EXISTING — existentă și funcțională.
- EXTEND — existentă, necesită extindere.
- IMPROVE — existentă, necesită optimizare.
- CREATE — infrastructură inexistentă.
- VERIFY — există în cod, dar funcționarea reală nu este confirmată.
- BLOCKED — necesită credențiale, autorizare sau resurse externe.

Creează un plan persistent de implementare și o matrice a componentelor reutilizabile.

Nu presupune că o funcționalitate este complet implementată doar pentru că există o interfață, un endpoint sau o mențiune în documentație.

---

# 03. REGULI ARHITECTURALE OBLIGATORII

- Cloudflare rămâne infrastructura principală AVYRON.
- Supabase este infrastructură complementară pentru noile funcționalități ale clienților.
- Nu migra datele existente către Supabase.
- Nu modifica autentificarea actuală fără necesitate și autorizare.
- Nu crea conturi separate pentru AVY Studio.
- Nu afecta infrastructura staff.
- Nu modifica nejustificat AVYRON OS.
- Nu dubla sistemele existente.
- Nu înlocui infrastructura comercială actuală.
- Nu crea un marketplace.
- Nu crea Producție Studio ca serviciu separat.
- Nu introduce WordPress, WooCommerce, Shopify sau alte integrări comerciale nesolicitate.
- Nu introduce Lovable ca dependență.
- Nu crea agenți AI redundanți.
- Nu introduce servicii externe fără justificare funcțională.
- Respectă principiul Free-First.
- Nu depăși automat limitele gratuite.
- Nu activa costuri suplimentare fără autorizare.
- Nu expune chei API, credențiale sau informații private.
- Nu prezenta funcționalități demonstrative drept funcționale.
- Nu genera rezultate fictive ale testelor.
- Nu efectua merge, deploy sau publicare în producție fără autorizare.
- Păstrează GitHub ca sursă oficială de cod și documentație.

Reutilizează infrastructura existentă acolo unde este posibil.

Unde infrastructura nu există, creeaz-o complet, adaptată standardelor AVYRON.

---

# 04. PLATFORMĂ PUBLICĂ — MODIFICĂRI STRICT LIMITATE

Platforma publică AVYRON actuală trebuie păstrată.

Nu modifica:

- Designul general al homepage-ului.
- Identitatea vizuală.
- Structura paginilor existente.
- Navigarea principală.
- Serviciile profesionale actuale.
- Fluxurile comerciale existente.
- Funcționalitățile actuale care nu fac obiectul acestei extinderi.

Sunt autorizate exclusiv următoarele modificări de acces și organizare:

1. Introducerea unui buton în Hero către AVY Studio.
2. Introducerea accesului în meniul utilizatorului.
3. Introducerea accesului în subsol.
4. Mutarea completă a Logo 2D și Logo 3D în AVY Studio.

Butonul din Hero trebuie să fie sugestiv, profesionist, integrat natural în designul actual, fără reorganizarea secțiunii.

Denumire orientativă:

**AVY Studio — Creează. Personalizează. Automatizează.**

Pentru Logo 2D și Logo 3D:

- Elimină prezentarea lor ca servicii independente din lista serviciilor profesionale.
- Integrează-le în divizia Design și identitate vizuală, sub Logo Profesional.
- Păstrează funcțiile actuale.
- Păstrează regulile comerciale existente.
- Păstrează accesul la proiectele și comenzile anterioare.
- Protejează continuitatea SEO.
- Păstrează rutele existente dacă sunt adecvate noii organizări.
- Utilizează redirecționări 301 dacă se modifică efectiv adresele.
- Nu pierde backlink-uri sau istoricul de indexare.

Restul serviciilor actuale rămân neschimbate.

---

# 05. AVY STUDIO — PAGINA COMERCIALĂ PRINCIPALĂ

Denumire oficială: **AVY Studio**

URL: **https://avyron.ro/studio**

Creează sau extinde această pagină în funcție de infrastructura existentă.

Pagina reprezintă punctul central de prezentare a tuturor noilor produse și servicii digitale.

Cele patru divizii principale sunt:

1. Design și identitate vizuală.
2. AVY Passport.
3. AVY Memories & Creative.
4. AVY Business Tools.

Denumirile diviziilor pot păstra identitatea de brand, dar titlurile explicative, descrierile și elementele comerciale trebuie localizate în limba selectată.

Exemple pentru limba română:

- Design și identitate vizuală.
- AVY Passport — Identități și dosare digitale.
- AVY Memories & Creative — Familie, amintiri și experiențe.
- AVY Business Tools — Instrumente inteligente pentru afaceri.

Pagina trebuie să includă:

- Hero reprezentativ.
- Prezentarea succintă a conceptului.
- Navigare între divizii.
- Carduri individuale pentru toate categoriile.
- Căutare inteligentă.
- Filtrare contextuală.
- Acces direct către fiecare serviciu.
- Exemple reprezentative.
- Pachete comerciale relevante.
- Acces la abonamente și AVY Credits.
- Acces la spațiul utilizatorului.
- Recomandări contextualizate.
- Instrucțiuni scurte, unde sunt necesare.

Fiecare card trebuie să prezinte:

- Titlu localizat.
- Iconografie specifică.
- Imagine sau reprezentare vizuală sugestivă.
- Beneficiu principal.
- Descriere scurtă.
- Buton către pagina proprie.
- Informații comerciale relevante, dacă sunt configurate.
- Eventual statutul disponibilității comerciale.

Nu transforma pagina într-un catalog lung, monoton și greu de navigat.

Utilizează o organizare vizuală inteligentă, cu afișare progresivă și adaptare la dispozitive mobile.

Nu crea AVY Marketplace.

Toate șabloanele, exemplele, modelele și resursele comerciale vor fi dezvoltate, administrate și îmbunătățite de AVYRON, manual sau asistat de AI.

---

# 06. PORTOFOLIUL COMERCIAL FINAL

Cele 44 de concepte sunt consolidate în 29 de categorii comerciale.

Comasarea este comercială, funcțională și arhitecturală. Nu elimină funcționalitățile selectate.

Subprodusele trebuie să poată fi utilizate, achiziționate, configurate și monetizate separat atunci când natura lor o justifică.

Fiecare categorie va avea propria pagină și propriul atelier sau sistem operațional.

Subprodusele cu intenții de căutare distincte vor putea beneficia și de pagini individuale indexabile, conectate la același motor funcțional.

---

# 06.1. DESIGN ȘI IDENTITATE VIZUALĂ — 8 CATEGORII

## 01. Logo Profesional

URL principal propus: `/logo-profesional`

Subproduse:

- Logo 2D.
- Logo 3D.

Reutilizează integral infrastructura Logo Studio existentă.

Include sau extinde:

- Generare concepte.
- Editare directă.
- Variante cromatice.
- Variante monocrome.
- Fundal transparent.
- Variante pentru fundal deschis și închis.
- Configurarea elementelor.
- Mockup-uri.
- Previzualizare.
- Exporturi.
- Salvare și versiuni.
- Integrare Brand Kit.
- Exemple și carusele specifice.

Păstrează regulile comerciale actuale.

Nu prezenta imagini raster împachetate în SVG drept logo-uri vectoriale autentice.

Nu prezenta reprezentări vizuale cu aspect tridimensional drept modele 3D editabile dacă nu există geometrie reală.

Păstrează sau adaptează rutele individuale Logo 2D și Logo 3D pentru acces direct și indexare.

## 02. Carte de Vizită & Carduri Inteligente

URL principal propus: `/carte-de-vizita`

Subproduse:

- Carte de vizită pentru tipărire.
- Carte de vizită digitală.
- Profil profesional interactiv.
- Smart Card.
- Card NFC.

Include:

- Dimensiuni standardizate și personalizate.
- Față și verso.
- Orientare verticală și orizontală.
- Date din Brand Kit.
- Editare directă.
- Fonturi.
- Culori.
- Elemente vizuale.
- vCard.
- QR dinamic.
- Linkuri sociale.
- Date de contact.
- Portofoliu.
- Butoane de acțiune.
- Previzualizare realistă.
- Statistici pentru cardurile digitale.
- Actualizarea informațiilor fără înlocuirea cardului fizic.
- Margini de siguranță.
- Bleed.
- Validarea formatelor de tipărire.
- Export digital.
- Fișiere profesionale pentru producție.

Varianta Free pentru utilizatori înregistrați poate include logo AVYRON discret.

Creează o secțiune dedicată partenerilor pentru tipărire și producție NFC.

Permite acces direct și indexare pentru Smart Cards printr-o rută distinctă, dacă este justificată de cercetarea SEO.

## 03. Studio Ambalaje & Etichete

URL principal propus: `/ambalaje-personalizate`

Integrează:

- Cutii și ambalaje personalizate.
- Etichete.
- Smart Packaging.
- Calculator de ambalare.

Include:

- Tipuri de ambalaje.
- Dimensiuni.
- Materiale.
- Finisaje.
- Configurarea fețelor.
- Elemente de branding.
- Texte comerciale.
- QR.
- EAN/GTIN atribuite valid.
- Previzualizare 3D.
- Șabloane structurale.
- Linii de tăiere și pliere.
- Calculul dimensiunilor.
- Calculul consumului de materiale.
- Costuri de ambalare.
- Estimări de volum.
- Compararea variantelor.
- Exporturi digitale și pentru producție.

Integrează Cost Calculator, Product Passport și Product Studio.

Nu prezenta un mockup vizual drept fișier tehnic de producție.

Creează secțiune pentru parteneri producători de ambalaje și tipografii.

## 04. Studio Marketing & Branding pentru Evenimente

URL principal propus: `/materiale-publicitare`

Integrează Marketing Studio și Eveniment Branding.

Subproduse:

- Flyere.
- Pliante.
- Broșuri.
- Afișe.
- Bannere.
- Roll-up-uri.
- Standuri expoziționale.
- Backdrop-uri.
- Panouri.
- Ecusoane.
- Badge-uri.
- Materiale promoționale.

Include:

- Formate pentru digital și print.
- Dimensiuni personalizate.
- Brand Kit.
- Generare asistată de AI.
- Editare directă.
- Șabloane.
- Exemple.
- Previzualizare.
- Exporturi.
- Specificații de producție.

Creează pagini distincte pentru subprodusele cu intenție comercială proprie, precum flyere, pliante, broșuri și roll-up-uri, dacă analiza SEO justifică acest lucru.

Toate trebuie să reutilizeze același editor.

Creează secțiune pentru parteneri de producție publicitară și tipografie.

## 05. Meniuri Digitale & HoReCa

URL principal propus: `/meniu-digital`

Include:

- Meniuri digitale interactive.
- Meniuri imprimabile.
- Categorii.
- Preparate.
- Fotografii.
- Prețuri.
- Ingrediente.
- Alergeni validați de operator.
- Traduceri.
- Disponibilitate.
- Oferte.
- QR.
- Actualizare din cont.
- Teme personalizabile.
- Previzualizare.
- Export.
- Statistici relevante.

Integrează Smart Loyalty, Booking Manager și Brand Kit, fără duplicarea datelor.

AI poate ajuta la redactarea și traducerea informațiilor, dar nu trebuie să inventeze ingrediente, alergeni sau informații de siguranță alimentară.

Creează secțiune pentru parteneri în cazul meniurilor tipărite, suporturilor QR și materialelor fizice.

## 06. Branding Auto & Flote

URL principal propus: `/colantari-auto-design`

Include:

- Autoturisme.
- Autoutilitare.
- Vehicule comerciale.
- Flote.
- Configurare vizuală pe zone.
- Logo.
- Date comerciale.
- Culori.
- Modele.
- Previzualizări.
- Șabloane.
- Variante de design.
- Exporturi tehnice, unde există dimensiuni validate.

Diferențiază conceptele vizuale de fișierele pregătite efectiv pentru montaj.

Creează secțiune pentru parteneri specializați în colantări și producție publicitară.

## 07. Studio Produse & Cataloage Digitale

URL principal propus: `/studio-produse`

Integrează Product Studio și Digital Catalog.

Product Studio:

- Imagini comerciale de produs.
- Fundaluri personalizate.
- Eliminarea fundalului.
- Mockup-uri.
- Concepte vizuale.
- Variante de prezentare.
- Fotografii comerciale asistate de AI.
- Optimizarea imaginilor.
- Exporturi.

Digital Catalog:

- Categorii.
- Fișe de produs.
- Fotografii.
- Variante.
- SKU.
- Identificatori comerciali.
- Prețuri.
- QR individual.
- Linkuri de comandă.
- Filtrare.
- Căutare.
- Import CSV/Excel, unde este util.
- Export PDF.
- Publicare online.

Păstrează fidelitatea caracteristicilor reale ale produselor.

Creează rută individuală pentru `/catalog-digital`, cu conținut propriu și acces la motorul comun.

Nu crea Producție Studio separat.

Nu crea marketplace sau integrări Shopify, WooCommerce ori alte platforme nesolicitate.

Creează secțiune de parteneri numai dacă există o componentă reală de producție fizică sau servicii complementare.

## 08. Identitate Documentară Digitală

URL principal propus: `/identitate-documentara`

Denumire de brand: Digital Stationery.

Include:

- Antete.
- Foi cu antet.
- Semnături vizuale pentru e-mail.
- Coperți.
- Șabloane comerciale.
- Documente personalizabile.
- Modele reutilizabile.
- Brand Kit.
- Previzualizare.
- Export PDF și alte formate relevante.

Documentele noi ale utilizatorilor vor utiliza Document Center Clients.

Nu integra automat aceste documente în Document Center intern existent.

Nu confunda semnăturile vizuale cu semnăturile electronice calificate.

---

# 06.2. AVY PASSPORT — 7 CATEGORII

Toate pașapoartele digitale AVYRON sunt produse digitale proprii.

Nu le prezenta drept documente oficiale, certificări sau garanții de conformitate legislativă fără validare.

## 09. Pașaport Digital de Produs

URL principal propus: `/pasaport-produs`

Integrează:

- AVY Product Passport.
- AVY Smart Warranty.
- AVY Digital Manuals.

Product Passport:

- Identitate digitală individuală.
- Producător și importator.
- SKU.
- EAN/GTIN.
- Serie și lot.
- Fotografii.
- Caracteristici.
- Materiale.
- Documente.
- Întreținere.
- Istoric.
- QR.
- Acces public și privat.
- Administrare individuală și în masă.

Smart Warranty:

- Certificate digitale de garanție.
- Emitent.
- Beneficiar.
- Data achiziției.
- Condiții.
- Durată.
- Verificare QR.
- Solicitări de service.
- Istoric și notificări.

Digital Manuals:

- Manuale interactive.
- Capitole.
- Instrucțiuni pas cu pas.
- Fotografii.
- Diagrame.
- Videoclipuri.
- Traduceri.
- Căutare.
- Export.
- Versiuni.
- QR.

Permite utilizarea independentă a manualelor și garanțiilor.

Creează pagini indexabile distincte, precum:

- `/manuale-digitale`
- `/garantii-digitale`

Pregătește extensibilitatea pentru GS1 Digital Link și alte standarde relevante, fără a declara conformitate nevalidată.

Instrucțiunile tehnice și de siguranță trebuie validate de operator.

Creează secțiune pentru parteneri în cazul etichetelor QR, NFC și materialelor fizice.

## 10. Pașaport Digital al Locuinței

URL principal propus: `/pasaport-locuinta`

Integrează AVY Home Passport și AVY Property Check.

Include:

- Caracteristicile proprietății.
- Documente.
- Fotografii.
- Camere.
- Inventar.
- Renovări.
- Instalații.
- Echipamente.
- Facturi.
- Garanții.
- Revizii.
- Materiale utilizate.
- Istoric.
- Colaboratori autorizați.
- Transfer controlat către noul proprietar.
- Exportul dosarului.

Property Check:

- Rapoarte de predare-primire.
- Inventar.
- Starea bunurilor.
- Fotografii.
- Observații.
- Indexuri declarate ale utilităților.
- Compararea rapoartelor.
- Confirmarea părților.
- Export PDF.

Permite achiziționarea separată a rapoartelor Property Check.

Creează pagină individuală indexabilă pentru `/inventar-predare-primire-imobil`.

AI poate organiza fotografiile și semnala diferențe, dar acestea trebuie validate de utilizator.

## 11. Pașaport Digital Auto

URL principal propus: `/pasaport-auto`

Include:

- Identificatori auto.
- Date tehnice.
- Documente.
- Fotografii.
- Kilometraj declarat.
- Revizii.
- Reparații.
- Consumabile.
- Asigurări.
- Termene.
- Cheltuieli.
- Garanții.
- Rapoarte.
- Istoric.
- Transfer controlat al dosarului.

Integrează Smart Expiry, unde este relevant.

Nu inventa acces la baze de date oficiale, istoricul accidentelor sau evidențe de service neverificate.

## 12. Pașaport Digital al Lucrărilor

URL principal propus: `/pasaport-lucrare`

Integrează AVY Work Passport și AVY Proof of Service.

Include:

- Date client și prestator.
- Locații.
- Lucrări.
- Intervenții.
- Etape.
- Materiale.
- Costuri.
- Fotografii înainte și după.
- Personal responsabil.
- Checklist-uri.
- Confirmarea executării.
- Observații.
- Garanții.
- Documente.
- Aprobări.
- Rapoarte.
- QR.
- Linkuri securizate.
- Istoric.

Integrează Workflow Manager pentru aprobări și status.

Proof of Service trebuie să poată fi utilizat independent de firmele care efectuează intervenții recurente.

Creează pagină SEO distinctă pentru `/dovada-servicii-executate`, dacă este justificată.

Nu considera simpla scanare QR drept dovadă incontestabilă a executării lucrării.

Localizarea trebuie utilizată numai în condiții justificate, transparente și autorizate.

## 13. Identitate Digitală pentru Animale

URL principal propus: `/identificare-animale`

Denumire de brand: AVY Pet ID.

Include:

- Profil.
- Fotografii.
- Caracteristici.
- Informații de îngrijire.
- Documente veterinare încărcate.
- Termene.
- Notificări.
- Contact securizat cu proprietarul.
- Mod animal pierdut.
- QR.
- NFC.
- Istoric.
- Transfer controlat.

Nu înlocuiește microciparea, registrele oficiale sau consultațiile veterinare.

Creează secțiune pentru parteneri care produc medalioane, etichete și identificatori fizici QR/NFC.

## 14. Identitate Digitală pentru Plante

URL principal propus: `/identificare-plante`

Denumire de brand: AVY Plant ID.

Include:

- Identificare asistată de AI.
- Fotografii.
- Denumire.
- Caracteristici.
- Condiții de lumină.
- Udare.
- Fertilizare.
- Calendar de îngrijire.
- Jurnal fotografic.
- Notificări.
- QR individual.
- Colecții.
- Administrare personală și comercială.

Identificările AI trebuie să permită verificare și corectare manuală.

Creează secțiune de parteneri pentru etichete fizice, unde este relevant.

## 15. Card Digital de Urgență

URL principal propus: `/card-digital-urgenta`

Denumire de brand: AVY Emergency Card.

Include:

- Contacte de urgență.
- Informații esențiale declarate.
- Instrucțiuni personale.
- Profil actualizabil.
- QR.
- NFC.
- Date publice selectate explicit.
- Permisiuni.
- Revocare.
- Actualizare.

Datele medicale și sensibile necesită protecție suplimentară și temei juridic adecvat.

Nu expune întregul dosar personal prin scanarea QR.

Nu utiliza AI pentru diagnostic și nu prezenta cardul drept document medical oficial.

Creează secțiune pentru parteneri producători de carduri, brățări și identificatori fizici.

---

# 06.3. AVY MEMORIES & CREATIVE — 6 CATEGORII

## 16. Arhiva Digitală a Familiei

URL principal propus: `/arhiva-familiei`

Denumire de brand: AVY Family Archive.

Include:

- Membri ai familiei.
- Arbore genealogic.
- Relații și generații.
- Fotografii.
- Documente.
- Videoclipuri.
- Mesaje vocale.
- Cronologie.
- Amintiri.
- Albume.
- Căutare.
- Colaborare.
- Permisiuni individuale.
- Export.
- Backup.
- Organizare asistată de AI.

Datele sunt private implicit.

Utilizează Supabase pentru noile date și fișiere ale utilizatorilor, cu monitorizarea strictă a spațiului.

Nu genera relații genealogice fictive ca informații confirmate.

Nu promite păstrare nelimitată fără infrastructură și model comercial sustenabil.

## 17. Povești, Cărți & Activități pentru Familie

URL principal propus: `/carti-personalizate-copii`

Integrează:

- AVY Kids Story & Book.
- AVY Family Challenges.

Povești și cărți:

- Personaje personalizate.
- Vârstă.
- Tematică.
- Stil ilustrativ.
- Lungime.
- Nivel de lectură.
- Generare pe capitole.
- Ilustrații coerente.
- Editare.
- Previzualizare.
- Export PDF.
- Ebook, unde este realizabil.
- Audio.
- Bibliotecă personală.

Family Challenges:

- Jocuri educaționale.
- Activități.
- Misiuni.
- Provocări.
- Vânători de comori.
- Puncte.
- Recompense simbolice.
- Clasamente private.
- QR pentru etape.
- Diplome.
- Istoric și progres.

Creează rută individuală pentru `/jocuri-activitati-familie`.

Protejează datele copiilor și fotografiile acestora.

Implementează conținut adecvat vârstei și controlul părinților asupra publicării și distribuirii.

Creează secțiune pentru parteneri de tipărire a cărților, albumelor și materialelor de joc.

## 18. Evenimente Digitale

URL principal propus: `/evenimente-digitale`

Denumire de brand: AVY Events.

Integrează cinci subproduse:

### Invitații Digitale

- Nunți.
- Botezuri.
- Aniversări.
- Evenimente comerciale.
- Teme.
- Fotografii.
- Program.
- Locație.
- Hartă sau navigare.
- Numărătoare inversă.
- RSVP.
- Întrebări configurabile.
- QR.
- Evidența invitaților.
- Distribuire securizată.

### Digital Guestbook

- Fotografii.
- Videoclipuri.
- Mesaje.
- Audio.
- Albume colaborative.
- Moderare.
- Galerie live opțională.
- Acces prin QR.
- Descărcare.
- Album final.
- Reguli de retenție.

### Povestea Cuplului

- Cronologie.
- Fotografii.
- Mesaje.
- Momente importante.
- Hartă a amintirilor.
- Prezentare interactivă.

### Organizator de Nuntă

- Invitați.
- Confirmări.
- Buget.
- Cheltuieli.
- Furnizori.
- Contracte.
- Calendar.
- Sarcini.
- Planul meselor.
- Program.
- Responsabilități.
- Colaborare.
- Notificări.

### Jocuri pentru Evenimente

- Quiz-uri.
- Concursuri.
- Voturi.
- Provocări fotografice.
- Jocuri pe echipe.
- Sesiuni live.
- QR.
- Clasamente.
- Moderare.
- Panou de prezentare pentru televizor sau videoproiector.
- Rezultate.

Creează pagini comerciale indexabile pentru subprodusele relevante, inclusiv:

- `/invitatii-digitale`
- `/album-digital-eveniment`
- `/povestea-cuplului`
- `/organizator-nunta`
- `/jocuri-evenimente`

Toate subprodusele trebuie să poată utiliza același proiect de eveniment, fără reintroducerea informațiilor și fără duplicarea invitaților.

Permite achiziționarea individuală sau în pachete.

Creează secțiuni pentru parteneri precum fotografi, tipografii și organizatori de evenimente, unde există o utilitate comercială reală.

## 19. Jurnal Digital de Călătorie

URL principal propus: `/jurnal-calatorie`

Denumire de brand: AVY Travel Memories.

Include:

- Destinații.
- Trasee.
- Hărți.
- Cronologie.
- Fotografii.
- Videoclipuri.
- Note.
- Albume.
- Cheltuieli opționale.
- Organizare asistată de AI.
- Export.
- Distribuire selectivă.

Utilizează locațiile autorizate de utilizator.

Nu introduce API-uri cartografice plătite sau integrări externe inutile.

Utilizează infrastructura existentă sau resurse publice licențiate, dacă sunt adecvate.

## 20. Cadouri Digitale Interactive

URL principal propus: `/cadouri-digitale`

Denumire de brand: AVY Gift Experience.

Include:

- Mesaje.
- Fotografii.
- Videoclipuri.
- Audio.
- Puzzle-uri.
- Ghicitori.
- Etape de deblocare.
- Surprize.
- Animații.
- Dezvăluire la dată configurată.
- Link personalizat.
- QR.
- Experiențe individuale și colaborative.

Creează mecanisme de personalizare, previzualizare și activare.

Permite asocierea cu produse fizice prin parteneri, numai dacă există flux comercial real.

## 21. Pagini Comemorative Digitale

URL principal propus: `/pagini-comemorative`

Denumire de brand: AVY Digital Memorial.

Include:

- Biografie.
- Fotografii.
- Cronologie.
- Amintiri.
- Mesaje ale apropiaților.
- Moderare.
- Acces public sau privat.
- QR.
- Export.
- Perioade de activare.
- Administrare colaborativă autorizată.

Design sobru, elegant și respectuos.

Nu genera afirmații biografice neconfirmate sau simulări înșelătoare ale persoanei decedate.

Creează secțiune pentru parteneri de gravură și producție a plăcuțelor comemorative QR.

---

# 06.4. AVY BUSINESS TOOLS — 8 CATEGORII

Divizia este destinată activităților repetitive ale firmelor.

Accentul trebuie pus pe automatizarea reală a proceselor și administrarea datelor, nu pe simple generatoare de text.

## 22. Monitorizare Documente & Expirări

URL principal propus: `/monitorizare-expirari`

Denumire de brand: AVY Smart Expiry.

Include:

- Contracte.
- Autorizații.
- Asigurări.
- Garanții.
- Certificate.
- Revizii.
- Termene.
- Categorii.
- Responsabili.
- Calendar.
- Notificări.
- Import.
- Export.
- Istoric.
- Escaladare configurabilă.

AI poate extrage date din documente, cu validarea utilizatorului.

Integrează Document Center Clients.

## 23. Manager Programări, Cozi & Închirieri

URL principal propus: `/manager-rezervari`

Denumire de brand: AVY Booking Manager.

Integrează trei subproduse.

### Smart Reservation

- Servicii.
- Durate.
- Personal.
- Locații.
- Calendar.
- Disponibilitate.
- Rezervări online.
- Confirmări.
- Reprogramări.
- Anulări.
- Avansuri, unde sunt configurate.
- Notificări.
- Liste de așteptare.

### Smart Queue

- Bonuri de ordine digitale.
- Înregistrare prin QR sau operator.
- Categorii.
- Poziție actualizată.
- Timp estimat, dacă poate fi calculat.
- Notificări.
- Chemarea următorului client.
- Panou de afișare.
- Priorități configurabile.
- Statistici.

### Smart Rental

- Catalog de bunuri.
- Disponibilitate.
- Rezervări.
- Tarife.
- Perioade.
- Predare.
- Returnare.
- Avansuri și garanții configurabile.
- Documente.
- Fotografii.
- Stare.
- Daune raportate.
- Istoric.
- Rapoarte.

Creează pagini individuale indexabile:

- `/programari-online`
- `/bonuri-ordine-digitale`
- `/gestionare-inchirieri`

Utilizează motoare comune pentru disponibilitate, calendar, notificări și rezervări.

Previne rezervările duble prin verificări tranzacționale server-side.

Nu crea trei infrastructuri paralele.

## 24. Fidelizare Digitală

URL principal propus: `/carduri-fidelitate`

Denumire de brand: AVY Smart Loyalty.

Include:

- Carduri digitale.
- Ștampile.
- Puncte.
- Recompense.
- Campanii.
- Reguli de acumulare.
- QR.
- Istoric.
- Validare de către personal.
- Limitarea fraudei.
- Statistici.
- Integrare cu rezervări și meniuri.

Punctele de fidelitate ale firmelor sunt distincte de AVY Credits.

Creează secțiune pentru parteneri numai dacă există producție fizică relevantă.

## 25. Obiecte Pierdute & Găsite

URL principal propus: `/obiecte-pierdute-gasite`

Denumire de brand: AVY Lost & Found.

Include:

- Înregistrarea obiectelor.
- Fotografii.
- Locație.
- Dată.
- Categorii.
- Descrieri.
- Căutare.
- Potrivire asistată.
- Revendicare.
- Validarea proprietarului.
- Predare.
- Istoric.
- Notificări.
- Acces public limitat.

Protejează informațiile necesare verificării revendicărilor.

## 26. Manager Aprobări & Urmărire Lucrări

URL principal propus: `/manager-fluxuri`

Denumire de brand: AVY Workflow Manager.

Integrează Smart Approval și Smart Status.

Smart Approval:

- Partajare securizată.
- Versiuni.
- Comentarii.
- Adnotări direct pe materiale.
- Aprobare.
- Respingere.
- Solicitări de modificare.
- Aprobarea costurilor suplimentare.
- Istoric.
- Notificări.
- Identificarea persoanei care a aprobat.

Smart Status:

- Fluxuri configurabile.
- Etape.
- Responsabili.
- Termene.
- Actualizări.
- Fotografii.
- Documente.
- Link securizat pentru client.
- Notificări.
- Istoric.
- Statistici.

Creează pagini individuale:

- `/aprobari-digitale`
- `/urmarire-comenzi`

Ambele trebuie să utilizeze aceeași infrastructură operațională, configurată particularizat.

Confirmările și aprobările din platformă nu trebuie confundate automat cu semnăturile electronice calificate.

## 27. Colectare Inteligentă de Documente

URL principal propus: `/colectare-documente`

Denumire de brand: AVY Document Collector.

Include:

- Liste de documente solicitate.
- Dosare individuale.
- Linkuri securizate.
- Încărcări.
- Validarea fișierelor.
- Status.
- Solicitarea completărilor.
- Notificări.
- Termene.
- Roluri.
- Comentarii.
- Export.
- Arhivare.
- Istoric.

AVY Document Collector va utiliza exclusiv noul Document Center Clients.

**Nu integra acest produs cu actualul Document Center.**

Documentele noi vor utiliza Supabase PostgreSQL și Supabase Storage.

## 28. Calculator Costuri & Rentabilitate

URL principal propus: `/calculator-costuri`

Denumire de brand: AVY Cost Calculator.

Include:

- Materiale.
- Consumabile.
- Manoperă.
- Costuri directe.
- Costuri indirecte.
- Ambalare.
- Transport.
- Comisioane.
- Taxe configurabile.
- Pierderi tehnologice.
- Cost unitar.
- Marjă.
- Adaos.
- Preț de vânzare.
- Scenarii comparative.
- Istoric.
- Export.

Integrează Smart Packaging, unde este relevant.

Calculele trebuie implementate determinist, prin formule verificabile.

AI poate explica rezultatele, nu decide formulele financiare.

## 29. Teste & Evaluări Profesionale

URL principal propus: `/teste-profesionale`

Denumire de brand: AVY Smart Test.

Include:

- Bănci de întrebări.
- Categorii.
- Niveluri.
- Întrebări cu răspuns unic.
- Întrebări cu răspuns multiplu.
- Întrebări deschise.
- Generare asistată de AI.
- Validare.
- Sesiuni.
- Cronometru.
- Punctaje.
- Rezultate.
- Rapoarte.
- Teste de instruire.
- Teste educaționale.
- Evaluări profesionale.

În recrutare, AI nu trebuie să decidă autonom angajarea sau respingerea unei persoane.

Implementează verificare umană și reguli de transparență, echitate și protecție a datelor.

---

# 07. URL-URI INDIVIDUALE, ACCES DIRECT ȘI INDEXARE

Aceasta este o cerință esențială.

Fiecare serviciu trebuie să poată fi descoperit independent prin Google și alte motoare de căutare.

Utilizatorul trebuie să poată ajunge:

- Direct în pagina serviciului căutat.
- Din pagina `/studio`.
- Din categoria aferentă.
- Din alte pagini relevante AVYRON.
- Dintr-un link transmis direct.
- Din căutarea internă.

Nu ascunde toate produsele în taburi, modale sau componente dinamice accesibile doar din `/studio`.

Fiecare dintre cele 29 de categorii va avea URL propriu.

Subprodusele cu utilitate comercială și intenție de căutare distinctă trebuie să poată avea URL-uri și pagini proprii, chiar dacă utilizează același atelier.

Exemplu:

- `/evenimente-digitale` prezintă familia de produse.
- `/invitatii-digitale` prezintă și deschide configuratorul de invitații.
- `/organizator-nunta` prezintă și deschide Wedding Planner.
- `/jocuri-evenimente` prezintă și deschide configuratorul de jocuri.

Aceste pagini vor utiliza aceeași infrastructură operațională, nu aplicații duplicate.

Aplică același principiu pentru:

- Logo 2D și Logo 3D.
- Carte de vizită și Smart Cards.
- Ambalaje, etichete și calculator de ambalare.
- Flyere, pliante, broșuri și branding de evenimente.
- Product Studio și Digital Catalog.
- Product Passport, Smart Warranty și Digital Manuals.
- Home Passport și Property Check.
- Work Passport și Proof of Service.
- Cărți personalizate și Family Challenges.
- Smart Reservation, Smart Queue și Smart Rental.
- Smart Approval și Smart Status.

Creează o matrice centralizată cu:

- Identificatorul produsului.
- Categoria comercială.
- Subprodusul.
- Titlul în română.
- Titlul în engleză.
- URL-ul canonic.
- Rutele alternative.
- Intenția de căutare.
- Cuvintele-cheie.
- Configuratorul asociat.
- Faviconul.
- Metadatele SEO.
- Starea indexării.

Verifică toate adresele propuse pentru conflicte cu rutele existente.

Nu crea pagini aproape identice doar pentru a ocupa mai multe rezultate în Google.

Fiecare pagină indexabilă trebuie să ofere valoare și conținut individual relevant.

Asigură:

- Acces direct prin URL.
- Funcționarea la refresh.
- Navigare fără erori.
- Răspuns HTTP corect.
- Randarea conținutului comercial într-un mod accesibil crawlerelor.
- Metadate individuale.
- Canonical.
- Breadcrumbs.
- Internal linking.
- Sitemap.
- Hreflang.
- Open Graph.
- Structured data relevant.
- Indexare permisă pentru paginile comerciale eligibile.

Nu promite poziții garantate în Google.

Pregătește infrastructura pentru indexare și monitorizare, utilizând conturile și instrumentele existente.

---

# 08. FAVICONURI ȘI IDENTITATE VIZUALĂ INDIVIDUALĂ

Creează identitate vizuală specifică fiecărei categorii și fiecărui serviciu relevant.

Include:

- Iconografie proprie.
- Favicon specific.
- Imagini Open Graph individuale.
- Elemente vizuale reprezentative.
- Culori și accente contextuale.
- Exemple vizuale proprii AVYRON.

Faviconurile trebuie să respecte identitatea generală AVYRON, fără a crea 29 de branduri complet independente.

Implementează faviconul contextual al fiecărei pagini în browser, inclusiv la navigarea între rute, folosind mecanismele adecvate framework-ului existent.

Păstrează faviconul instituțional AVYRON pentru homepage și site-ul principal.

Ține cont de faptul că Google Search utilizează un favicon la nivel de hostname, nu câte unul pentru fiecare subdirector.

Nu crea subdomenii suplimentare doar pentru faviconuri.

Nu modifica faviconul global actual fără necesitate.

Generează resurse optimizate, lizibile la dimensiuni mici și compatibile cu browserele relevante.

---

# 09. LIMBA PLATFORMEI ȘI INTERNAȚIONALIZAREA

Limba implicită a AVY Studio este româna.

Toate paginile noi vor fi dezvoltate inițial cu:

- Titluri în limba română.
- Descrieri în limba română.
- Instrucțiuni în limba română.
- Butoane în limba română.
- Configuratoare în limba română.
- Mesaje de eroare în limba română.
- Notificări în limba română.
- Informații comerciale în limba română.

Denumirile de brand AVY pot fi păstrate secundar.

De exemplu:

Titlu principal în RO: **Pașaport Digital al Locuinței**

Denumire secundară: AVY Home Passport.

Titlu principal în EN: **Digital Home Passport**

Denumirile de brand nu justifică afișarea inutilă a unei interfețe mixte română-engleză.

Implementează buton RO/EN în zona superioară a paginilor noi, adaptat sistemului existent.

La selectarea EN, toate elementele relevante ale paginii trebuie traduse în engleză.

Include:

- Titluri.
- Navigare.
- Carduri.
- Descrieri.
- Formulare.
- Ateliere.
- Instrucțiuni.
- Validări.
- Checkout.
- Mesaje.
- Notificări.
- Metadate SEO.

Memorează preferința utilizatorului.

Păstrează traducerile în resurse centralizate și reutilizabile.

Nu apela LLM-uri la fiecare schimbare de limbă.

Pentru paginile publice traduse, implementează rute accesibile direct și indexabile, folosind convențiile de internaționalizare existente sau o structură coerentă stabilită după audit.

Implementează hreflang și canonical corect.

Limba interfeței trebuie separată de limba produsului generat.

Un utilizator care utilizează platforma în română trebuie să poată genera un manual, o carte sau un material comercial în engleză, dacă produsul permite.

Pregătește extensibilitatea pentru alte limbi.

Moneda principală este RON. Pregătește EUR în concordanță cu sistemul comercial existent.

---

# 10. STANDARDUL PAGINILOR INDIVIDUALE

Fiecare pagină trebuie să fie scurtă, sugestivă, profesionistă și orientată către utilizare.

Nu transforma paginile în documentații tehnice sau prezentări comerciale foarte lungi.

Structură generală adaptabilă:

## Hero

- Titlu localizat.
- Beneficiu principal.
- Descriere scurtă.
- Fundal inteligent.
- Reprezentare vizuală specifică.
- CTA pentru începerea configurării.

## Exemple și inspirație

- Carusele.
- Exemple interactive.
- Modele AVYRON.
- Variante de design.
- Previzualizări.
- Categorii relevante.
- Filtrare, dacă este necesară.

## Atelier sau configurator

- Introducere simplificată a informațiilor.
- Configurare progresivă.
- Editare directă.
- Asistare AI.
- Previzualizare.
- Funcții specifice produsului.

## Opțiuni comerciale

- Variante gratuite.
- Variante premium.
- Prețuri.
- Credite.
- Exporturi.
- Activări.
- Abonamente eligibile.
- Producție fizică, unde este cazul.

## Secțiune parteneri

Afișată contextual, unde serviciul permite producție fizică sau colaborări comerciale relevante.

## Instrucțiuni și informații utile

- Cum funcționează.
- Particularități.
- Limite.
- Formate.
- Întrebări frecvente.
- Produse complementare.

Nu aplica rigid aceeași structură tuturor produselor.

Un configurator de carte de vizită trebuie să fie diferit de un sistem de rezervări, o arhivă familială sau un calculator de costuri.

Păstrează însă coerența vizuală și funcțională.

---

# 11. UI/UX — STANDARD PREMIUM AVYRON

Analizează designul actual, homepage-ul și documentația VISUAL_TECHNIQUES.

Reutilizează tehnicile vizuale existente unde sunt relevante.

Dezvoltă o experiență modernă, profesionistă, premium, intuitivă și simplă.

Principii:

- Progressive disclosure.
- Minimalism funcțional.
- Design orientat către utilizare.
- Previzualizare în timp real.
- Editare directă.
- Microinteracțiuni.
- Tranziții fluide.
- Animații subtile.
- Fundaluri inteligente.
- Efecte cinematice relevante.
- Carduri 3D.
- Profunzime vizuală.
- Efecte de lumină și materiale.
- Comportamente inspirate de interfețele Apple.
- Elemente contextuale care se compactează la scroll.
- Bare inferioare adaptive.
- Feedback vizual clar.
- Stări de loading, eroare și succes.
- Navigare intuitivă.
- Accesibilitate.
- Responsive design.

Utilizează GSAP, Three.js, Motion, anime.js sau alte tehnologii deja existente numai unde acestea aduc valoare.

Nu introduce biblioteci redundante.

Nu utiliza efecte vizuale costisitoare pe fiecare pagină.

Nu sacrifica performanța pentru decor.

Fiecare pagină trebuie să fie optimizată pentru:

- Desktop.
- Laptop.
- Tabletă.
- Telefoane.
- iOS.
- Android.
- Navigatoare moderne.
- Ecrane tactile.
- Navigare prin tastatură.

Respectă reduced motion și accesibilitatea.

Configurează experiențe diferite în funcție de dimensiunea ecranului și capabilitățile dispozitivului.

Prioritizează:

- Core Web Vitals.
- Lighthouse.
- LCP.
- INP.
- CLS.
- Timpul de interacțiune.
- Bundle size.
- Lazy loading.
- Imagini responsive.
- Cache.
- Fonturi optimizate.
- Randare progresivă.

Utilizează imagini și resurse vizuale de calitate maximă, inclusiv 4K/8K pentru exemple sau exporturi unde este justificat.

Servește însă imagini optimizate în funcție de dispozitiv.

Nu obliga browserul să descarce resurse 8K inutil.

Pentru logo-uri și materiale vectoriale, prioritatea este calitatea vectorială autentică.

Urmărește scoruri Lighthouse ridicate, cu țintă de 95+ pentru paginile comerciale publice, fără rezultate simulate sau raportări neexecutate.

---

# 12. ATELIERE, CONFIGURATOARE ȘI MOTOARE REUTILIZABILE

AVY Studio există deja.

Analizează infrastructura actuală și extinde-o.

Nu crea încă un AVY Studio independent.

Motoare reutilizabile candidate:

- Visual Editor.
- Template Engine.
- Interactive Page Builder.
- Document Builder.
- Multimedia Engine.
- Booking Engine.
- Collaboration Engine.
- Workflow Engine.
- Game Engine.
- QR/NFC Engine.
- AI Generation Engine.
- Export Engine.
- Publishing Engine.

Creează numai motoarele necesare și justificabile.

Nu implementa aceeași funcționalitate separat pentru fiecare produs.

Configuratoarele trebuie să ofere, unde este relevant:

- Editare directă.
- Previzualizare live.
- Salvare automată.
- Undo/redo.
- Versiuni.
- Duplicare.
- Reluarea proiectului.
- Import selectiv.
- Preluarea datelor din Brand Kit.
- Selectarea șabloanelor.
- Personalizare avansată.
- Configurare progresivă.
- Regenerarea unor elemente individuale.
- Export.
- Publicare.
- Colaborare.

Interfața inițială trebuie să fie simplă.

Funcțiile avansate se vor deschide gradual, în funcție de acțiunile utilizatorului.

Prioritizează introducerea informațiilor și editarea directă în platformă.

Nu obliga utilizatorii să încarce fișiere atunci când informațiile pot fi introduse sau preluate inteligent.

Butoane AI contextuale:

- Asistare cu AI.
- Construiește cu AI.
- Îmbunătățește.
- Personalizează.
- Tradu.
- Regenerează.
- Optimizează.
- Sugerează variante.

Fiecare operațiune AI trebuie să aibă:

- Scop clar.
- Cost cunoscut.
- Limită.
- Feedback.
- Posibilitatea corectării manuale.
- Validarea rezultatului.
- Gestionarea eșecurilor.

Nu genera integral produsul din nou dacă utilizatorul dorește modificarea unui singur element.

---

# 13. ȘABLOANE, MODELE ȘI EXEMPLE AVYRON

Nu crea marketplace.

Toate resursele comerciale vor fi produse și administrate de AVYRON.

Creează sau extinde infrastructura pentru:

- Șabloane.
- Modele.
- Teme.
- Fundaluri.
- Elemente grafice.
- Exemple.
- Preset-uri.
- Variante de design.
- Formate.
- Resurse reutilizabile.

Pentru fiecare categorie, creează un set inițial de exemple relevante, distincte și de calitate.

Permite generarea manuală sau asistată de AI.

Include:

- Editare.
- Ajustare.
- Îmbunătățire.
- Clasificare.
- Taguri.
- Compatibilitate.
- Versioning.
- Previzualizare.
- Validare.
- Variante Free și Premium.
- Activare.
- Dezactivare.
- Publicare controlată.

Nu utiliza resurse cu licență comercială neclară.

Nu folosi date sau identități reale ale clienților în exemple fără autorizare.

Nu genera sute de modele superficiale.

Prioritizează calitatea, varietatea utilă și relevanța comercială.

---

# 14. CELE ȘAPTE MODULE TRANSVERSALE

Module aprobate:

1. AVY Workspace.
2. AVY Brand Kit.
3. AVY Smart Packs.
4. AVY Smart Link.
5. AVY Credits & Commerce Engine.
6. AVY Connect.
7. AVY Partner Network.

Acestea reprezintă componente comune ale ecosistemului.

Nu sunt obligatoriu șapte aplicații independente sau șapte secțiuni publice.

Reutilizează componentele existente.

---

# 15. AVY WORKSPACE ȘI CLIENT PORTAL

Extinde Client Portal existent.

Nu crea autentificare separată.

Utilizatorul trebuie să folosească același cont AVYRON pentru:

- Servicii profesionale.
- Proiecte contractate.
- AVY Studio.
- Produse digitale.
- Credite.
- Abonamente.
- Comenzi.

Păstrează organizarea și designul actual al contului utilizatorului.

Adaugă funcționalitățile noi inteligent, fără reorganizare inutilă.

AVY Workspace poate permite:

- Spațiu personal.
- Spațiu familial.
- Spațiu comercial.
- Spațiu pentru evenimente.
- Spațiu organizațional.
- Mai multe identități.
- Proiecte.
- Produse active.
- Schițe.
- Modele.
- Brand Kit.
- Document Center Clients.
- Resurse multimedia.
- Colaboratori.
- Comenzi.
- Credite.
- Abonamente.
- Notificări.
- Statistici.
- Configurări.

Afișează numai secțiunile relevante utilizatorului.

Un client care utilizează doar o invitație digitală nu trebuie să vadă toate instrumentele industriale și comerciale.

Permite accesul la produsele cumpărate și administrarea acestora direct din cont.

---

# 16. SUPABASE — INFRASTRUCTURĂ COMPLEMENTARĂ

## Regula fundamentală

**Nu migra nimic din infrastructura existentă către Supabase.**

Cloudflare rămâne infrastructura principală AVYRON.

Rămân neschimbate:

- Autentificarea actuală.
- Conturile existente.
- Staff-ul.
- AVYRON OS.
- CRM-ul.
- Leadurile.
- Proiectele existente.
- Documentele existente.
- Document Center actual.
- Sistemele financiare.
- Abonamentele actuale.
- Agenții AI.
- Configurările.
- Bazele de date existente.
- Resursele Cloudflare existente.

Supabase se utilizează pentru noile funcționalități destinate clienților și utilizatorilor înregistrați, unde avantajele PostgreSQL, Storage, RLS și Realtime justifică integrarea.

Nu crea copii integrale ale datelor existente.

Nu introduce o a doua identitate a utilizatorului.

## Supabase PostgreSQL

Utilizează pentru noile date structurale relevante:

- Workspace-uri noi.
- Proiecte digitale noi.
- Configurări.
- Personalizări.
- Colaboratori.
- Apartenență la workspace.
- Roluri.
- Brand Kit nou, dacă infrastructura actuală nu este adecvată.
- Comentarii.
- Aprobări.
- Versiuni.
- Arhive familiale.
- Relații genealogice.
- Rezervări.
- Cozi.
- Închirieri.
- Sesiuni multiplayer.
- Guestbook.
- Document Collector.
- Datele operaționale ale produselor noi.
- Metadatele Document Center Clients.

Dacă o funcționalitate există deja și este adecvată, păstreaz-o.

Nu muta preventiv date în Supabase.

## Supabase Storage

Utilizează Supabase Storage pentru noile fișiere ale clienților, inclusiv fișierele voluminoase, în limitele planului autorizat.

Categorii:

- Documente.
- Fotografii.
- Videoclipuri.
- Audio.
- Arhive.
- Exporturi.
- Fișiere de proiect.
- Fișiere comerciale.
- Resurse personale.
- Resurse multimedia.

Nu stoca fișiere binare mari direct în PostgreSQL.

În PostgreSQL păstrează metadatele și referințele obiectelor Storage.

Utilizează:

- Bucket-uri private.
- Politici de acces.
- Linkuri semnate temporar.
- Identificatori unici.
- Validarea dimensiunilor.
- Validarea tipurilor de fișiere.
- Upload progress.
- Resumable uploads prin TUS, unde este adecvat.
- Compresie.
- Previzualizări optimizate.
- Gestionarea întreruperilor.
- Eliminarea fișierelor orfane.
- Monitorizarea spațiului.

Verifică limitele oficiale actuale Supabase înainte de configurare.

Respectă limita per fișier, limita totală a spațiului și limitele de trafic ale planului gratuit.

Nu promite încărcări nelimitate.

Nu transfera automat fișierele noi ale clienților către R2 sau alt furnizor la atingerea limitelor.

Cloudflare R2 existent rămâne intact și continuă să deservească infrastructura actuală.

## Supabase Realtime

Utilizează numai unde aduce valoare:

- Colaborare.
- Comentarii.
- Guestbook.
- Jocuri multiplayer.
- Clasamente live.
- Programări.
- Cozi.
- Aprobări.
- Status.

Nu crea abonamente Realtime inutile pentru date care nu necesită actualizare live.

## Autentificare și conectivitate

Păstrează identitatea AVYRON ca identitate oficială.

Analizează compatibilitatea cu mecanismele oficiale de autentificare externă Supabase.

Dacă integrarea directă este adecvată, utilizează mecanismele documentate oficial.

Altfel, utilizează backendul Cloudflare Workers pentru verificarea identității și autorizarea operațiunilor.

Nu cere parole suplimentare.

Nu inventa mecanisme JWT nesigure.

Analizează:

- API-urile Supabase.
- SDK-uri compatibile.
- Hyperdrive.
- Connection pooling.
- Conexiuni PostgreSQL.
- Regiuni UE.
- Securitate.
- Latență.
- Costuri.

Alege numai infrastructura necesară.

## RLS și izolare

Implementează politici reale pentru:

- Utilizatori.
- Workspace-uri.
- Colaboratori.
- Proprietari.
- Acces public.
- Acces privat.
- Documente.
- Fișiere.
- Realtime.

Verifică accesul efectiv pentru metoda de conectare aleasă.

Nu utiliza conexiuni cu privilegii administrative pentru operațiuni obișnuite ale utilizatorilor.

Nu expune service_role sau chei secrete în frontend.

Verifică granturile, politicile RLS, view-urile, funcțiile PostgreSQL și accesul Data API.

Nu utiliza metadate controlabile de utilizator pentru autorizare.

Testează explicit izolarea între clienți și workspace-uri.

## Free-First

Monitorizează:

- Dimensiunea bazei de date.
- Spațiul Storage.
- Egress.
- Conexiunile.
- Realtime.
- Interogările.
- Latența.
- Disponibilitatea.
- Costurile.
- Backupurile.
- Limitele furnizorului.

La atingerea cotelor:

- Informează utilizatorul.
- Permite eliberarea spațiului.
- Oprește controlat operațiunile suplimentare.
- Notifică administratorii.
- Nu activa automat un plan plătit.
- Nu muta automat datele.

Pregătește backup și restaurare pentru noile date, conform capabilităților reale.

Nu prezenta planul gratuit drept infrastructură cu disponibilitate comercială garantată.

## Configurare

Dacă lipsesc credențialele:

- Pregătește integrarea.
- Creează schemele SQL versionate.
- Creează adaptoarele.
- Documentează variabilele de mediu.
- Creează testele realizabile local.
- Marchează integrarea drept neconfigurată.
- Nu inventa credențiale.
- Nu marca Supabase drept conectat înainte de verificarea reală.

---

# 17. DOCUMENT CENTER CLIENTS

Creează un modul nou, distinct, denumit:

**Document Center Clients**

Acesta nu este o extensie a actualului Document Center.

Document Center existent rămâne intact, inclusiv:

- Documentele instituționale.
- Documentele staff.
- Contractele existente.
- Ofertele.
- Tipizatele.
- Fluxurile actuale.
- Accesul existent al clienților la documentele proiectelor contractate.

Nu migra nimic.

Document Center Clients va administra documentele și fișierele asociate noilor produse digitale și noilor funcționalități ale utilizatorilor.

Utilizează Supabase PostgreSQL și Supabase Storage.

Include:

- Foldere.
- Categorii.
- Dosare.
- Documente încărcate.
- Documente generate.
- Exporturi.
- Fotografii.
- Fișiere multimedia.
- Metadate.
- Etichete.
- Căutare.
- Previzualizare.
- Descărcare.
- Versiuni.
- Istoric.
- Permisiuni.
- Partajare securizată.
- Linkuri temporare.
- Retenție.
- Arhivare.
- Ștergere controlată.
- Monitorizarea spațiului.
- Audit.

AVY Document Collector va utiliza exclusiv această infrastructură.

Produsele noi precum Passport, Family Archive, Property Check, Smart Expiry și celelalte produse relevante vor utiliza același sistem de documente pentru clienți.

Nu crea câte un manager de fișiere independent pentru fiecare produs.

Accesul utilizatorului va fi disponibil prin Client Portal și AVY Workspace.

În AVYRON OS, creează acces administrativ contextual, strict autorizat.

Staff-ul nu trebuie să primească automat acces la fotografiile, documentele sau arhivele private ale utilizatorilor.

Document Center Clients trebuie să aibă propriile modele de date, reguli de acces, servicii backend și politici de stocare.

---

# 18. AVY BRAND KIT

Creează sau extinde sistemul universal de identitate reutilizabilă.

Include:

- Logo-uri și variante.
- Culori.
- Fonturi.
- Date comerciale.
- Date de contact.
- Website.
- Rețele sociale.
- Elemente grafice.
- Fotografii reprezentative.
- Preferințe vizuale.
- Stil de comunicare.
- Reguli de branding.
- Resurse reutilizabile.
- Mai multe branduri, conform abonamentului.

Toate produsele compatibile trebuie să poată prelua aceste informații.

Utilizatorul nu trebuie să introducă aceleași date de fiecare dată.

Identifică proiectele care utilizează versiuni anterioare ale Brand Kit.

Nu modifica automat proiectele finalizate fără acord.

---

# 19. AVY SMART PACKS

Creează sistem configurabil pentru pachete comerciale formate din produsele existente.

Pachete candidate:

- AVY Restaurant.
- AVY Beauty.
- AVY Automotive.
- AVY Real Estate.
- AVY Manufacturer.
- AVY Wedding.
- AVY Family.
- AVY Professional.
- AVY Rental.

Fiecare pachet poate include:

- Produse.
- Subproduse.
- Activări.
- Abonamente.
- Credite.
- Reduceri.
- Perioade.
- Beneficii.

Nu crea infrastructuri independente pentru pachete.

Pachetele sunt combinații configurabile ale produselor existente.

Permite administrarea componenței și a prețurilor din AVYRON OS.

Nu hardcoda pachetele în frontend.

---

# 20. AVY SMART LINK

Creează sau extinde sistemul universal pentru:

- Linkuri scurte.
- Linkuri personalizabile.
- QR dinamic.
- NFC.
- Destinații modificabile.
- Statistici.
- Acces public.
- Acces privat.
- Protecție prin parolă, unde este relevantă.
- Expirare.
- Revocare.
- Branding.
- Istoric.
- Domenii personalizate, numai unde infrastructura justifică acest lucru.

Exemplu: avyron.ro/s/AX82K

Utilizează același motor pentru toate produsele compatibile.

Nu crea generatoare QR independente.

Nu permite redirecționări abuzive, phishing sau destinații nesigure.

Separă linkurile publice ale produselor de accesul la datele private.

Dacă produsul este expirat, linkul trebuie să afișeze o stare controlată, fără pierderea imediată și nejustificată a datelor.

---

# 21. AVY CONNECT — FĂRĂ INTEGRĂRI INUTILE

AVY Connect va fi infrastructura tehnică reutilizabilă pentru comunicarea între componentele AVYRON și serviciile externe strict necesare.

Include:

- API-uri interne.
- Hooks.
- Webhooks.
- Evenimente.
- Adaptoare.
- Autorizare.
- Comunicații între motoare.
- Conectarea serviciilor existente.
- Widget-uri proprii, numai unde sunt necesare produselor AVYRON.
- Publicarea controlată a produselor.
- Extensibilitate pentru acces API comercial viitor.

Nu crea integrări cu:

- WordPress.
- WooCommerce.
- Shopify.
- Marketplace-uri externe.
- Platforme comerciale nesolicitate.
- CRM-uri externe inutile.
- Alte aplicații fără justificare.

Nu construi adaptoare speculative.

Nu adăuga furnizori externi dacă funcția poate fi realizată eficient prin infrastructura proprie.

Păstrează numai integrările aprobate și cele existente care sunt relevante.

White Label poate fi susținut prin configurări proprii AVYRON, fără dependențe externe inutile.

---

# 22. AVY PARTNER NETWORK

Extinde infrastructura actuală de parteneriate comerciale.

Nu crea marketplace.

Partenerii vor fi entități comerciale verificate, administrate și configurate de AVYRON.

Categorii:

- Tipografii.
- Producători de ambalaje.
- Producători de etichete.
- Firme de colantări.
- Producători NFC.
- Firme de gravură.
- Fotografi.
- Organizatori de evenimente.
- Furnizori de materiale publicitare.
- Alți parteneri reali și relevanți.

## Secțiunea pentru parteneri din paginile serviciilor

Fiecare serviciu care poate implica producție fizică sau colaborare comercială va avea infrastructură proprie de afișare a partenerilor eligibili.

De exemplu, la Carte de Vizită:

- Creează designul.
- Exportă digital.
- Solicită tipărirea.
- Vezi opțiunile de producție disponibile.

Secțiunea poate include:

- Partener disponibil.
- Denumire.
- Logo.
- Servicii.
- Specificații.
- Variante de materiale.
- Finisaje.
- Cantități.
- Tarife.
- Termene.
- Livrare.
- Condiții comerciale.
- Buton pentru ofertă sau comandă.

Afișarea trebuie să fie configurabilă din AVYRON OS.

Nu introduce parteneri fictivi.

Dacă nu există încă un partener verificat:

- Nu afișa tarife sau termene inventate.
- Păstrează opțiunea de producție dezactivată sau oferă solicitare de ofertă, dacă este funcțională.
- Permite achiziționarea produsului digital independent.
- Poți afișa o invitație discretă de colaborare pentru potențiali parteneri.

## Administrare internă

Include:

- Profil partener.
- Categorii deservite.
- Produse asociate.
- Tarife.
- Specificații tehnice.
- Comenzi.
- Fișiere de producție.
- Validări.
- Aprobări.
- Status.
- Termene.
- Comisioane.
- Solduri.
- Decontări.
- Istoric.
- Statistici.

Nu crea câte o secțiune administrativă principală pentru fiecare parteneriat.

Reutilizează infrastructura actuală de parteneri și comenzi.

Partenerul trebuie să primească numai informațiile necesare executării comenzii.

---

# 23. AVY CREDITS & COMMERCE ENGINE

Extinde sistemul comercial existent.

Nu crea o infrastructură financiară paralelă.

Modalități aprobate de monetizare:

- AVY Credits.
- AVY Studio Free.
- AVY Studio Start.
- AVY Studio Pro.
- AVY Studio Max.
- Business Subscriptions.
- Pay per Product.
- Pay per Export.
- Pay per Activation.
- Product Bundles.
- Physical Production.
- White Label.
- Storage & Hosting.
- API Access.
- AVY Rewards.

Integrează produsele noi în sistemele existente de:

- Produse.
- Clienți.
- Comenzi.
- Plăți.
- Facturare.
- Abonamente.
- Coduri comerciale.
- Statistici.
- Monitorizare financiară.

Toate prețurile trebuie configurabile.

Pentru fiecare produs sau subprodus, permite:

- Preț standard.
- Preț promoțional.
- Variante gratuite.
- Variante premium.
- Tarif per export.
- Tarif per activare.
- Tarif în credite.
- Abonament lunar.
- Abonament anual.
- Perioadă de testare.
- Reduceri.
- Pachete.
- Prețuri pentru producție fizică.
- Limite.
- Beneficii în funcție de abonament.

Nu hardcoda prețurile în componentele frontend.

Nu activa tarife comerciale nevalidate în producție.

---

# 24. AVY CREDITS — PORTOFEL ȘI ADĂUGARE CREDITE

Implementează un sistem universal de credite în contul utilizatorului.

Tipuri:

- Credite cumpărate.
- Credite incluse în abonament.
- Credite gratuite.
- Credite promoționale.
- Credite de recompensă.

Interfața trebuie să includă:

- Sold disponibil.
- Credite rezervate.
- Tipuri de credite.
- Istoric.
- Consum.
- Estimarea costului.
- Buton Adaugă credite.
- Pachete disponibile.
- Reîncărcare automată opțională.
- Bugete per proiect sau echipă, unde este relevant.

Configurație comercială inițială:

| Preț | Credite totale |
|---|---:|
| 10 lei | 100 |
| 50 lei | 525 |
| 100 lei | 1.100 |
| 250 lei | 2.875 |
| 500 lei | 6.000 |
| 1.000 lei | 12.500 |

Regula orientativă: 100 credite = 10 lei.

Pachetele și tarifele trebuie configurabile din AVYRON OS.

Implementează:

- Ledger tranzacțional.
- Idempotency.
- Rezervarea creditelor.
- Confirmarea consumului.
- Eliberarea rezervării în caz de eșec.
- Restituirea automată a consumului eșuat.
- Prevenirea soldului negativ.
- Prevenirea consumului duplicat.
- Istoric auditabil.
- Ajustări administrative autorizate.
- Reconciliere.
- Limitarea fraudei.
- Bugete.
- Coduri promoționale.
- Bonusuri.
- Recompense.

Creditele cumpărate nu expiră, ca regulă comercială inițială.

Creditele gratuite, promoționale și din abonamente pot avea reguli de expirare configurabile și comunicate transparent.

Utilizatorul trebuie să vadă costul exact înainte de confirmarea operațiunii.

Reîncărcarea automată trebuie să fie opțională, autorizată explicit și limitată prin buget.

Nu permite transferul creditelor între utilizatori sau retragerea în numerar, fără a afecta drepturile legale aplicabile rambursărilor.

Creditele sunt unități interne de consum AVYRON.

Separă-le de:

- Soldurile financiare ale partenerilor.
- Comisioanele retragibile.
- Punctele de fidelitate.
- Alte solduri existente.

Păstrează infrastructura financiară principală existentă ca sursă oficială pentru tranzacții și credite.

Validează tratamentul contabil și fiscal înainte de activarea comercială.

---

# 25. ABONAMENTE ȘI DREPTURI COMERCIALE

Integrează următoarele planuri în sistemul existent.

## AVY Studio Free

- Acces gratuit la configuratoare eligibile.
- Șabloane selectate.
- Credite gratuite configurabile.
- Funcționalități limitate.
- Branding AVYRON contextual.
- Achiziții individuale.

## AVY Studio Start

- Funcții suplimentare.
- Credite incluse.
- Exporturi eligibile.
- Șabloane suplimentare.
- Facilități specifice produselor.

## AVY Studio Pro

- Funcționalități avansate.
- Brand Kit extins.
- Colaborare.
- Exporturi premium.
- Generare AI avansată.
- Credite incluse.
- Resurse suplimentare.

## AVY Studio Max

- Limite superioare.
- Facilități profesionale.
- Mai multe identități și proiecte.
- Funcționalități comerciale extinse.
- Acces extins la resurse și exporturi.

Business Tools poate utiliza abonamente distincte.

Nu confunda noile abonamente cu abonamentele actuale pentru development.

Beneficiile trebuie particularizate în funcție de produs.

Implementează un sistem de entitlements verificat server-side:

- Plan.
- Produs.
- Subprodus.
- Variantă.
- Operațiune.
- Utilizator.
- Workspace.
- Rol.
- Perioadă.
- Limite.
- Credite.
- Facilități.

Prețurile, drepturile și limitele trebuie configurabile din AVYRON OS.

Utilizatorii trebuie să poată vedea și monitoriza beneficiile disponibile în cont.

Nu oferi acces la funcționalități premium doar prin verificări frontend.

---

# 26. STRIPE ȘI PREGĂTIREA NETOPIA

Stripe rămâne procesatorul de plăți principal.

Reutilizează integrarea actuală.

Extinde:

- Plăți individuale.
- Abonamente.
- Credite.
- Exporturi.
- Activări.
- Pachete.
- Comenzi multiple.
- Reduceri.
- Rambursări.
- Metode de plată salvate prin Stripe.
- Webhook-uri.
- Facturare conform infrastructurii existente.
- Reconciliere.

Implementează o abstracție comună pentru procesatorii de plăți, fără supraconstrucție.

Pregătește NETOPIA pentru posibilitatea integrării viitoare.

NETOPIA rămâne:

- Nepublic.
- Inactiv.
- Indisponibil în checkout.
- Fără tranzacții reale.
- Fără credențiale fictive.

Nu construi o integrare completă inutilă înainte de existența necesității și a credențialelor.

Verifică semnăturile webhook-urilor Stripe.

Previne replay, duplicatele și activările frauduloase.

Confirmarea frontend nu reprezintă sursă oficială pentru livrare.

Nu stoca datele complete ale cardurilor.

---

# 27. COȘ UNIVERSAL, EXPORT ȘI CHECKOUT

Creează sau extinde un sistem de coș universal.

Utilizatorul trebuie să poată configura produse diferite și să le adauge în același coș, unde fluxul comercial permite.

Exemple:

- Carte de vizită.
- Logo.
- Export premium.
- Invitație digitală.
- Manual digital.
- Activare Passport.
- Pachet de credite.
- Comandă fizică.
- Abonament eligibil.

Optimizează checkout-ul pentru:

- Utilizatori înregistrați.
- Utilizatori fără cont, unde produsul permite.
- Card salvat prin Stripe.
- Plată directă.
- Credite.
- Beneficii din abonamente.
- Reduceri.
- Coduri promoționale.

Permite plata direct la export, dacă produsul este eligibil.

Nu obliga utilizatorul să parcurgă pași inutili.

Separă operațiunile incompatibile comercial, inclusiv abonamentele și plățile punctuale, conform capabilităților procesatorului.

După confirmarea reală a plății:

- Înregistrează comanda.
- Acordă drepturile cumpărate.
- Lansează exportul.
- Activează produsul.
- Publică unde este autorizat.
- Inițiază comanda fizică, dacă este disponibilă.
- Trimite e-mail de confirmare.
- Actualizează pipeline-ul intern.
- Actualizează istoricul.
- Asociază documentele relevante.

Pentru utilizatorii fără cont, implementează acces securizat la produsul cumpărat și posibilitatea asocierii ulterioare cu un cont verificat.

Produsele care necesită administrare continuă pot necesita autentificare.

---

# 28. ACTIVARE, STOCARE ȘI PERIOADE DE UTILIZARE

Diferențiază:

- Produse descărcabile.
- Produse publicate online.
- Produse activate temporar.
- Produse administrate recurent.
- Produse multimedia.
- Instrumente operaționale.

Exemple:

- Logo sau carte de vizită: achiziție și export.
- Invitație digitală: activare per eveniment.
- Product Passport: activare și administrare.
- Smart Card: activare și actualizare.
- Family Archive: pachet de stocare sau abonament.
- Digital Memorial: perioadă de activare configurabilă.
- Business Tools: abonamente recurente.

Nu promite găzduire permanentă fără model operațional sustenabil.

Implementează:

- Perioade configurabile.
- Reînnoire.
- Notificări de expirare.
- Perioade de grație.
- Suspendare controlată.
- Exportul datelor.
- Retenție.
- Reactivare.
- Ștergere conform regulilor aplicabile.

Comunică transparent condițiile înainte de cumpărare.

---

# 29. UNIVERSAL PRODUCT REGISTRY ȘI CODIFICARE

Extinde registrul comercial existent.

Acesta trebuie să reprezinte sursa oficială pentru:

- Categorii.
- Subproduse.
- Variante.
- Prețuri.
- Coduri.
- Abonamente.
- Drepturi.
- Activări.
- Configurări.
- Rute.
- Disponibilitate.

Analizează sistemele actuale:

- SKU.
- EAN.
- GTIN.
- Coduri interne.
- Articole contabile.
- Identificatori de proiect.
- Identificatori comerciali.

Nu înlocui convențiile existente dacă sunt adecvate.

Nu modifica identificatorii istorici.

Completează structura pentru noile produse.

Pentru fiecare categorie și subprodus, definește unde este relevant:

- Product ID.
- Division Code.
- Category ID.
- Service Code.
- Variant ID.
- SKU.
- Accounting Code.
- Stripe Product ID.
- Stripe Price ID.
- Entitlement ID.
- Credit Operation ID.
- Template ID.
- Activation ID.
- Export ID.
- Smart Link ID.
- Version ID.
- Partner ID.
- Asset ID.

EAN/GTIN se utilizează numai pentru produse eligibile și identificatori atribuiți valid.

Nu genera coduri EAN comerciale arbitrare pentru servicii digitale.

Separă identificatorii interni de codurile oficiale.

Registrul trebuie să reflecte:

**29 de categorii comerciale, 44 de concepte și capabilitățile individuale aferente.**

---

# 30. INFRASTRUCTURA AI — FREE-FIRST

Analizează modelele și integrările AI existente.

Verifică documentația oficială actuală a Cloudflare Workers AI și a furnizorilor alternativi.

Furnizori candidați:

- Cloudflare Workers AI — prioritar.
- Groq.
- OpenRouter, pentru modele validate.
- Google Gemini API, dacă este eligibil și adecvat.
- Alți furnizori publici legitimi, numai dacă sunt necesari.

Nu integra toți furnizorii doar pentru diversitate.

Alege numai modele relevante și de încredere.

Verifică:

- Disponibilitatea.
- Licența.
- Drepturile comerciale.
- Limitele gratuite.
- Rate limits.
- Costurile.
- Calitatea.
- Latența.
- Limbile.
- Modalitățile suportate.
- Politicile privind datele.
- Retenția.
- Regiunile.
- Stabilitatea.
- Compatibilitatea tehnică.

Categorii de modele:

- Text.
- Raționament.
- Traducere.
- Clasificare.
- Analiza documentelor.
- OCR.
- Analiza imaginilor.
- Generare imagini.
- Editare imagini.
- Embeddings.
- Căutare semantică.
- Transcriere.
- Audio.

Nu utiliza LLM-uri pentru:

- Calcule financiare deterministe.
- Autorizare.
- Validarea plăților.
- Generarea identificatorilor.
- Verificări matematice simple.
- Operațiuni care pot fi executate mai eficient prin cod.

Nu transmite date sensibile furnizorilor AI externi fără verificarea condițiilor și autorizării necesare.

---

# 31. AVY AI ROUTER

Reutilizează sistemul actual, dacă există.

Extinde sau creează un router centralizat.

Rutarea trebuie să țină cont de:

- Tipul operațiunii.
- Produs.
- Calitatea necesară.
- Datele procesate.
- Limitele disponibile.
- Buget.
- Abonament.
- Credite.
- Permisiuni.
- Disponibilitate.
- Latență.
- Licență.
- Cost.

Implementează:

- Quota management.
- Rate limiting.
- Cache.
- Fallback între modele gratuite validate.
- Circuit breakers.
- Retry limitat.
- Timeout.
- Prioritizare.
- Queue management.
- Monitorizare.
- Cost attribution.
- Validarea rezultatelor.
- Structured outputs.

La atingerea limitelor gratuite:

- Utilizează alternativă gratuită validată.
- Amână operațiunea dacă este acceptabil.
- Oferă o alternativă deterministă.
- Informează utilizatorul.
- Eliberează creditele rezervate dacă operațiunea nu poate fi realizată.

Nu efectua trecere automată către servicii plătite.

Nu permite retry-uri necontrolate care consumă cote.

---

# 32. AGENȚII AI — CONSOLIDARE ȘI EXTINDERE

Analizează agenții actuali din AVYRON OS.

Nu crea automat câte un agent pentru fiecare responsabilitate.

Consolidează responsabilitățile în capabilități reutilizabile.

Direcții aprobate:

## Product Guardian

- Monitorizarea funcționalităților.
- Disponibilitatea produselor.
- Erori.
- Fluxuri întrerupte.
- Verificarea exporturilor.
- Product Health Score.

## Template Curator

- Generarea modelelor.
- Îmbunătățirea șabloanelor.
- Clasificare.
- Verificarea consistenței.
- Propuneri noi.
- Calitatea resurselor.

## AI Router Guardian

- Disponibilitatea modelelor.
- Limite.
- Alternative.
- Erori.
- Calitate.
- Modificări ale furnizorilor.

## Commerce Guardian

- Comenzi.
- Plăți.
- Activări.
- Credite.
- Anomalii.
- Reconciliere.
- Fluxuri comerciale incomplete.

## Growth Intelligence

Consolidează:

- SEO Intelligence.
- Customer Success.
- Product Evolution.
- Conversii.
- Retenție.
- Blocaje de utilizare.
- Oportunități comerciale.
- Recomandări de îmbunătățire.

## Partner Coordinator

- Parteneri.
- Comenzi fizice.
- Fișiere.
- Termene.
- Status.
- Comisioane.
- Incidente comerciale.

Integrează responsabilitățile Privacy Guardian în securitate, audit și monitorizare.

Extinde agenții existenți unde este adecvat:

- AVY Cost Guard.
- AVY Incident.
- AVY Knowledge Auditor.
- AVY Opportunity.
- AVY Renewal.
- AI AVY Prod.
- Media Manager.
- Alți agenți relevanți.

Creează agenți noi numai dacă auditul justifică necesitatea.

Fiecare agent sau capabilitate trebuie să aibă:

- Scop.
- Permisiuni limitate.
- Buget.
- Frecvență configurabilă.
- Loguri.
- Audit.
- Control de activare.
- Istoric.
- Reguli de escaladare.
- Acces minim necesar.
- Aprobări pentru acțiuni cu impact financiar, public sau asupra securității.

Nu acorda agenților acces nelimitat la AVYRON OS sau la datele private ale clienților.

Utilizează verificări deterministe pentru monitorizările care nu necesită AI.

---

# 33. FUNCȚIONALITĂȚI TRANSVERSALE

Implementează sau extinde funcționalitățile următoare.

Nu crea obligatoriu pagini publice ori secțiuni principale separate.

## Universal Search

Căutare în:

- Produse.
- Subproduse.
- Proiecte.
- Documente.
- Resurse.
- Șabloane.
- Comenzi.
- Workspace-uri.

Respectă permisiunile înainte de căutare și afișarea rezultatelor.

Utilizează căutare semantică numai unde este justificată.

## AVY Command Center

Acces rapid la:

- Navigare.
- Operațiuni.
- Proiecte.
- Produse.
- Configurări.
- Acțiuni contextuale.

Reutilizează sistemul existent.

## Notification Center

Unifică notificările relevante:

- Comenzi.
- Generări.
- Exporturi.
- Programări.
- Aprobări.
- Colaborare.
- Expirări.
- Credite.
- Abonamente.
- Incidente.

Adaptează infrastructura existentă.

Permite preferințe individuale.

## Collaboration Engine

Include:

- Invitarea colaboratorilor.
- Roluri.
- Editare.
- Comentarii.
- Aprobări.
- Istoric.
- Versioning.
- Revocarea accesului.
- Realtime unde este necesar.

## Feature Flags

Permite activarea și dezactivarea:

- Produselor.
- Subproduselor.
- Funcțiilor.
- Integrărilor.
- Modelelor AI.
- Exporturilor.
- Metodelor de plată.
- Funcțiilor experimentale.

Verifică feature flags și în backend.

## Revenue Intelligence

Include:

- Venituri.
- Costuri AI.
- Costuri infrastructură.
- Costuri procesare plăți.
- Costuri producție.
- Consum credite.
- Marje.
- Profitabilitate per produs.
- Conversii.
- Abonamente.
- Retenție.
- Rambursări.

Separă veniturile efective de estimări și de consumul creditelor.

## Customer Onboarding

Implementează:

- Ghidare contextuală.
- Instrucțiuni scurte.
- Sugestii.
- Exemple.
- Validări.
- Stări inițiale utile.

Nu crea tutoriale lungi și repetitive.

## Project Versioning

Salvare, recuperare, duplicare și istoric pentru produsele compatibile.

## Universal Template Engine

Administrarea centralizată a șabloanelor proprietare AVYRON.

Nu crea marketplace.

---

# 34. AVYRON OS — EXTINDERE FĂRĂ REDESIGN

Păstrează:

- Designul actual.
- Organizarea actuală.
- Navigarea actuală.
- Rolurile.
- Permisiunile.
- Fluxurile existente.

Nu face redesign general.

Nu crea zeci de secțiuni principale.

Adaptează secțiunile existente prin:

- Subsecțiuni.
- Taburi.
- Panouri contextuale.
- Pagini de detaliu.
- Configurări.
- Extinderea componentelor actuale.

AVY Studio va avea o secțiune generală sau va extinde secțiunea deja existentă.

Structură conceptuală:

- Prezentare generală.
- Design și identitate vizuală.
- Passport.
- Memories & Creative.
- Business Tools.
- Șabloane și resurse.
- Configurări și statistici.

Integrează:

- Creditele și abonamentele în sistemul financiar actual.
- Agenții în sistemul existent de agenți AI.
- Modelele AI în infrastructura actuală.
- Supabase în infrastructură și monitorizare.
- Partenerii în sistemele existente.
- Document Center Clients ca infrastructură separată.
- Resursele instituționale în sistemele actuale.
- Produsele noi în registrul comercial.
- Comenzile în pipeline-ul existent.

Unde nu există infrastructură adecvată, creeaz-o.

Nu crea secțiuni redundante.

---

# 35. ADMINISTRAREA INDIVIDUALĂ A PRODUSELOR

Fiecare categorie și subprodus trebuie să poată fi administrat din AVYRON OS.

Permite:

- Vizualizarea stării.
- Disponibilitate.
- Activare/dezactivare.
- Prețuri.
- Reduceri.
- Variante.
- SKU.
- Coduri contabile.
- Abonamente.
- Entitlements.
- Tarife în credite.
- Șabloane.
- Exemple.
- Modele AI.
- Limite.
- API-uri relevante.
- Comenzi.
- Exporturi.
- Activări.
- Parteneri.
- Configurări de stocare.
- Statistici.
- Costuri.
- Profitabilitate.
- SEO.
- Incidente.
- Audit.
- Feature flags.
- Configurări specifice.

Creează un model administrativ comun, extensibil prin taburi contextuale.

Nu obliga administratorii să modifice codul pentru fiecare schimbare comercială obișnuită.

Respectă permisiunile staff actuale.

---

# 36. SEO, GEO, AEO ȘI VIZIBILITATE INDIVIDUALĂ

Realizează optimizare individuală pentru:

- Pagina /studio.
- Cele patru divizii.
- Cele 29 de categorii.
- Subprodusele cu intenții de căutare distincte.
- Pachetele comerciale relevante.

Pentru fiecare serviciu, realizează:

- Audit de piață.
- Analiza concurenței.
- Analiza intenției de căutare.
- Keyword research.
- Expresii relevante în limba română.
- Variante long-tail.
- Meta title.
- Meta description.
- Headings.
- Conținut semantic.
- Canonical.
- Hreflang.
- Open Graph.
- Favicon contextual.
- Imagini optimizate.
- Breadcrumbs.
- Internal linking.
- Sitemap.
- Structured data valid.
- Întrebări frecvente utile.
- Conținut orientat către beneficii și utilizare.

De exemplu, utilizatorul care caută:

- Creator carte de vizită online.
- Generator invitații digitale.
- Meniu restaurant QR.
- Programări online salon.
- Card digital de urgență.
- Manual digital produs.
- Organizator nuntă online.
- Calculator costuri producție.
- Album digital eveniment.
- Colectare documente clienți.

Trebuie să poată găsi pagina comercială relevantă și să înceapă utilizarea produsului fără a fi obligat să navigheze mai întâi prin toate serviciile AVYRON.

Nu inventa volume de căutare sau statistici.

Utilizează instrumentele existente și sursele verificabile.

Dacă lipsesc credențialele necesare cercetării, documentează limitele.

Configurează sitemap-uri corespunzătoare infrastructurii actuale.

Utilizează Search Console și celelalte instrumente existente numai dacă sunt configurate și autorizate.

Monitorizează:

- Indexare.
- Erori de crawl.
- Canonical.
- Impresii.
- Click-uri.
- Conversii.
- Performanță.
- Probleme de conținut duplicat.

Nu crea pagini doorway, pagini goale sau conținut automat generat fără valoare.

Nu promite indexare sau poziționare garantată.

Protejează de indexare:

- Ateliere private.
- Proiecte individuale.
- Documente.
- Arhive familiale private.
- Date medicale.
- Dosare.
- Resurse securizate.

Robots.txt și noindex nu înlocuiesc autentificarea și autorizarea.

---

# 37. BACKEND ȘI INFRASTRUCTURĂ

Păstrează infrastructura Cloudflare ca principală.

Utilizează, conform necesităților:

- Workers.
- Pages.
- D1.
- R2.
- KV.
- Workers AI.
- Queues.
- Workflows.
- Durable Objects, unde sunt justificate.
- Hyperdrive, unde este justificat.
- Supabase PostgreSQL.
- Supabase Storage.
- Supabase Realtime.

Nu introduce tehnologii doar pentru că sunt disponibile.

Pentru fiecare domeniu de date, stabilește:

- Sursa oficială.
- Identificatorul.
- API-ul responsabil.
- Regulile de citire.
- Regulile de scriere.
- Permisiunile.
- Evenimentele relevante.
- Politica de retenție.
- Backupul.
- Comportamentul în caz de indisponibilitate.

Evită scrierile duble necontrolate între D1 și Supabase.

Nu presupune existența tranzacțiilor atomice între baze de date diferite.

Pentru fluxurile care implică ambele infrastructuri, implementează:

- Idempotency.
- Evenimente.
- Reconciliere.
- Retry controlat.
- Recuperarea operațiunilor.
- Verificarea consistenței.

Implementează API-uri securizate, validarea schemelor, rate limiting, timeout, caching și observabilitate.

Nu duplica API-urile și webhook-urile existente.

---

# 38. SECURITATE ȘI CONFIDENȚIALITATE

Realizează evaluarea de securitate conform bunelor practici actuale OWASP și arhitecturii AVYRON.

Include:

- Least privilege.
- Tenant isolation.
- RBAC.
- Permisiuni granulare.
- Verificări server-side.
- Protecție IDOR/BOLA.
- Protecție XSS.
- Protecție CSRF, unde este aplicabilă.
- Protecție SSRF.
- Validarea URL-urilor.
- Validarea fișierelor.
- Protecție upload.
- Scanare anti-malware prin infrastructură existentă sau soluții validate.
- Rate limiting.
- Anti-spam.
- Secret management.
- Audit.
- Criptare adecvată.
- Retenție.
- Exportul datelor.
- Ștergerea datelor.
- Revocarea accesului.
- Backup.
- Restaurare.

Protejează suplimentar:

- Datele copiilor.
- Arhivele familiale.
- Documentele personale.
- Informațiile medicale.
- Datele financiare.
- Datele de localizare.
- Materialele private.

Separă informațiile publice de cele private.

Nu utiliza date private ale clienților pentru antrenarea sau îmbunătățirea modelelor fără temei și autorizare adecvate.

Tratează fișierele și conținutul încărcat drept date neîncrezătoare.

Protejează agenții și generatoarele AI împotriva prompt injection și accesului neautorizat.

Pentru produsele sensibile, documentează riscurile și cerințele juridice înainte de lansare.

---

# 39. MONITORIZARE ȘI CONTROLUL COSTURILOR

Integrează toate componentele noi în infrastructura actuală de monitorizare, inclusiv logs.avyron.ro, unde este aplicabil.

Monitorizează:

- Disponibilitate.
- Erori frontend.
- Erori backend.
- Latență.
- Performanță.
- API-uri.
- Modele AI.
- Cote gratuite.
- Supabase PostgreSQL.
- Supabase Storage.
- Realtime.
- D1.
- R2.
- Exporturi.
- Generări.
- Plăți.
- Webhook-uri.
- Credite.
- Comenzi.
- Activări.
- Stocare.
- Trafic.
- Costuri.
- Venituri.
- Marje.
- Profitabilitate.

Extinde AVY Cost Guard.

Atribuie consumurile produsului, operațiunii și workspace-ului.

Nu expune informații private în loguri.

Configurează alerte și praguri.

Implementează mecanisme de oprire controlată a funcțiilor care depășesc limitele.

Nu activa resurse plătite fără autorizare.

---

# 40. LIFECYCLE ȘI DISPONIBILITATE COMERCIALĂ

Fiecare produs și subprodus trebuie să aibă stare controlabilă:

- Development.
- Internal Testing.
- Private Beta.
- Public Beta.
- Commercial Ready.
- Maintenance.
- Disabled.

Separă existența produsului în registrul intern de disponibilitatea sa publică.

Nu permite cumpărarea dacă:

- Plata nu este verificată.
- Exportul nu funcționează.
- Activarea nu funcționează.
- Lipsesc integrări esențiale.
- Există vulnerabilități critice.
- Costurile nu sunt controlate.
- Nu există partener verificat pentru producția fizică.
- Funcționalitatea este doar demonstrativă.

Produsele incomplete nu trebuie prezentate drept disponibile comercial.

Permite oprirea rapidă a unei funcționalități fără afectarea întregii platforme.

---

# 41. TESTARE ȘI QUALITY ASSURANCE

Execută teste relevante:

- Unit tests.
- Integration tests.
- End-to-end tests.
- Regression tests.
- Security tests.
- RLS tests.
- Tenant isolation tests.
- Payment tests.
- Webhook tests.
- Credit ledger tests.
- Concurrency tests.
- Export validation.
- Mobile compatibility.
- Accessibility tests.
- Performance tests.
- SEO validation.
- Backup and restore tests.
- Failure recovery tests.

Verifică explicit:

1. Utilizatorul A nu poate accesa datele utilizatorului B.
2. Staff-ul nu primește permisiuni nejustificate.
3. Document Center actual nu este afectat.
4. Document Center Clients este separat funcțional.
5. Plățile duplicate nu generează activări duplicate.
6. Generările eșuate nu consumă definitiv credite.
7. Rezervările simultane nu produc suprapuneri nepermise.
8. Linkurile private nu expun date neautorizate.
9. Limitele AI sunt respectate.
10. Limitele Supabase Storage sunt respectate.
11. Fișierele voluminoase sunt gestionate controlat.
12. Serviciile existente continuă să funcționeze.
13. Supabase nu afectează infrastructura actuală.
14. Indisponibilitatea Supabase nu blochează serviciile AVYRON existente.
15. Datele istorice rămân intacte.
16. Exporturile corespund formatelor declarate.
17. Toate paginile funcționează prin acces direct.
18. Faviconurile contextuale se actualizează corect.
19. Schimbarea RO/EN funcționează integral.
20. Titlurile și metadatele sunt localizate.
21. Rutele publice sunt accesibile crawlerelor.
22. Paginile private nu sunt accesibile neautorizat.
23. Secțiunile de parteneri nu afișează informații fictive.
24. Logo 2D/3D păstrează funcționalitățile anterioare.

Nu marca testele drept reușite dacă nu au fost executate.

---

# 42. PRODUCT DEFINITION OF DONE

Fiecare produs poate fi considerat pregătit comercial numai dacă are, conform particularităților:

- Pagină proprie.
- URL propriu.
- Acces direct.
- Titlu în limba română.
- Versiune în engleză.
- Favicon contextual.
- Identitate vizuală.
- SEO individual.
- Exemple.
- Șabloane.
- Configurator sau interfață operațională.
- Backend funcțional.
- Bază de date.
- Permisiuni.
- Salvare.
- Editare.
- Previzualizare.
- AI, unde aduce valoare.
- Drepturi comerciale.
- Prețuri configurabile.
- Stripe.
- AVY Credits, unde sunt eligibile.
- Export sau activare.
- Notificări.
- Secțiune de parteneri, unde este relevantă.
- Administrare internă.
- Coduri comerciale.
- Statistici.
- Monitorizare.
- Testare.
- Documentație.
- Validarea securității.
- Gestionarea erorilor.
- Compatibilitate web/mobile.

Criteriile neaplicabile trebuie justificate individual.

---

# 43. PLAN GENERAL DE IMPLEMENTARE

Implementează incremental, fără a obliga proiectul să aștepte finalizarea tuturor produselor înaintea validării primelor.

## Faza 0 — Institutional Audit

- Audit complet.
- Inventar.
- Matrice de reutilizare.
- Identificarea riscurilor.
- Registrul dependențelor.
- Plan persistent.

## Faza 1 — Shared Foundation

- Registrul central.
- Modele de date.
- AVY Studio.
- Workspace.
- Brand Kit.
- Smart Link.
- Permisiuni.
- Feature flags.
- Supabase.
- Document Center Clients.

## Faza 2 — Commerce

- AVY Credits.
- Abonamente.
- Entitlements.
- Coș.
- Checkout.
- Stripe.
- Comenzi.
- Exporturi.
- Activări.
- Pregătirea NETOPIA.

## Faza 3 — Public Platform & AVYRON OS

- Pagina /studio.
- Punctele de acces.
- Mutarea Logo 2D/3D.
- Structura celor patru divizii.
- Rutele individuale.
- Internaționalizarea.
- Extinderea Client Portal.
- Extinderea dashboardului intern.

## Faza 4 — Design și identitate vizuală

- Cele opt categorii.
- Subproduse.
- Ateliere.
- Șabloane.
- Exporturi.
- Parteneri relevanți.

## Faza 5 — Passport

- Cele șapte categorii.
- Identități digitale.
- Documente.
- QR.
- Garanții.
- Manuale.
- Rapoarte.

## Faza 6 — Memories & Creative

- Cele șase categorii.
- Multimedia.
- Colaborare.
- Realtime.
- Experiențe interactive.

## Faza 7 — Business Tools

- Cele opt categorii.
- Instrumente operaționale.
- Rezervări.
- Fluxuri.
- Automatizări.
- Statistici.

## Faza 8 — Commercial Expansion

- Smart Packs.
- Partner Network.
- AVY Connect.
- White Label.
- Optimizarea agenților.
- Extinderea șabloanelor.

## Faza 9 — Quality & Commercial Release

- Securitate.
- Audit.
- Testare.
- SEO.
- Performanță.
- Verificarea costurilor.
- Validarea comercială.
- Pregătirea lansării etapizate.

Ordinea poate fi optimizată după audit.

Respectă dependențele.

Nu lansa produse incomplete.

Nu crea toate paginile superficial înaintea infrastructurii necesare.

Finalizează vertical fluxuri funcționale complete, de la configurare până la livrare și administrare.

---

# 44. DOCUMENTAȚIE ȘI CONTINUITATE INSTITUȚIONALĂ

Actualizează documentația AVYRON permanent.

Creează, dacă nu există documente echivalente:

- AVY Studio Master Plan.
- Product Registry.
- Product Specifications.
- Architecture Decisions.
- Route & SEO Registry.
- Supabase Integration Architecture.
- Database Ownership Matrix.
- Document Center Clients Specification.
- Storage Policy.
- AI Provider Registry.
- AI Agent Responsibility Matrix.
- Commerce Architecture.
- AVY Credits Specification.
- Entitlements Matrix.
- Partner Network Specification.
- Security Model.
- Testing Matrix.
- Implementation Tracker.
- Release Checklist.
- Operational Runbook.

Denumirile și amplasarea documentelor trebuie adaptate convențiilor actuale.

Pentru fiecare categorie și subprodus, documentează:

- Scop.
- Funcționalități.
- Flux.
- Interfață.
- URL.
- SEO.
- Backend.
- Date.
- Permisiuni.
- Monetizare.
- Costuri.
- Exporturi.
- Parteneri.
- Limitări.
- Teste.
- Stare.

Actualizează PROJECT_CONTINUITY.md și documentele relevante.

Asigură continuitatea între sesiunile Codex fără dependență de memoria conversațiilor.

---

# 45. GITHUB ȘI CONTROLUL MODIFICĂRILOR

Respectă workflow-ul actual și AGENTS.md.

Lucrează pe branch dedicat sau conform regulilor repository-ului.

Împarte implementarea în unități coerente și verificabile.

Nu suprascrie modificările existente neasociate sarcinii.

Nu elimina cod funcțional fără justificare.

Nu efectua migrări destructive.

Nu utiliza date reale ale clienților în testele demonstrative.

Nu introduce secrete în repository.

Utilizează configurații separate pentru dezvoltare, testare și producție, conform infrastructurii existente.

Pregătește modificările pentru review.

Nu efectua merge, deploy sau publicare în producție fără autorizare explicită.

---

# 46. RAPORTARE ȘI REZULTAT FINAL

Nu te limita la redactarea unui plan.

După audit, începe implementarea efectivă a componentelor care pot fi realizate în siguranță.

Pentru fiecare etapă, raportează:

- Ce exista anterior.
- Ce ai reutilizat.
- Ce ai modificat.
- Ce ai creat.
- Ce ai optimizat.
- Ce ai testat.
- Rezultatele verificărilor.
- Ce este funcțional.
- Ce nu este încă funcțional.
- Ce necesită credențiale.
- Ce necesită autorizare.
- Ce riscuri există.
- Ce costuri pot apărea.
- Ce limite au fost identificate.
- Ce urmează.

Dacă proiectul depășește capacitatea unei singure sesiuni, nu simplifica artificial cerințele.

Finalizează unități funcționale coerente.

Actualizează trackerul și documentația persistentă.

Asigură posibilitatea continuării exacte din stadiul verificat.

Nu declara întregul portofoliu implementat dacă produsele nu îndeplinesc criteriile individuale de acceptanță.

---

# 47. PRINCIPIILE STRATEGICE FINALE

AVY Studio trebuie să devină o extensie comercială și funcțională inteligentă a AVYRON, prin care utilizatorii pot crea și administra produse digitale fără complexitate tehnică inutilă.

Menține permanent următoarele principii:

- Cloudflare-First.
- Supabase complementar.
- Zero migrare a datelor existente.
- Document Center Clients separat.
- Identitate AVYRON unică.
- Platforma publică actuală protejată.
- Dashboard intern păstrat.
- Free-First.
- Security-First.
- Zero duplicare inutilă.
- Zero integrări speculative.
- Fără marketplace.
- Modularitate.
- Performanță.
- UI/UX premium.
- Limba română implicită.
- Engleză la selectarea RO/EN.
- URL-uri individuale.
- Vizibilitate organică individuală.
- Faviconuri contextuale.
- Șabloane proprietare AVYRON.
- Parteneriate reale.
- Monetizare configurabilă.
- Funcționalitate verificabilă.
- Continuitate instituțională.

Rezultatul urmărit este un ecosistem cu 29 de categorii comerciale, 44 de concepte integrate, șapte module transversale și infrastructură centralizată, care poate fi extins fără duplicare și fără afectarea activităților existente.

**Simplitate pentru utilizator. Complexitate gestionată inteligent în backend. Control complet din AVYRON OS.**

Începe cu auditul repository-ului actual, creează planul persistent de implementare și continuă cu dezvoltarea efectivă conform prezentei specificații.
