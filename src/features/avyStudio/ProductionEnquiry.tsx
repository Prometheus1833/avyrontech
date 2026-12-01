import { useState } from "react";

import { minimumPrintRun } from "@/shared/studioPrintBriefs";

import type { physicalUses } from "@/shared/studioPhysical";

type Service = keyof typeof physicalUses;
type ProductionNotes = [string, string, string, string];
const production: Record<Exclude<Service, "calculator-costuri">, ProductionNotes> = {
  "logo-profesional": [
    "Planșă de identitate A4",
    "A4 identity sheet",
    "Pregătește logo-ul vectorial pe o planșă de 210 × 297 mm. Include versiunea monocromă și aprobă o probă de culoare pe hârtia aleasă.",
    "Place the vector logo on a 210 × 297 mm sheet. Include the monochrome version and approve a colour proof on your chosen paper.",
  ],
  "studio-produse": [
    "Catalog de prezentare A5",
    "A5 product catalogue",
    "Pregătește paginile în ordinea lecturii, la 148 × 210 mm. Indică numărul de pagini și tipul de legare. Verifică fotografiile și codurile de articol pe probă.",
    "Prepare pages in reading order at 148 × 210 mm. Specify page count and binding. Check photographs and item codes on the proof.",
  ],
  "identitate-documentara": [
    "Hârtie cu antet A4",
    "A4 letterhead",
    "Așază antetul pe o pagină de 210 × 297 mm. Lasă loc pentru text și verifică printr-o imprimare la scară reală poziția adresei în plic.",
    "Lay out the letterhead at 210 × 297 mm. Leave room for correspondence and test the address position in your envelope with a full-size print.",
  ],
  "pasaport-produs": [
    "Etichetă QR de produs",
    "Product QR label",
    "Măsoară zona disponibilă în mm pe produs sau ambalaj. Indică materialul suprafeței. Testează codul pe obiectul real și trimite pentru tipar doar referința opacă aprobată.",
    "Measure the available area on the product or pack in mm. Identify the surface material. Test the code on the actual item and send only the approved opaque reference for printing.",
  ],
  "pasaport-locuinta": [
    "Copertă pentru dosarul locuinței",
    "Home file cover",
    "Punct de plecare A4, 210 × 297 mm. Măsoară și cotorul dacă folosești biblioraft. Identifică dosarul printr-un cod neutru și păstrează adresa și actele în spațiul privat.",
    "Start with A4, 210 × 297 mm. Measure the spine if using a binder. Label the file with a neutral code and keep the address and deeds in your private workspace.",
  ],
  "pasaport-auto": [
    "Card pentru dosarul vehiculului",
    "Vehicle file card",
    "Format propus 90 × 50 mm. Alege un identificator intern pentru flotă și verifică lizibilitatea în suportul din vehicul. Păstrează documentele și datele proprietarului în dosarul privat.",
    "Suggested size 90 × 50 mm. Use an internal fleet reference and check readability in the vehicle holder. Keep documents and owner details in the private file.",
  ],
  "pasaport-lucrare": [
    "Fișă de predare a lucrării",
    "Project handover sheet",
    "Pregătește o fișă A4 de 210 × 297 mm pe lucrare. Pe exemplarul pentru tipar folosește un cod de proiect și un spațiu de semnare. Completează numele și semnăturile după livrare.",
    "Prepare one 210 × 297 mm A4 sheet per project. Use a project reference and leave space for signing. Add names and signatures after delivery.",
  ],
  "identificare-animale": [
    "Medalion de identificare la cerere",
    "Pet ID tag enquiry",
    "Măsoară în mm spațiul de pe zgardă și diametrul prinderii. Solicită o mostră pentru verificarea greutății, marginilor și lizibilității. Comunică doar identificatorul destinat gravării.",
    "Measure collar clearance and the attachment diameter in mm. Request a sample to check weight, edges and legibility. Supply only the identifier intended for engraving.",
  ],
  "identificare-plante": [
    "Etichetă pentru ghiveci sau răsad",
    "Pot or seedling label",
    "Măsoară lățimea ghiveciului și lungimea vizibilă a etichetei în mm. Specifică utilizarea la interior sau exterior și verifică pe mostră rezistența la udare.",
    "Measure the pot width and visible label length in mm. Specify indoor or outdoor use and test a sample under watering conditions.",
  ],
  "card-digital-urgenta": [
    "Card de portofel cu referință privată",
    "Wallet card with a private reference",
    "Format propus 90 × 50 mm. Verifică dimensiunea buzunarului și scanează proba la scară reală. Pentru ofertare folosește date demonstrative. Diagnosticele și contactele personale rămân private.",
    "Suggested size 90 × 50 mm. Check the wallet pocket and scan the full-size proof. Use sample data for the enquiry and keep diagnoses and personal contacts private.",
  ],
  "arhiva-familiei": [
    "Album foto de familie",
    "Family photo album",
    "Propunere de machetă pătrată, 200 × 200 mm. Indică numărul de pagini și exemplarele identice. Verifică decupajele fotografiilor de lângă cotor și aprobă coperta înainte de legare.",
    "Suggested square layout, 200 × 200 mm. Specify page count and the number of identical copies. Check image crops near the spine and approve the cover before binding.",
  ],
  "carti-personalizate-copii": [
    "Carte ilustrată pentru grup",
    "Illustrated book for groups",
    "Punct de plecare A5, 148 × 210 mm. Indică vârsta cititorilor, paginile și câte versiuni are povestea. Verifică o pagină la dimensiune reală și folosește nume fictive în cerere.",
    "Start with A5, 148 × 210 mm. Specify reader age, page count and story versions. Review a full-size page and use fictional names in the enquiry.",
  ],
  "evenimente-digitale": [
    "Invitație pentru eveniment",
    "Printed event invitation",
    "Format propus A6, 105 × 148 mm. Verifică potrivirea în plic și citește data, ora și locul pe proba finală. Indică data până la care invitațiile trebuie să ajungă.",
    "Suggested A6, 105 × 148 mm. Check the envelope fit and proofread the date, time and venue on the final proof. Give the date the invitations must arrive.",
  ],
  "cadouri-digitale": [
    "Felicitare personalizată pliabilă",
    "Personalised folded greeting card",
    "Format închis A6, 105 × 148 mm. Marchează pliul și verifică orientarea mesajului interior pe o probă împăturită. Precizează dacă dorești și plicuri.",
    "Suggested folded size A6, 105 × 148 mm. Mark the fold and check the inside message on a folded proof. Specify whether envelopes are needed.",
  ],
  "pagini-comemorative": [
    "Album comemorativ de familie",
    "Family remembrance booklet",
    "Format propus A5, 148 × 210 mm. Stabilește ordinea fotografiilor și verifică numele, anii și acordul familiei înainte de predarea fișierului. Indică data ceremoniei dacă există un termen fix.",
    "Suggested A5, 148 × 210 mm. Arrange photos and verify names, dates and family approval before supplying the file. Give the ceremony date if time is critical.",
  ],
  "monitorizare-expirari": [
    "Etichete de lot pentru inventar",
    "Inventory batch labels",
    "Măsoară zona de aplicare în mm. Rezervă un câmp distinct pentru lot și dată, apoi verifică o probă pe ambalaj. Indică dacă eticheta va sta la rece sau în umezeală.",
    "Measure the application area in mm. Reserve separate fields for batch and date, then test a proof on the packaging. Specify cold or damp storage conditions.",
  ],
  "manager-rezervari": [
    "Suport de masă pentru rezervări",
    "Table sign for bookings",
    "Format de pornire A6, 105 × 148 mm. Precizează dacă ai nevoie de inserție pentru un suport existent sau de carton pliabil. Scanează codul de la distanța la care stă clientul.",
    "Start with A6, 105 × 148 mm. Specify an insert for an existing holder or a folded table tent. Scan the code from the customer’s usual viewing distance.",
  ],
  "carduri-fidelitate": [
    "Card de fidelitate pentru ștampilare",
    "Stamp loyalty card",
    "Format propus 90 × 50 mm. Măsoară ștampila în mm și lasă loc pentru fiecare vizită. Testează uscarea cernelii pe cartonul ales înainte de aprobarea tirajului.",
    "Suggested size 90 × 50 mm. Measure the stamp in mm and leave room for every visit. Test ink drying on the chosen stock before approving the run.",
  ],
  "obiecte-pierdute-gasite": [
    "Sticker de recuperare pentru obiecte",
    "Lost-property return sticker",
    "Indică suprafața, curbura și zona disponibilă în mm. Testează adezivul și codul pe un obiect reprezentativ. Folosește o referință opacă în locul datelor personale ale proprietarului.",
    "Specify the surface, curvature and available area in mm. Test adhesion and scanning on a representative item. Use an opaque reference to protect the owner’s contact details.",
  ],
  "manager-fluxuri": [
    "Fișă de lucru pentru atelier",
    "Workshop job sheet",
    "Format propus A4, 210 × 297 mm. Stabilește ordinea etapelor și lasă loc pentru bifare și observații. Verifică fișa pe clipboardul folosit în atelier.",
    "Suggested A4, 210 × 297 mm. Put steps in working order and leave room for ticks and notes. Test the sheet on the workshop clipboard.",
  ],
  "colectare-documente": [
    "Mapă de predare pentru acte A4",
    "Handover folder for A4 documents",
    "Măsoară grosimea teancului de documente de 210 × 297 mm. Indică buzunarul și cotorul necesare. Aprobă ștanța și verifică o probă cu dosarul complet.",
    "Measure the thickness of the stack of 210 × 297 mm documents. Specify pocket and spine depth. Approve the cutting template and test a sample with a full set of papers.",
  ],
  "teste-profesionale": [
    "Set de evaluare pe hârtie",
    "Printed assessment pack",
    "Format propus A4, 210 × 297 mm. Indică paginile per participant și numărul de seturi. Verifică spațiul pentru răspunsuri și pregătește separat baremul evaluatorului.",
    "Suggested A4, 210 × 297 mm. Specify pages per participant and the number of sets. Check answer space and prepare the assessor’s marking key separately.",
  ],
  "carte-de-vizita": [
    "Carte de vizită tipărită", "Printed business card",
    "Format finit 90 × 50 mm. Pregătește fețele separat la 96 × 56 mm, cu 3 mm pentru tăiere pe fiecare latură. Păstrează textul la 5 mm de marginea finită și verifică numărul de telefon pe proba finală.",
    "Trim size 90 × 50 mm. Prepare each side at 96 × 56 mm, including 3 mm bleed on every edge. Keep text 5 mm inside the trim and check the phone number on the final proof."
  ],
  "ambalaje-personalizate": [
    "Probă pentru etichetă sau ambalaj", "Label or packaging proof",
    "Pentru etichete, indică lățimea și înălțimea în mm, numărul de etichete individuale și suprafața de aplicare. Pentru cutii, include dimensiunile interioare L × l × h. Cere ștanța, adezivul potrivit și o probă la dimensiune reală.",
    "For labels, specify width and height in mm, the number of individual labels and the surface. For boxes, include the internal length, width and height. Request the cutting template, a suitable adhesive and a full-size proof."
  ],
  "materiale-publicitare": [
    "Producție pentru eveniment", "Event print production",
    "Pentru flyere, alege A5 (148 × 210 mm) sau A6 (105 × 148 mm). Trimite PDF la dimensiunea finală cu 3 mm suplimentari pe fiecare latură și indică data evenimentului.",
    "For flyers, choose A5 (148 × 210 mm) or A6 (105 × 148 mm). Supply a PDF with 3 mm bleed on every edge and include the event date."
  ],
  "jurnal-calatorie": [
    "Jurnal imprimat pentru grup", "Printed group journal",
    "Format A5 (148 × 210 mm). Indică numărul de pagini, tipul legăturii și dacă interiorul este identic pentru întregul grup. Aprobă ordinea paginilor înainte de tipar.",
    "A5 (148 × 210 mm). Specify page count, binding and whether every copy has the same interior. Check the page sequence before printing."
  ],
  "colantari-auto-design": [
    "Măsurători și montaj pentru flotă", "Vehicle measurement and installation",
    "Precizează modelul, anul și zonele de aplicare. Cere măsurători pe vehicul, tipul foliei și o probă de culoare înainte de montaj.",
    "Specify vehicle model, year and coverage. Request on-vehicle measurements, film specifications and a colour proof before fitting."
  ],
  "meniu-digital": [
    "Meniuri pentru masă și suporturi QR", "Table menus and QR stands",
    "Pentru meniuri de masă, alege A5 (148 × 210 mm) sau A4 (210 × 297 mm). Indică numărul de pagini și dacă ai nevoie de plastifiere. Pentru QR, cere o probă scanabilă la dimensiunea finală.",
    "For table menus, choose A5 (148 × 210 mm) or A4 (210 × 297 mm). Specify page count and whether you need lamination. For QR, ask for a scannable proof at final size."
  ],
};

const dispatchNotes: Partial<Record<Service, [string, string]>> = {
    "identificare-animale": ["Termenul lotului se estimează după verificarea materialului și aprobarea mostrei de medalion.", "The batch schedule is estimated after checking the material and approving a sample tag."],
    "arhiva-familiei": ["Pentru albume, cere confirmarea ambalării protectoare și a timpului pentru legare.", "For albums, ask for protective packaging and allow time for binding."],
    "evenimente-digitale": ["Pentru eveniment, cere confirmarea sosirii înainte de data distribuirii invitațiilor.", "For an event, request confirmation of arrival before you plan to hand out invitations."],
    "pagini-comemorative": ["Dacă ai o dată fixă, solicită confirmarea livrării înainte de a programa distribuirea albumului.", "For a fixed ceremony date, request delivery confirmation before arranging distribution."],
    "colectare-documente": ["Indică dacă mapele trebuie expediate pliate sau desfăcute și confirmă spațiul de recepție.", "Specify flat or assembled delivery and confirm receiving space."],
  };

export default function ProductionEnquiry({ item, en }: { item: Service; en: boolean }) {
  const [quantity, setQuantity] = useState(String(minimumPrintRun(item) ?? 1));
  const [destination, setDestination] = useState("");
  const [details, setDetails] = useState("");
  if (item === "calculator-costuri") {
    return <section data-studio-delivery="digital" className="my-5 max-w-2xl rounded-xl border bg-card p-5">
      <h2 className="font-display text-xl font-semibold">{en ? "Download your cost estimate" : "Descarcă estimarea de cost"}</h2>
      <p className="my-2">{en ? "Check the quantities and costs in RON. Sign in to download the CSV table or the text report. Delivery is digital, directly to your device." : "Verifică în calculator cantitățile și costurile în lei. Autentifică-te pentru a descărca tabelul CSV sau raportul text. Livrarea este digitală, direct pe dispozitiv."}</p>
    </section>;
  }
  const notes = production[item];
  const title = notes[en ? 1 : 0];
  const minimum = minimumPrintRun(item) ?? 1;
  const valid = /^\d+$/.test(quantity) && Number.isSafeInteger(Number(quantity)) && Number(quantity) >= minimum && Number(quantity) <= 100000;
  const dispatchNote = dispatchNotes[item];
  const body = [title, (en ? "Quantity" : "Cantitate") + " · " + quantity, details, destination.trim()].filter(Boolean).join("\n");
  const input = "mt-1 min-h-11 w-full rounded border bg-background p-2";
  return <section data-studio-delivery="enquiry" className="my-5 max-w-2xl rounded-xl border bg-card p-5">
    <h2 className="font-display text-xl font-semibold">{title}</h2>
    <p className="my-2">{notes[en ? 3 : 2]}</p>
    {minimumPrintRun(item) && <p>{en ? "Enquiries from " : "Cereri de ofertă de la "}{minimum}{en ? " copies per design." : " de exemplare pe model."}</p>}
    <p className="my-2 text-sm">{item === "colantari-auto-design"
      ? (en ? "Include the installation town. Measurement, fitting and any travel are quoted for that location." : "Indică localitatea pentru montaj. Măsurătorile, montajul și deplasarea se estimează pentru locația respectivă.")
      : (en ? "Include the destination town and postcode. Your quote confirms the accepted run, shipping cost and delivery window after proof approval." : "Indică localitatea și codul poștal. Oferta confirmă tirajul acceptat, costul transportului și intervalul de livrare calculat de la aprobarea probei.")}</p>
    {dispatchNote && <p className="my-2 text-sm">{dispatchNote[en ? 1 : 0]}</p>}
    <details className="my-4 max-w-2xl rounded-xl border bg-card px-5">
    <summary className="cursor-pointer py-4 font-semibold">{en ? "Request a quote" : "Solicită o ofertă"}</summary>

    <div className="my-4 grid gap-3">
      <label>{en ? "Planned quantity" : "Tiraj estimat"}<input type="number" min={minimum} max={100000} step={1} inputMode="numeric" aria-invalid={!valid} value={quantity} onChange={event => setQuantity(event.target.value)} className={input}/></label>
      {!valid && <p role="status">{en ? "Enter a whole number between " : "Introdu un număr întreg între "}{minimum}{en ? " and " : " și "}100000.</p>}
      <label>{en ? "Town and postcode" : "Localitate și cod poștal"}<input maxLength={120} value={destination} onChange={event => setDestination(event.target.value)} className={input}/></label>
      <label>{en ? "Material, dimensions and deadline" : "Material, dimensiuni și termen"}<textarea maxLength={600} rows={2} value={details} onChange={event => setDetails(event.target.value)} className={input}/></label>
    </div>
    {valid && <a className="mb-3 inline-flex min-h-11 items-center underline" href={"mailto:contact@avyron.ro?subject=" + encodeURIComponent("AVY Studio · " + title) + "&body=" + encodeURIComponent(body)}>
      {en ? "Prepare enquiry by email" : "Pregătește cererea prin e-mail"}
    </a>}
  </details></section>;
}
