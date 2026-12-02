import type { physicalUses } from "./studioPhysical";

// Minimum AVY enquiry quantities. Supplier acceptance and landed cost are verified per quote.
export const printBriefMinimum = {
  "logo-profesional": 25,
  "studio-produse": 25,
  "identitate-documentara": 50,
  "pasaport-produs": 30,
  "pasaport-locuinta": 25,
  "pasaport-auto": 100,
  "pasaport-lucrare": 25,
  "identificare-animale": 30,
  "identificare-plante": 30,
  "card-digital-urgenta": 100,
  "arhiva-familiei": 25,
  "carti-personalizate-copii": 25,
  "evenimente-digitale": 25,
  "cadouri-digitale": 25,
  "pagini-comemorative": 25,
  "monitorizare-expirari": 30,
  "manager-rezervari": 25,
  "carduri-fidelitate": 100,
  "obiecte-pierdute-gasite": 30,
  "manager-fluxuri": 25,
  "colectare-documente": 25,
  "teste-profesionale": 25,
  "carte-de-vizita": 100,
  "ambalaje-personalizate": 30,
  "materiale-publicitare": 50,
  "meniu-digital": 25,
  "jurnal-calatorie": 50,
} as const satisfies Record<Exclude<keyof typeof physicalUses, "calculator-costuri" | "colantari-auto-design">, number>;

export function minimumPrintRun(service: string) {
  return Object.prototype.hasOwnProperty.call(printBriefMinimum, service)
    ? printBriefMinimum[service as keyof typeof printBriefMinimum]
    : undefined;
}
