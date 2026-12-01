import { useState } from "react";

import { minimumPrintRun } from "@/shared/studioPrintBriefs";

type ProductionNotes = [string, string, string, string];
const production: Partial<Record<string, ProductionNotes>> = {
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

export default function ProductionEnquiry({ item, en }: { item: string; en: boolean }) {
  const [quantity, setQuantity] = useState(String(minimumPrintRun(item) ?? 1));
  const [destination, setDestination] = useState("");
  const [details, setDetails] = useState("");
  const notes = production[item];
  if (!notes) return null;
  const title = notes[en ? 1 : 0];
  const minimum = minimumPrintRun(item) ?? 1;
  const valid = /^\d+$/.test(quantity) && Number.isSafeInteger(Number(quantity)) && Number(quantity) >= minimum && Number(quantity) <= 100000;
  const body = [title, (en ? "Quantity" : "Cantitate") + " · " + quantity, details, destination.trim()].filter(Boolean).join("\n");
  const input = "mt-1 min-h-11 w-full rounded border bg-background p-2";
  return <section className="my-5 max-w-2xl rounded-xl border bg-card p-5">
    <h2 className="font-display text-xl font-semibold">{title}</h2>
    <p className="my-2">{notes[en ? 3 : 2]}</p>
    {minimumPrintRun(item) && <p>{en ? "Enquiries from " : "Cereri de ofertă de la "}{minimum}{en ? " copies per design." : " de exemplare pe model."}</p>}
    <p className="my-2 text-sm">{item === "colantari-auto-design"
      ? (en ? "Include the installation town. Measurement, fitting and any travel are quoted for that location." : "Indică localitatea pentru montaj. Măsurătorile, montajul și deplasarea se estimează pentru locația respectivă.")
      : (en ? "Include the destination town and postcode. Your quote confirms the accepted run, shipping cost and delivery window after proof approval." : "Indică localitatea și codul poștal. Oferta confirmă tirajul acceptat, costul transportului și intervalul de livrare calculat de la aprobarea probei.")}</p>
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
