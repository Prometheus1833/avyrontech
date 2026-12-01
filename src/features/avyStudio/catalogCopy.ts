import { studioCategories } from "./registry";

const divisionEntries = [
  {
    id: "brand",
    name: null,
    ro: "Design și identitate vizuală",
    en: "Design and visual identity",
  },
  {
    id: "passport",
    name: "AVY Passport",
    ro: "Identități și dosare digitale",
    en: "Identities and digital records",
  },
  {
    id: "memories",
    name: "AVY Memories & Creative",
    ro: "Familie, amintiri și experiențe",
    en: "Family, memories and experiences",
  },
  {
    id: "business",
    name: "AVY Business Tools",
    ro: "Instrumente pentru afaceri",
    en: "Tools for your business",
  },
] as const;

function localizeDivisions(lang: "ro" | "en") {
  return divisionEntries.map(division => ({ ...division, name: division.name ?? division[lang] }));
}

export const studioDivisions = {
  ro: localizeDivisions("ro"),
  en: localizeDivisions("en"),
};

export const benefits = {
  "logo-profesional": [
    "Configurează forma, culorile și literele mărcii tale.",
    "Shape your mark with type, form and colour.",
  ],
  "carte-de-vizita": [
    "Pune datele de contact la îndemână pe hârtie și pe telefon.",
    "Make your contact details easy to share in print and on a phone.",
  ],
  "ambalaje-personalizate": [
    "Adaptează eticheta la forma și dimensiunea ambalajului.",
    "Fit a label to the shape and size of your packaging.",
  ],
  "materiale-publicitare": [
    "Folosește aceeași identitate pe afișe, invitații și materiale de eveniment.",
    "Coordinate posters, invitations and event materials.",
  ],
  "meniu-digital": [
    "Grupează preparatele și prețurile într-un meniu pentru telefon.",
    "Group dishes and prices in a mobile menu.",
  ],
  "colantari-auto-design": [
    "Pregătește grafica de marcă pentru vehiculele flotei.",
    "Prepare branded graphics for your fleet.",
  ],
  "studio-produse": [
    "Prezintă produsele într-un catalog cu imagini și fișe coerente.",
    "Present products with consistent images and catalogue sheets.",
  ],
  "identitate-documentara": [
    "Aplică identitatea firmei pe documentele comerciale.",
    "Apply your brand to business documents.",
  ],
  "pasaport-produs": [
    "Creează un pașaport digital de produs cu modelul, lotul, proveniența și instrucțiunile de îngrijire. Descarcă fișa HTML pentru client.",
    "Create a digital product passport with the model, batch, origin and care instructions. Download an HTML sheet for your customer.",
  ],
  "pasaport-locuinta": [
    "Organizează actele, echipamentele și intervențiile locuinței.",
    "Organise home records, equipment and repairs.",
  ],
  "pasaport-auto": [
    "Păstrează istoricul de service al mașinii într-un dosar.",
    "Keep the vehicle’s service history together.",
  ],
  "pasaport-lucrare": [
    "Documentează etapele, materialele și predarea lucrării.",
    "Record project stages, materials and handover.",
  ],
  "identificare-animale": [
    "Asociază animalului un profil cu informații de contact.",
    "Give a pet an identification profile with contact details.",
  ],
  "identificare-plante": [
    "Leagă fiecare plantă de fișa și rutina ei de îngrijire.",
    "Connect each plant to its profile and care routine.",
  ],
  "card-digital-urgenta": [
    "Alege informațiile de contact utile într-o urgență.",
    "Choose which contact details to share in an emergency.",
  ],
  "arhiva-familiei": [
    "Strânge fotografiile și poveștile familiei pe generații.",
    "Organise family photographs and stories across generations.",
  ],
  "carti-personalizate-copii": [
    "Transformă personajele familiei în povești și activități.",
    "Turn family characters into stories and activities.",
  ],
  "evenimente-digitale": [
    "Reunește detaliile evenimentului și amintirile invitaților.",
    "Bring event details and guests’ memories together.",
  ],
  "jurnal-calatorie": [
    "Organizează destinațiile, fotografiile și cheltuielile pe zile. Alege ce etape trimiți într-un album de călătorie HTML care se deschide și offline.",
    "Organise destinations, photos and expenses by date. Choose which stops to share in a travel album that opens offline.",
  ],
  "cadouri-digitale": [
    "Combină mesaje și imagini într-un cadou personal.",
    "Combine messages and images into a personal gift.",
  ],
  "pagini-comemorative": [
    "Păstrează fotografii și mărturii într-un loc dedicat.",
    "Preserve photographs and tributes on a dedicated page.",
  ],
  "monitorizare-expirari": [
    "Organizează reînnoirile de contracte, garanții și asigurări. Exportă termenele și mementourile într-un calendar ICS.",
    "Organise contract, warranty and insurance renewals. Export deadlines and reminders to an ICS calendar.",
  ],
  "manager-rezervari": [
    "Organizează intervalele disponibile și cererile de rezervare.",
    "Organise available time slots and booking requests.",
  ],
  "carduri-fidelitate": [
    "Leagă vizitele repetate ale clienților de recompense.",
    "Connect repeat customer visits with rewards.",
  ],
  "obiecte-pierdute-gasite": [
    "Asociază unui obiect o modalitate de returnare.",
    "Give a finder a way to return a lost item.",
  ],
  "manager-fluxuri": [
    "Urmărește cine aprobă fiecare etapă și ce mai este de făcut.",
    "Track who approves each stage and what remains to be done.",
  ],
  "colectare-documente": [
    "Cere fișierele necesare unui dosar și urmărește ce lipsește.",
    "Request the files for a case and track what is missing.",
  ],
  "calculator-costuri": [
    "Compară costurile cu veniturile estimate ale unui proiect.",
    "Compare costs with a project’s expected revenue.",
  ],
  "teste-profesionale": [
    "Grupează întrebările și rezultatele într-o evaluare.",
    "Organise questions and results into an assessment.",
  ],
} satisfies Record<(typeof studioCategories)[number]["id"], [string, string]>;

export const normalizeSearch = (value: string) =>
  value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
