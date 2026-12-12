import { menuFormats } from "./menuFormats";
import { cardSizes } from "./cardTemplates";
import { minimumPrintRun } from "./studioPrintBriefs";

type ProductionNotes = [string, string, string, string];
export const production = {
  "logo-profesional": [
    "Planșă de prezentare a logo-ului",
    "Printed brand presentation",
    "Indică suportul și dimensiunea la care vei prezenta identitatea. Pregătește versiunea vectorială după aprobarea logo-ului.",
    "Tell us the material and presentation size. Prepare the vector master once the logo is approved.",
  ],
  "pasaport-locuinta": [
    "Copertă pentru dosarul locuinței",
    "Property record cover",
    "Precizează dimensiunea dosarului și sistemul de prindere. Pentru identificare folosește o referință neutră. Adresa, garanțiile și actele pot rămâne în dosarul privat.",
    "Specify the folder size and binding. Use a neutral reference on the cover and keep the address, warranties and records private.",
  ],
  "identificare-animale": [
    "Medalion de identificare",
    "Pet identification tag",
    "Indică dimensiunea potrivită zgărzii și tipul de prindere. Materialul, greutatea și rezistența la apă se confirmă pe o probă înaintea lotului.",
    "Specify the size that fits the collar and the attachment type. Material, weight and water resistance require a sample before a batch is approved.",
  ],
  "card-digital-urgenta": [
    "Suport pentru cardul de urgență",
    "Emergency wallet card",
    "Pentru un tiraj, precizează dimensiunea și suportul dorit. Păstrează numerele personale și informațiile medicale în afara cererii de preț.",
    "For a print run, specify the size and material. Keep personal numbers and medical details out of the price enquiry.",
  ],
  "cadouri-digitale": [
    "Album de dedicații tipărit",
    "Printed dedication album",
    "Alege formatul închis, numărul de pagini și tipul copertei. La ofertare sunt suficiente aceste detalii. Dedicațiile se verifică abia la aprobarea machetei.",
    "Choose the closed book size, page count and cover. Those details are enough for a quote. Review the dedications when approving the proof.",
  ],
  "pagini-comemorative": [
    "Album de amintiri pentru familie",
    "Family remembrance book",
    "Indică numărul de pagini, tipul copertei și câte albume dorește familia. Fotografiile și mărturiile rămân private în etapa de ofertare.",
    "Specify the page count, cover and number of family copies. Photographs and tributes stay private during the quote request.",
  ],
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
    "Carte de vizită tipărită",
    "Printed business card",
    "Format finit 90 × 50 mm. Pregătește fețele separat la 96 × 56 mm, cu 3 mm pentru tăiere pe fiecare latură. Păstrează textul la 5 mm de marginea finită și verifică numărul de telefon pe proba finală.",
    "Trim size 90 × 50 mm. Prepare each side at 96 × 56 mm, including 3 mm bleed on every edge. Keep text 5 mm inside the trim and check the phone number on the final proof.",
  ],
  "meniu-digital": [
    "Producție și tipar pentru meniuri",
    "Menu printing and production",
    "Pentru meniuri de masă, alege A5 (148 × 210 mm) sau A4 (210 × 297 mm). Indică numărul de pagini și dacă ai nevoie de plastifiere. Pentru QR, cere o probă scanabilă la dimensiunea finală.",
    "For table menus, choose A5 (148 × 210 mm) or A4 (210 × 297 mm). Specify page count and whether you need lamination. For QR, ask for a scannable proof at final size.",
  ],
} satisfies Record<string, ProductionNotes>;

export type PrintService = keyof typeof production;

export function isPrintEnquiryService(id: string): id is PrintService {
  return Object.prototype.hasOwnProperty.call(production, id);
}

type Labels = readonly [string, string];
type PrintOption = {
  key: string;
  label: Labels;
  values: Record<string, Labels>;
};
const sides: PrintOption = {
  key: "sides",
  label: ["Fețe tipărite", "Printed sides"],
  values: {
    front: ["Doar față", "Front only"],
    duplex: ["Față și verso", "Double-sided"],
  },
};
const cover: PrintOption = {
  key: "cover",
  label: ["Copertă", "Cover"],
  values: { soft: ["Flexibilă", "Softcover"], hard: ["Rigidă", "Hardcover"] },
};
const sheet: PrintOption = {
  key: "sheet",
  label: ["Dimensiune închisă", "Finished size"],
  values: {
    a5: ["A5 · 148 × 210 mm", "A5 · 148 × 210 mm"],
    a4: ["A4 · 210 × 297 mm", "A4 · 210 × 297 mm"],
  },
};
const stock: PrintOption = {
  key: "stock",
  label: ["Suprafața cartonului", "Card surface"],
  values: {
    matte: ["Mată", "Matte"],
    uncoated: ["Necretată, pentru scris", "Uncoated, writable"],
    satin: ["Satinată", "Satin"],
  },
};
const binding: PrintOption = {
  key: "binding",
  label: ["Legare", "Binding"],
  values: {
    stapled: ["Capsare", "Saddle stitch"],
    glued: ["Broșare cu adeziv", "Perfect binding"],
    wire: ["Spirală metalică", "Wire binding"],
  },
};
export const printOptions: Record<PrintService, readonly PrintOption[]> = {
  "logo-profesional": [
    sheet,
    {
      key: "support",
      label: ["Suportul planșei", "Presentation board"],
      values: {
        paper: ["Hârtie mată", "Matte paper"],
        board: ["Carton rigid", "Rigid board"],
      },
    },
  ],
  "pasaport-locuinta": [
    sheet,
    {
      key: "filing",
      label: ["Organizarea dosarului", "Filing method"],
      values: {
        pocket: ["Mapă cu buzunar", "Pocket folder"],
        binder: ["Dosar cu inele", "Ring binder"],
      },
    },
  ],
  "identificare-animale": [
    {
      key: "attachment",
      label: ["Prindere pe zgardă", "Collar attachment"],
      values: { ring: ["Inel", "Ring"], slide: ["Prindere plată", "Slide-on"] },
    },
    {
      key: "shape",
      label: ["Forma medalionului", "Tag shape"],
      values: { round: ["Rotund", "Round"], oval: ["Oval", "Oval"] },
    },
  ],
  "card-digital-urgenta": [
    sides,
    {
      key: "carry",
      label: ["Unde va fi purtat", "How it will be carried"],
      values: {
        wallet: ["Portofel", "Wallet"],
        badge: ["Portecuson", "Badge holder"],
      },
    },
  ],
  "cadouri-digitale": [
    cover,
    {
      key: "orientation",
      label: ["Orientarea albumului", "Album orientation"],
      values: {
        landscape: ["Peisaj", "Landscape"],
        portrait: ["Portret", "Portrait"],
        square: ["Pătrat", "Square"],
      },
    },
  ],
  "pagini-comemorative": [cover, sheet],
  "studio-produse": [sheet, binding],
  "evenimente-digitale": [
    {
      key: "fold",
      label: ["Deschiderea invitației", "Invitation fold"],
      values: {
        flat: ["O singură coală", "Flat card"],
        folded: ["Pliată la mijloc", "Centre fold"],
      },
    },
    stock,
  ],
  "carduri-fidelitate": [
    sides,
    {
      key: "validation",
      label: ["Cum se marchează vizita", "How visits are marked"],
      values: {
        stamp: ["Ștampilă", "Stamp"],
        punch: ["Perforare", "Hole punch"],
        pen: ["Completare cu pixul", "Pen"],
      },
    },
  ],
  "carte-de-vizita": [stock, sides],
  "meniu-digital": [
    {
      key: "display",
      label: ["Format de prezentare", "Display format"],
      values: {
        ...Object.fromEntries(Object.entries(menuFormats).map(([id,f])=>[id,[f[0],f[1]] as [string,string]])),
        menu: ["Meniu imprimat", "Printed menu"],
        stand: ["Card de masă", "Table tent"],
      },
    },
    {
      key: "care",
      label: ["Condiții de utilizare", "Handling"],
      values: {
        replace: ["Înlocuire periodică", "Replace periodically"],
        wipe: ["Curățare frecventă", "Frequent cleaning"],
      },
    },
  ],
};

export type PrintRequest = {
  preferences?: Record<string, string>;
  quantity: number;
  destination: string;
  details: string;
  format: string;
};
export function parsePrintRequest(
  service: string,
  value: unknown,
): PrintRequest | null {
  if (
    !isPrintEnquiryService(service) ||
    !value ||
    typeof value !== "object" ||
    Array.isArray(value)
  )
    return null;
  const fields = value as Record<string, unknown>;
  if (
    Object.keys(fields).some(
      (key) =>
        ![
          "quantity",
          "destination",
          "details",
          "format",
          "preferences",
        ].includes(key),
    )
  )
    return null;
  const { quantity, destination, details, format } = fields;
  if (
    typeof quantity !== "number" ||
    !Number.isSafeInteger(quantity) ||
    quantity < (minimumPrintRun(service) ?? 1) ||
    quantity > 100000
  )
    return null;
  if (
    typeof destination !== "string" ||
    destination.trim().length < 2 ||
    destination.length > 120 ||
    typeof details !== "string" ||
    details.length > 600
  )
    return null;
  if (typeof format !== "string") return null;
  if (service === "carte-de-vizita") {
    if (
      !Object.values(cardSizes).some(
        ([w, h]) =>
          format === w + " × " + h + " mm" || format === h + " × " + w + " mm",
      )
    )
      return null;
  } else if (service === "meniu-digital" && format) {
    if (!Object.values(menuFormats).some(([, ,w,h]) => format === w + " × " + h + " mm")) return null;
  } else if (format !== "") return null;
  const preferences: Record<string, string> = {};
  if (fields.preferences !== undefined) {
    if (
      !fields.preferences ||
      typeof fields.preferences !== "object" ||
      Array.isArray(fields.preferences)
    )
      return null;
    const entries = Object.entries(fields.preferences);
    for (const [key, choice] of entries) {
      const field = printOptions[service].find((f) => f.key === key);
      if (
        !field ||
        typeof choice !== "string" ||
        !Object.prototype.hasOwnProperty.call(field.values, choice)
      )
        return null;
    }
    for (const field of printOptions[service]) {
      const choice = entries.find(([key]) => key === field.key)?.[1];
      if (choice) preferences[field.key] = choice;
    }
  }
  return {
    quantity,
    destination: destination.trim(),
    details: details.trim(),
    format,
    ...(Object.keys(preferences).length && { preferences }),
  };
}

export function printRequestSummary(
  service: PrintService,
  config: PrintRequest,
  en: boolean,
) {
  return [
    production[service][en ? 1 : 0],
    config.format,
    ...printOptions[service].flatMap((field) => {
      const choice = config.preferences?.[field.key];
      return choice
        ? [field.label[en ? 1 : 0] + " · " + field.values[choice][en ? 1 : 0]]
        : [];
    }),
    (en ? "Quantity" : "Tiraj") + " · " + config.quantity,
    (en ? "Destination" : "Destinație") + " · " + config.destination,
    config.details,
  ]
    .filter(Boolean)
    .join("\n");
}
