import type { DocumentService } from "./serviceDocuments";

// First-column entries for an editable outline. Personal information stays blank.
export const documentStarters: Record<DocumentService, [string[], string[]]> = {
  "ambalaje-personalizate": [["Etichetă frontală", "Contraetichetă", "Sigiliu de închidere"], ["Front label", "Back label", "Closure seal"]],
  "materiale-publicitare": [["Afiș de intrare", "Program pentru participanți", "Indicator de sală"], ["Entrance poster", "Attendee programme", "Room sign"]],
  "colantari-auto-design": [["Portieră stânga", "Portieră dreapta", "Hayon"], ["Left door", "Right door", "Tailgate"]],
  "pasaport-locuinta": [["Sistem de încălzire", "Tablou electric", "Instalație de apă"], ["Heating system", "Electrical panel", "Water system"]],
  "pasaport-auto": [["Revizie periodică", "Schimb de anvelope", "Verificare frâne"], ["Scheduled service", "Tyre change", "Brake inspection"]],
  "pasaport-lucrare": [["Inspecție inițială", "Recepție intermediară", "Predare finală"], ["Initial inspection", "Interim acceptance", "Final handover"]],
  "identificare-animale": [["Primul animal de companie"], ["First pet"]],
  "identificare-plante": [["Planta de la fereastră", "Ghiveciul de pe terasă"], ["Window plant", "Patio planter"]],
  "card-digital-urgenta": [["Contact principal", "Contact de rezervă"], ["Primary contact", "Backup contact"]],
  "arhiva-familiei": [["Fotografia de grup", "Scrisoarea păstrată", "Obiectul moștenit"], ["Group photograph", "Keepsake letter", "Family heirloom"]],
  "carti-personalizate-copii": [["O hartă neașteptată", "Întâlnirea din grădină", "Desenează drumul spre casă"], ["An unexpected map", "A meeting in the garden", "Draw the way home"]],
  "cadouri-digitale": [["Cum ne-am cunoscut", "O amintire preferată", "O urare pentru tine"], ["How we met", "A favourite memory", "A wish for you"]],
  "pagini-comemorative": [["O întâmplare dragă", "Cuvinte pe care le păstrăm"], ["A cherished moment", "Words we keep"]],
  "manager-rezervari": [["Vizită de prezentare", "Interval de închiriere"], ["Introductory visit", "Rental slot"]],
  "carduri-fidelitate": [["Înscriere în program", "Acumulare puncte", "Utilizare recompensă"], ["Programme enrolment", "Points earned", "Reward redemption"]],
  "obiecte-pierdute-gasite": [["Obiect preluat la recepție"], ["Item handed in at reception"]],
  "manager-fluxuri": [["Verificare tehnică", "Accept client", "Predare pentru execuție"], ["Technical review", "Client approval", "Production handover"]],
  "colectare-documente": [["Cerere semnată", "Anexă tehnică", "Confirmare de primire"], ["Signed application", "Technical appendix", "Acknowledgement of receipt"]],
  "teste-profesionale": [["Descrie o situație de lucru.", "Cum ai verifica rezultatul?", "Ce ai îmbunătăți?"], ["Describe a work situation.", "How would you verify the result?", "What would you improve?"]],
};

// These outlines add editable labels only; contacts, addresses and warranty dates stay blank.
export const passportOutlines: Partial<Record<DocumentService, readonly { name: [string, string]; rows: [string[], string[]] }[]>> = {
  "pasaport-locuinta": [
    { name: ["Întreținere curentă", "Regular maintenance"], rows: documentStarters["pasaport-locuinta"] },
    { name: ["Predarea locuinței", "Property handover"], rows: [["Instalații și revizii", "Electrocasnice și garanții", "Contoare la predare"], ["Utilities and servicing", "Appliances and warranties", "Meter readings at handover"]] },
  ],
  "identificare-animale": [
    { name: ["Fișă de identificare", "Identification sheet"], rows: documentStarters["identificare-animale"] },
    { name: ["Persoana care îl îngrijește", "Temporary caregiver"], rows: [["Animalul în îngrijire temporară"], ["Pet in temporary care"]] },
  ],
  "card-digital-urgenta": [
    { name: ["Contact principal și rezervă", "Primary and backup contact"], rows: documentStarters["card-digital-urgenta"] },
    { name: ["Un singur contact", "One contact"], rows: [["Contact principal"], ["Primary contact"]] },
  ],
};
