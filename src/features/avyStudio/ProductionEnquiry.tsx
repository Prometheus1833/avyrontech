import { useState } from "react";

import { minimumPrintRun } from "@/shared/studioPrintBriefs";

type ProductionNotes = [string, string, string, string];
const production = {
  "studio-produse": [
    "Catalog de prezentare A5",
    "A5 product catalogue",
    "Pregătește paginile în ordinea lecturii, la 148 × 210 mm. Indică numărul de pagini și tipul de legare. Verifică fotografiile și codurile de articol pe probă.",
    "Prepare pages in reading order at 148 × 210 mm. Specify page count and binding. Check photographs and item codes on the proof.",
  ],
  "evenimente-digitale": [
    "Invitație pentru eveniment",
    "Printed event invitation",
    "Format propus A6, 105 × 148 mm. Verifică potrivirea în plic și citește data, ora și locul pe proba finală. Indică data până la care invitațiile trebuie să ajungă.",
    "Suggested A6, 105 × 148 mm. Check the envelope fit and proofread the date, time and venue on the final proof. Give the date the invitations must arrive.",
  ],
  "carduri-fidelitate": [
    "Card de fidelitate pentru ștampilare",
    "Stamp loyalty card",
    "Format propus 90 × 50 mm. Măsoară ștampila în mm și lasă loc pentru fiecare vizită. Testează uscarea cernelii pe cartonul ales înainte de aprobarea tirajului.",
    "Suggested size 90 × 50 mm. Measure the stamp in mm and leave room for every visit. Test ink drying on the chosen stock before approving the run.",
  ],
  "carte-de-vizita": [
    "Carte de vizită tipărită", "Printed business card",
    "Format finit 90 × 50 mm. Pregătește fețele separat la 96 × 56 mm, cu 3 mm pentru tăiere pe fiecare latură. Păstrează textul la 5 mm de marginea finită și verifică numărul de telefon pe proba finală.",
    "Trim size 90 × 50 mm. Prepare each side at 96 × 56 mm, including 3 mm bleed on every edge. Keep text 5 mm inside the trim and check the phone number on the final proof."
  ],
  "meniu-digital": [
    "Meniuri pentru masă și suporturi QR", "Table menus and QR stands",
    "Pentru meniuri de masă, alege A5 (148 × 210 mm) sau A4 (210 × 297 mm). Indică numărul de pagini și dacă ai nevoie de plastifiere. Pentru QR, cere o probă scanabilă la dimensiunea finală.",
    "For table menus, choose A5 (148 × 210 mm) or A4 (210 × 297 mm). Specify page count and whether you need lamination. For QR, ask for a scannable proof at final size."
  ],
} satisfies Record<string, ProductionNotes>;

type Service = keyof typeof production;

function isPrintEnquiryService(id: string): id is Service {
  return Object.prototype.hasOwnProperty.call(production, id);
}

export default function ProductionEnquiry({ item, en }: { item: string; en: boolean }) {
  return isPrintEnquiryService(item) ? <PrintEnquiry key={item} item={item} en={en} /> : null;
}

function PrintEnquiry({ item, en }: { item: Service; en: boolean }) {
  const [quantity, setQuantity] = useState(String(minimumPrintRun(item) ?? 1));
  const [destination, setDestination] = useState("");
  const [details, setDetails] = useState("");
  const notes = production[item];
  const title = notes[en ? 1 : 0];
  const minimum = minimumPrintRun(item) ?? 1;
  const valid = /^\d+$/.test(quantity) && Number.isSafeInteger(Number(quantity)) && Number(quantity) >= minimum && Number(quantity) <= 100000;
  const body = [title, (en ? "Quantity" : "Cantitate") + " · " + quantity, details, destination.trim()].filter(Boolean).join("\n");
  const input = "mt-1 min-h-11 w-full rounded border bg-background p-2";
  return <section data-studio-delivery="enquiry" className="my-5 max-w-2xl rounded-xl border bg-card p-5">
    <h2 className="font-display text-xl font-semibold">{title}</h2>
    <p className="my-2">{notes[en ? 3 : 2]}</p>
    {minimumPrintRun(item) && <p>{en ? "Enquiries from " : "Cereri de ofertă de la "}{minimum}{en ? " copies per design." : " de exemplare pe model."}</p>}
    <p className="my-2 text-sm">{en ? "The quote confirms the print run and delivery window after proof approval." : "Oferta confirmă tirajul și termenul de livrare de la aprobarea probei."}</p>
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
