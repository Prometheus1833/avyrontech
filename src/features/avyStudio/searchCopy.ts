import type { PublicStudioService } from "./registry";

type ServiceCopy = readonly [
  title: string,
  description: string,
  action: string,
  question: string,
  answer: string,
];

export const studioSearchCopy = {
  "logo-profesional": {
    ro: ["Logo profesional pentru brandul tău", "Creează o identitate pe care clienții o recunosc. Încearcă un logo pentru site și tipar sau explorează variante 3D pentru video.", "Creează-ți logo-ul", "Ce variantă se potrivește brandului meu?", "Alege un logo vectorial dacă îl vei folosi pe cărți de vizită, ambalaje sau pe site. Încearcă varianta 3D dacă pregătești un video de prezentare sau o animație."],
    en: ["Professional logo design for your brand", "Give your business a mark people can recognise. Try a logo for your website and print, or explore 3D options for video.", "Start designing your logo", "Which logo suits my brand?", "Choose a vector logo for business cards, packaging or your website. Try a 3D design for an animated intro or a brand video."],
  },
  "carte-de-vizita": {
    ro: ["Cărți de vizită cu cod QR și Smart Card", "Lasă-le oamenilor un contact pe care îl salvează pe loc. Alege o carte de vizită pentru tipar sau pregătește un Smart Card pentru telefon.", "Creează-ți cartea de vizită", "Cum salvează cineva datele mele de contact?", "Codul QR de pe cartea tipărită transmite datele de contact. Când trimiți cardul de la distanță, fișierul VCF permite importul direct în agenda telefonului."],
    en: ["QR business cards and digital smart cards", "Give people a contact they can save on the spot. Design a printed business card or set up a digital card for their phone.", "Design your business card", "How do people save my contact details?", "The printed QR code carries your contact details. If you share your card remotely, a VCF file lets the recipient add you directly to their address book."],
  },
  "ambalaje-personalizate": {
    ro: ["Design de ambalaje și etichete personalizate", "Fă produsul ușor de recunoscut pe raft. Alege formatul, materialul și tirajul pentru etichetă, cutie sau manșon și cere o ofertă.", "Alege ambalajul produsului", "Ce pregătesc înainte să cer o ofertă?", "Pentru o etichetă, măsoară zona pe care se va lipi. Pentru o cutie, pornește de la dimensiunile produsului. Dacă ai dubii despre material, poți cere o recomandare în configurator."],
    en: ["Custom packaging and label design", "Give your product packaging that fits what is inside. Choose the size, material and quantity for a label, box or sleeve and request a quote.", "Choose your packaging", "What do I need for a quote?", "For a label, measure the area where it will go. For a box, start with the dimensions of your product. You can ask for advice on the material in the configurator."],
  },
  "materiale-publicitare": {
    ro: ["Flyere, afișe și bannere pentru evenimente", "Fă-ți evenimentul vizibil de la intrare până la stand. Alege materialul, formatul și tirajul, apoi trimite cererea pentru o ofertă.", "Alege materialele evenimentului", "Ce material se potrivește locului?", "Un flyer poate fi luat acasă, un afiș poate orienta vizitatorii, iar un roll-up marchează standul. Spune-ne unde îl folosești și când ai nevoie de el."],
    en: ["Flyers, posters and banners for events", "Make your event visible from the entrance to the stand. Pick a format and print run, then send your choices for a quote.", "Choose your event materials", "Which format suits the venue?", "Visitors can take a flyer home, a poster can direct them, and a roll-up can mark your stand. Tell us where it will go and when you need it."],
  },
  "meniu-digital": {
    ro: ["Meniu digital pentru restaurant și cafenea", "Pune preparatele zilei la îndemâna clienților. Adaugă preparatele și prețurile, verifică meniul pe ecran și pregătește-l pentru telefon sau tipar.", "Creează meniul localului", "Cum trimit meniul zilei pe WhatsApp?", "Alege versiunea text pentru un mesaj cu preparate și prețuri. Versiunea pentru browser se deschide pe telefon și poate fi imprimată pentru mese."],
    en: ["Digital menus for restaurants and cafés", "Show customers what is cooking today. Add dishes and prices, preview the menu and prepare it for phones or print.", "Create your restaurant menu", "How do I share today's menu over WhatsApp?", "Use the text version to send dishes and prices in a message. The browser version opens on a phone and can be printed for tables."],
  },
  "colantari-auto-design": {
    ro: ["Design de colantare auto pentru firme și flote", "Fă firma recognoscibilă și pe drum. Alege cât din vehicul vrei să colantezi și cere o ofertă pentru modelul tău și localitatea de montaj.", "Alege cum colantezi vehiculul", "De ce contează modelul exact al vehiculului?", "Forma ușilor, îmbinările și mânerele schimbă zona pe care se poate monta grafica. Spune-ne marca, modelul și anul ca să putem stabili suprafața potrivită."],
    en: ["Vehicle graphics and fleet wrap design", "Make your company recognisable on the road. Choose how much of the vehicle to cover and request a quote for your model and fitting location.", "Choose your vehicle graphics", "Why do you need the exact vehicle model?", "Doors, seams and handles change where the artwork can go. The make, model and year help us determine the right coverage."],
  },
  "studio-produse": {
    ro: ["Catalog digital de produse cu prețuri", "Trimite-le clienților gama într-un singur catalog. Adaugă denumirile și prețurile, verifică pagina și folosește lista și într-o foaie de calcul.", "Construiește catalogul tău", "Pot folosi lista și pentru actualizarea prețurilor?", "Da. Versiunea CSV se deschide într-o foaie de calcul. Pentru clienți, alege pagina de catalog care se deschide în browser."],
    en: ["Digital product catalogue with prices", "Send clients your range in one catalogue. Add names and prices, review the page and reuse the list in a spreadsheet.", "Build your product catalogue", "Can I reuse the list to update prices?", "Yes. Open the CSV version in a spreadsheet. To send your range to customers, choose the catalogue page that opens in a browser."],
  },
  "pasaport-locuinta": {
    ro: ["Pașaport digital al locuinței", "Ține într-un loc garanțiile, echipamentele și reviziile locuinței. Găsești repede ce îți trebuie când programezi service-ul sau predai cheile.", "Adună datele locuinței", "Pot continua dosarul după ce închid pagina?", "Salvează copia editabilă înainte să pleci. La revenire o poți deschide și adăuga ultima intervenție sau o garanție nouă."],
    en: ["Digital home passport and maintenance record", "Keep home equipment, warranties and maintenance history together. Find what you need when arranging a repair or handing over the keys.", "Start your home record", "Can I pick up where I left off?", "Save an editable backup before you leave. Open it later to add the latest service visit or a new warranty."],
  },
  "pasaport-lucrare": {
    ro: ["Pașaport digital pentru predarea lucrărilor", "Predă o lucrare cu etapele, materialele și observațiile la un loc. Clientul știe ce s-a făcut și ce mai are de verificat.", "Pregătește predarea lucrării", "Ce trec în pașaport la recepție?", "Adaugă fiecare etapă, materialele folosite, executantul și data verificării. Păstrează observațiile la etapa la care se referă."],
    en: ["Digital handover record for completed work", "Hand over a job with its stages, materials and notes together. Your client can see what was done and what still needs checking.", "Prepare your project handover", "What goes into the handover record?", "Add each stage, the materials used, the contractor and the review date. Keep any notes alongside the stage they apply to."],
  },
  "identificare-animale": {
    ro: ["Profil de identificare pentru animale de companie", "Pregătește datele utile dacă animalul se pierde. Adaugă semnele distinctive și un număr la care poate suna persoana care îl găsește.", "Creează profilul animalului", "Ce date e util să includ?", "Scrie numele, specia și câteva semne ușor de observat. Alege un contact pe care îl poți distribui persoanelor care găsesc animalul."],
    en: ["Identification profile for pets", "Keep the details that matter if your pet goes missing. Add distinguishing marks and a number that someone who finds it can call.", "Create your pet’s profile", "What should I include?", "Add the pet’s name, species and marks that are easy to recognise. Choose contact details you are comfortable sharing with a finder."],
  },
  "card-digital-urgenta": {
    ro: ["Card digital cu persoane de contact în caz de urgență", "Alege pe cine să sune cineva în caz de urgență. Pune contactele în ordinea potrivită și pregătește cardul pentru telefon sau tipar.", "Adaugă contactele de urgență", "Îl pot păstra și în portofel?", "Versiunea pentru browser poate fi imprimată. Păstrează pe card numele, numerele aprobate și ordinea de apelare."],
    en: ["Digital emergency contact card", "Choose who should be called in an emergency. Put contacts in order and prepare the card for a phone or a printed copy.", "Add emergency contacts", "Can I keep a copy in my wallet?", "You can print the browser version. Include the agreed names and numbers, along with the order in which to call them."],
  },
  "evenimente-digitale": {
    ro: ["Invitații digitale pentru evenimente", "Trimite invitația cu data și locul deja completate. Invitații pot adăuga evenimentul în calendar sau redeschide detaliile din mesaj.", "Creează invitația evenimentului", "Cum adaugă invitații evenimentul în calendar?", "Trimite fișierul de calendar împreună cu mesajul. Acesta include numele, data și locul evenimentului. Verifică detaliile înainte de trimitere."],
    en: ["Digital invitations for events", "Send an invitation with the date and venue already filled in. Guests can add the event to their calendar or revisit the details in your message.", "Create your event invitation", "How do guests add this to their calendar?", "Send the calendar file with your message. It includes the event name, date and venue. Check the details before sharing it."],
  },
  "cadouri-digitale": {
    ro: ["Cadou digital cu mesaje și dedicații", "Strânge urările prietenilor într-un singur album. Pune mesajele în ordinea dorită și trimite un cadou la care destinatarul poate reveni.", "Adună mesajele pentru cadou", "Cum îl citește persoana care îl primește?", "Poți trimite albumul ca pagină care se deschide în browser sau ca EPUB pentru o aplicație de lectură."],
    en: ["Digital gift album with personal messages", "Gather friends’ wishes into one album. Arrange their messages and send a gift the recipient can return to.", "Collect messages for your gift", "How does the recipient read it?", "Send the album as a page that opens in a browser or as an EPUB for a reading app."],
  },
  "pagini-comemorative": {
    ro: ["Pagini comemorative și albume de amintiri", "Adună poveștile și amintirile familiei într-un album pe care îl puteți reciti împreună. Alege mărturiile și ordinea în care apar.", "Adaugă o amintire", "Cum îl împărtășesc cu familia?", "După ce verificați conținutul împreună, trimiteți versiunea pentru browser sau cartea EPUB membrilor familiei."],
    en: ["Memorial pages and remembrance albums", "Bring family stories and memories into an album you can revisit together. Choose the tributes and the order in which they appear.", "Add a memory", "How do I share it with family?", "After reviewing the content together, send family members the browser version or the EPUB book."],
  },
  "carduri-fidelitate": {
    ro: ["Registru digital pentru programe de fidelitate", "Urmărește ce puncte primește sau folosește fiecare client. Notează achiziția, codul cardului și recompensa în același registru.", "Pornește registrul de fidelitate", "Pot prelucra datele într-un tabel?", "Da. Descarcă registrul în CSV pentru a-l deschide într-o foaie de calcul și a analiza punctele acordate și recompensele folosite."],
    en: ["Digital loyalty programme register", "Track the points each customer earns or uses. Record purchases, card codes and rewards together.", "Set up your loyalty register", "Can I work with the data in a spreadsheet?", "Yes. Download the register as a CSV to review points awarded and rewards redeemed in a spreadsheet."],
  },
  "manager-fluxuri": {
    ro: ["Aprobări interne și urmărirea lucrărilor", "Stabilește cine verifică, cine aprobă și când trece lucrarea la etapa următoare. Trimite fluxul propus ca să primești o ofertă adaptată echipei.", "Descrie fluxul echipei", "De la ce pornesc dacă lucrăm acum pe e-mail?", "Scrie etapele pe care le urmează de obicei o lucrare și persoanele care decid. Poți începe cu un singur proces pe care vrei să îl organizezi mai bine."],
    en: ["Internal approvals and job tracking", "Define who checks, who approves and when jobs move to the next stage. Send your workflow for a proposal tailored to your team.", "Describe your team’s workflow", "Where do I start if we work by email today?", "Write down the steps a typical job goes through and who makes the decisions. Start with one process you want to organise more clearly."],
  },
  "teste-profesionale": {
    ro: ["Teste și evaluări pentru echipe", "Pregătește o evaluare potrivită rolului. Alege ce vrei să verifici, tipul întrebărilor și nivelul participanților, apoi cere o ofertă.", "Configurează testul echipei", "Pot combina întrebări grilă cu răspunsuri libere?", "Da. Alege formatul mixt dacă vrei să verifici cunoștințele și să afli cum ar rezolva participanții o situație de lucru."],
    en: ["Professional tests and team assessments", "Plan an assessment that fits the role. Choose what to assess, the question format and the participants’ level, then ask for a quote.", "Plan your team assessment", "Can I mix multiple-choice and open questions?", "Yes. Choose a mixed format if you want to check knowledge and see how participants would handle a situation at work."],
  },
} satisfies Record<PublicStudioService, Record<"ro" | "en", ServiceCopy>>;
