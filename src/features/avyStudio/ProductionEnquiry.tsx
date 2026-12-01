import { useState } from "react";

type ProductionNotes = [string, string, string, string];
const production: Partial<Record<string, ProductionNotes>> = {
  "carte-de-vizita": [
    "Tipografii și furnizori de carduri NFC", "Print and NFC production partners",
    "Pentru cardul tipărit, confirmă cartonul, profilul de culoare și ștanța. Fișierele SVG față și verso folosesc RGB. Pentru NFC, cere o mostră programată cu adresa profilului.",
    "For printed cards, confirm stock, colour profile and cutting template. The front and reverse SVG files use RGB. For NFC, request a sample programmed with the profile URL."
  ],
  "ambalaje-personalizate": [
    "Probă pentru etichetă sau ambalaj", "Label or packaging proof",
    "Precizează dimensiunea recipientului și suprafața de aplicare. Cere ștanța, adezivul potrivit și o probă la dimensiune reală.",
    "Give the container dimensions and application surface. Request the cutting template, a suitable adhesive and a full-size proof."
  ],
  "materiale-publicitare": [
    "Producție pentru eveniment", "Event print production",
    "Include dimensiunea montată, distanța de citire și locul de expunere. Cere detalii despre suport, finisaje și sistemul de prindere.",
    "Include installed dimensions, viewing distance and display location. Ask about substrate, finish and mounting."
  ],
  "colantari-auto-design": [
    "Măsurători și montaj pentru flotă", "Vehicle measurement and installation",
    "Precizează modelul, anul și zonele de aplicare. Cere măsurători pe vehicul, tipul foliei și o probă de culoare înainte de montaj.",
    "Specify vehicle model, year and coverage. Request on-vehicle measurements, film specifications and a colour proof before fitting."
  ],
  "meniu-digital": [
    "Meniuri pentru masă și suporturi QR", "Table menus and QR stands",
    "Precizează formatul deschis, numărul de pagini și cum se curăță suportul. Pentru QR, cere o probă scanabilă la dimensiunea finală.",
    "Specify open size, page count and how the stand will be cleaned. For QR, ask for a scannable proof at final size."
  ],
};

export default function ProductionEnquiry({ item, en }: { item: string; en: boolean }) {
  const [quantity, setQuantity] = useState("");
  const [details, setDetails] = useState("");
  const notes = production[item];
  if (!notes) return null;
  const title = notes[en ? 1 : 0];
  const body = [title, (en ? "Quantity" : "Cantitate") + " · " + quantity, details].filter(Boolean).join("\n");
  const input = "mt-1 min-h-11 w-full rounded border bg-background p-2";
  return <details className="my-4 max-w-2xl rounded-xl border bg-card px-5">
    <summary className="cursor-pointer py-4 font-semibold">{title}</summary>
    <p>{notes[en ? 3 : 2]}</p>
    <div className="my-4 grid gap-3">
      <label>{en ? "Planned quantity" : "Tiraj estimat"}<input type="text" inputMode="numeric" maxLength={12} value={quantity} onChange={event => setQuantity(event.target.value)} className={input}/></label>
      <label>{en ? "Material, dimensions and deadline" : "Material, dimensiuni și termen"}<textarea maxLength={600} rows={2} value={details} onChange={event => setDetails(event.target.value)} className={input}/></label>
    </div>
    <a className="mb-3 inline-flex min-h-11 items-center underline" href={"mailto:contact@avyron.ro?subject=" + encodeURIComponent("AVY Studio · " + title) + "&body=" + encodeURIComponent(body)}>
      {en ? "Prepare enquiry by email" : "Pregătește cererea prin e-mail"}
    </a>
  </details>;
}
