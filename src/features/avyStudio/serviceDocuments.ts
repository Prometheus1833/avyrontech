import { parseFamilyTree, type FamilyMember } from "./familyTree";
import { isDocumentLayout, type DocumentLayout } from "./documentLayouts";
type Labels = readonly [ro: string, en: string];
type Layout = { document: Labels; entry: Labels; fields: readonly Labels[] };

export const serviceDocuments = {
  "ambalaje-personalizate": {
    document: ["Planșă de etichetare", "Label specification sheet"],
    entry: ["Etichetă", "Label"],
    fields: [
      ["Recipient și amplasare", "Container and placement"],
      ["Dimensiuni și material", "Dimensions and material"],
      ["Text pentru tipar", "Print copy"],
      ["Finisaj și instrucțiuni", "Finish and instructions"],
    ],
  },
  "materiale-publicitare": {
    document: ["Plan de producție pentru eveniment", "Event production plan"],
    entry: ["Material publicitar", "Promotional item"],
    fields: [
      ["Suport și amplasare", "Medium and placement"],
      ["Mesaj", "Message"],
      ["Format și tiraj", "Size and quantity"],
      ["Responsabil și termen", "Owner and deadline"],
    ],
  },
  "colantari-auto-design": {
    document: [
      "Fișă de inscripționare a flotei",
      "Fleet graphics specification",
    ],
    entry: ["Panou de vehicul", "Vehicle panel"],
    fields: [
      ["Vehicul și latură", "Vehicle and side"],
      ["Suprafață utilă", "Usable area"],
      ["Grafică și culori", "Artwork and colours"],
      ["Elemente care trebuie ocolite", "Features to keep clear"],
    ],
  },
  "pasaport-locuinta": {
    document: ["Dosarul locuinței", "Home record"],
    entry: ["Instalație sau echipament", "System or appliance"],
    fields: [
      ["Echipament și amplasare", "Equipment and location"],
      ["Model și instalator", "Model and installer"],
      ["Garanție și documente", "Warranty and documents"],
      [
        "Intervenții și următoarea revizie",
        "Service history and next inspection",
      ],
    ],
  },
  "pasaport-auto": {
    document: ["Carnet de întreținere auto", "Vehicle service log"],
    entry: ["Intervenție", "Service entry"],
    fields: [
      ["Lucrare efectuată", "Work performed"],
      ["Data și kilometrajul", "Date and mileage"],
      ["Atelier și piese", "Workshop and parts"],
      ["Următoarea revizie", "Next service"],
    ],
  },
  "pasaport-lucrare": {
    document: ["Dosar de predare a lucrării", "Project handover record"],
    entry: ["Etapă de lucrare", "Project stage"],
    fields: [
      ["Etapă și amplasament", "Stage and location"],
      ["Materiale folosite", "Materials used"],
      ["Executant și data recepției", "Contractor and acceptance date"],
      ["Observații la predare", "Handover notes"],
    ],
  },
  "identificare-animale": {
    document: [
      "Fișă de identificare pentru animale",
      "Pet identification sheet",
    ],
    entry: ["Animal", "Pet"],
    fields: [
      ["Nume și specie", "Name and species"],
      ["Semne distinctive", "Distinguishing marks"],
      ["Contact pentru regăsire", "Contact if found"],
      ["Instrucțiuni de predare", "Return instructions"],
    ],
  },
  "identificare-plante": {
    document: ["Registru de îngrijire a plantelor", "Plant care register"],
    entry: ["Plantă", "Plant"],
    fields: [
      ["Specie și varietate", "Species and variety"],
      ["Amplasare și lumină", "Location and light"],
      ["Rutina de udare", "Watering routine"],
      ["Ultima intervenție", "Last care entry"],
    ],
  },
  "card-digital-urgenta": {
    document: ["Card de contacte pentru urgențe", "Emergency contact card"],
    entry: ["Contact desemnat", "Designated contact"],
    fields: [
      ["Nume și relație", "Name and relationship"],
      ["Telefon", "Phone"],
      ["Limba de comunicare", "Language"],
      ["Ordinea și condițiile de contact", "When and in what order to call"],
    ],
  },
  "arhiva-familiei": {
    document: ["Inventarul arhivei de familie", "Family archive inventory"],
    entry: ["Piesă din colecție", "Collection item"],
    fields: [
      ["Titlu și an aproximativ", "Title and approximate year"],
      ["Loc și persoane", "Place and people"],
      ["Povestea obiectului", "Story behind the item"],
      ["Sursa și locul de păstrare", "Source and storage location"],
    ],
  },
  "carti-personalizate-copii": {
    document: ["Carte de povești și activități", "Story and activity book"],
    entry: ["Pagină", "Page"],
    fields: [
      ["Titlul paginii", "Page title"],
      ["Poveste", "Story"],
      ["Activitate pentru cititor", "Reader activity"],
    ],
  },
  "cadouri-digitale": {
    document: ["Album de mesaje pentru cadou", "Gift message album"],
    entry: ["Dedicație", "Dedication"],
    fields: [
      ["Titlul dedicației", "Dedication title"],
      ["Mesaj pentru destinatar", "Message for the recipient"],
      ["Semnătură", "From"],
    ],
  },
  "pagini-comemorative": {
    document: ["Album comemorativ", "Memorial album"],
    entry: ["Mărturie", "Tribute"],
    fields: [
      ["Titlul amintirii", "Memory title"],
      ["Perioadă și loc", "Period and place"],
      ["Mărturie", "Recollection"],
      ["Autor", "Contributor"],
    ],
  },
  "manager-rezervari": {
    document: ["Registru de rezervări", "Booking register"],
    entry: ["Rezervare", "Booking"],
    fields: [
      ["Serviciu sau resursă", "Service or resource"],
      ["Data și intervalul", "Date and time slot"],
      ["Referință rezervare", "Booking reference"],
      ["Stare și observații", "Status and notes"],
    ],
  },
  "carduri-fidelitate": {
    document: ["Registru de fidelitate", "Loyalty register"],
    entry: ["Operațiune", "Transaction"],
    fields: [
      ["Codul cardului", "Card code"],
      ["Data și achiziția", "Date and purchase"],
      ["Puncte acordate sau utilizate", "Points earned or redeemed"],
      ["Recompensă", "Reward"],
    ],
  },
  "obiecte-pierdute-gasite": {
    document: ["Registru de obiecte găsite", "Found property register"],
    entry: ["Obiect găsit", "Found item"],
    fields: [
      ["Descrierea obiectului", "Item description"],
      ["Data și locul găsirii", "Date and location found"],
      ["Punct de predare", "Collection point"],
      ["Starea restituirii", "Return status"],
    ],
  },
  "manager-fluxuri": {
    document: ["Registru de aprobări", "Approval register"],
    entry: ["Etapă de aprobare", "Approval step"],
    fields: [
      ["Decizie necesară", "Decision required"],
      ["Responsabil", "Decision owner"],
      ["Termen", "Deadline"],
      ["Decizie și observații", "Decision and notes"],
    ],
  },
  "colectare-documente": {
    document: ["Borderou de documente", "Document checklist"],
    entry: ["Document solicitat", "Requested document"],
    fields: [
      ["Document", "Document"],
      ["Emitent sau responsabil", "Issuer or owner"],
      ["Termen de primire", "Due date"],
      ["Stare și observații", "Status and notes"],
    ],
  },
  "teste-profesionale": {
    document: ["Fișă de evaluare", "Assessment paper"],
    entry: ["Întrebare", "Question"],
    fields: [
      ["Enunț", "Question text"],
      ["Instrucțiuni de răspuns", "Answer instructions"],
      ["Punctaj maxim", "Available marks"],
    ],
  },
} as const satisfies Record<string, Layout>;

export type DocumentService = keyof typeof serviceDocuments;
export function isDocumentService(id: string): id is DocumentService {
  return Object.prototype.hasOwnProperty.call(serviceDocuments, id);
}

export type ServiceDocument = {
  version: 1;
  layout?: DocumentLayout;
  photos?: (string | null)[];
  family?: FamilyMember[];
  service: DocumentService;
  title: string;
  entries: string[][];
};
// A compact JPEG per entry fits the existing private workspace JSON attachment budget.
export const albumPhotoBudget = 1200000;
export function validAlbumPhotos(value: unknown, length: number): value is (string | null)[] {
  if (!Array.isArray(value) || value.length !== length) return false;
  let total = 0;
  return value.every(data => {
    if (data === null) return true;
    if (typeof data !== "string" || (total += data.length) > albumPhotoBudget ||
      data.length < 12 || data.length % 4 !== 0 || !data.startsWith("/9j/") || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return false;
    return atob(data.slice(-8)).endsWith("\xff\xd9");
  });
}

export function parseServiceDocument(
  text: string,
  service: DocumentService,
): ServiceDocument {
  if (text.length > 2500000) throw Error("invalid_document");
  const data = JSON.parse(text);
  const fields = serviceDocuments[service].fields;
  if (
    !data ||
    data.version !== 1 ||
    (data.layout !== undefined && !isDocumentLayout(data.layout)) ||
    data.service !== service ||
    typeof data.title !== "string" ||
    data.title.length > 180 ||
    !Array.isArray(data.entries) ||
    !data.entries.length ||
    data.entries.length > 50 ||
    !data.entries.every(
      (row: unknown) =>
        Array.isArray(row) &&
        row.length === fields.length &&
        row.every((value) => typeof value === "string" && value.length <= 2000),
    )
  )
    throw Error("invalid_document");
  if (data.photos !== undefined && (documentFormat(service) !== "epub" || !validAlbumPhotos(data.photos,data.entries.length))) throw Error("invalid_photos");
  const family = data.family === undefined ? undefined : parseFamilyTree(data.family);
  if (family && service !== "arhiva-familiei" && service !== "carti-personalizate-copii") throw Error("invalid_family_service");
  return { version: 1, ...(family && {family}), service, title: data.title, entries: data.entries, ...(data.photos && {photos:data.photos}), ...(data.layout && { layout: data.layout }) };
}

export function documentFormat(
  service: DocumentService,
): "epub" | "csv" | "vcf" {
  if (service === "card-digital-urgenta") return "vcf";
  if (
    [
      "arhiva-familiei",
      "carti-personalizate-copii",
      "cadouri-digitale",
      "pagini-comemorative",
    ].includes(service)
  )
    return "epub";
  return "csv";
}

export function familyArchiveToBook(text: string): ServiceDocument {
  const archive = parseServiceDocument(text, "arhiva-familiei");
  return {...archive, service:"carti-personalizate-copii",
    entries:archive.entries.map(([title, , story]) => [title, story, ""])};
}
