import type { studioCategories } from "../features/avyStudio/registry";

export const suppliers = {
  printurionline: {
    name: "PrinturiOnline",
    region: "RO",
    channel: "Portal B2B",
    source: "https://www.printurionline.ro/parteneriate.php",
  },
  printoteca: {
    name: "Printoteca",
    region: "RO",
    channel: "Portal și CSV",
    source: "https://portal.printoteca.ro/ro/print-on-demand",
  },
  printcom: {
    name: "Print.com",
    region: "Internațional",
    channel: "API staging",
    source: "https://developer.print.com/reference/introduction",
  },
  gelato: {
    name: "Gelato",
    region: "Internațional",
    channel: "API catalog",
    source: "https://dashboard.gelato.com/docs/",
  },
} as const;
export type Supplier = keyof typeof suppliers;

// Candidate uses only. A candidate has no supplier SKU, commercial offer or entitlement.
export const physicalUses = {
  "logo-profesional": "Planșă de prezentare a identității",
  "carte-de-vizita": "Carton imprimat față/verso",
  "ambalaje-personalizate": "Ambalaj, etichetă sau sticker",
  "materiale-publicitare": "Flyer, roll-up sau textile promoționale",
  "meniu-digital": "Meniu de masă sau suport QR",
  "colantari-auto-design": "Folie de colantare după măsurarea vehiculului",
  "studio-produse": "Catalog de produse",
  "identitate-documentara": "Papetărie sau mapă de prezentare",
  "pasaport-produs": "Etichetă cu identificator QR",
  "pasaport-locuinta": "Copertă de dosar cu referință opacă",
  "pasaport-auto": "Card cu referință opacă",
  "pasaport-lucrare": "Copertă de dosar sau certificat",
  "identificare-animale": "Medalion identificator, după validarea materialului",
  "identificare-plante": "Etichetă rezistentă la apă",
  "card-digital-urgenta": "Card cu identificator opac",
  "arhiva-familiei": "Album foto",
  "carti-personalizate-copii": "Carte ilustrată sau caiet de activități",
  "evenimente-digitale": "Invitație sau carte de oaspeți",
  "jurnal-calatorie": "Jurnal imprimat",
  "cadouri-digitale": "Felicitare, poster sau canvas",
  "pagini-comemorative": "Album comemorativ",
  "monitorizare-expirari": "Etichete de identificare",
  "manager-rezervari": "Suport pentru acces QR la rezervare",
  "carduri-fidelitate": "Card de fidelitate",
  "obiecte-pierdute-gasite": "Sticker cu referință opacă",
  "manager-fluxuri": "Fișă de urmărire a lucrării",
  "colectare-documente": "Mapă de predare",
  "calculator-costuri": null,
  "teste-profesionale": "Material educațional sau certificat",
} satisfies Record<(typeof studioCategories)[number]["id"], string | null>;

export const quoteFields = {
  production: "Producție, materiale și finisaje (bani)",
  shipping: "Transport (bani)",
  irrecoverableTax: "Taxe nerecuperabile (bani)",
  operations: "Operațiuni și AI (bani)",
  rework: "Rezervă de refacere (bani)",
  markupBps: "Adaos (puncte de bază)",
  fixedMarkup: "Adaos fix (bani)",
  discount: "Reducere (bani)",
  vatBps: "TVA (puncte de bază)",
  feeBps: "Comision de plată (puncte de bază)",
  fixedFee: "Comision fix (bani)",
  minimumBps: "Contribuție minimă (puncte de bază)",
} as const;
export type QuoteInputs = Record<keyof typeof quoteFields, number>;

// All input costs apply to the entire quoted quantity in RON minor units.
export function pricePhysicalQuote(v: QuoteInputs) {
  for (const key of Object.keys(quoteFields) as (keyof QuoteInputs)[]) {
    const max =
      key === "markupBps" ? 100000 : key.endsWith("Bps") ? 10000 : 100000000;
    if (!Number.isSafeInteger(v[key]) || v[key] < 0 || v[key] > max)
      throw new Error("invalid_quote_input");
  }
  if (!v.production) throw new Error("missing_production_cost");
  const landed = v.production + v.shipping + v.irrecoverableTax;
  const net =
    landed +
    Math.round((landed * v.markupBps) / 10000) +
    v.fixedMarkup -
    v.discount;
  if (net <= 0) throw new Error("invalid_net_price");
  const vat = Math.round((net * v.vatBps) / 10000);
  const gross = net + vat;
  const paymentFee = v.fixedFee + Math.ceil((gross * v.feeBps) / 10000);
  const grossMargin = net - landed;
  const contribution = grossMargin - paymentFee - v.operations - v.rework;
  const marginPassed = contribution > 0 && contribution * 10000 >= net * v.minimumBps;
  return {
    landed,
    net,
    vat,
    gross,
    paymentFee,
    grossMargin,
    contribution,
    marginPassed,
  };
}

export const rehearsalSteps = {
  quoted: ["design_approved", "cancelled"],
  design_approved: ["preflight_passed", "failed", "cancelled"],
  preflight_passed: ["payment_confirmed", "cancelled"],
  payment_confirmed: ["production_approved", "refund_pending"],
  production_approved: ["submitted", "refund_pending"],
  submitted: ["accepted", "submission_uncertain"],
  submission_uncertain: ["accepted", "failed"],
  accepted: ["in_production", "failed"],
  in_production: ["quality_control", "failed"],
  quality_control: ["shipped", "failed"],
  shipped: ["delivered", "claim_opened"],
  delivered: ["claim_opened"],
  claim_opened: ["reproduction_requested", "refund_pending"],
  reproduction_requested: ["in_production", "refund_pending"],
  refund_pending: ["refunded"],
  failed: ["refund_pending"],
  cancelled: [],
  refunded: [],
} as const;
export type RehearsalStep = keyof typeof rehearsalSteps;
export const rehearsalLabels: Record<RehearsalStep, string> = {
  quoted: "Cotație pregătită", design_approved: "Design aprobat", preflight_passed: "Fișier verificat",
  payment_confirmed: "Plată confirmată", production_approved: "Producție aprobată", submitted: "Trimisă la furnizor",
  submission_uncertain: "Transmitere de verificat", accepted: "Acceptată de furnizor", in_production: "În producție",
  quality_control: "Control de calitate", shipped: "Expediată", delivered: "Livrată", claim_opened: "Reclamație deschisă",
  reproduction_requested: "Refacere solicitată", refund_pending: "Rambursare în curs", refunded: "Rambursată",
  failed: "Eșuată", cancelled: "Anulată",
};

export type RehearsalRow = {
  assigned: number;
  id: string;
  supplier: Supplier;
  service: keyof typeof physicalUses;
  quantity: number;
  state: RehearsalStep;
  revision: number;
  expires_at: number;
  result: ReturnType<typeof pricePhysicalQuote>;
};

export type RoutingSample = {
  specification: string;
  days: number;
  quality: number;
  incidentBps: number;
  available: boolean;
  compatible: boolean;
  whiteLabel: boolean;
  destinationConfirmed: boolean;
};
export function rankRehearsals(
  rows: readonly (RehearsalRow & { routing: RoutingSample })[],
  reference: RehearsalRow & { routing: RoutingSample },
  maxDays: number,
  minimumQuality: number,
  now: number,
) {
  return rows
    .filter(
      (r) =>
        r.service === reference.service &&
        r.quantity === reference.quantity &&
        r.routing.specification === reference.routing.specification &&
        r.expires_at > now &&
        r.state === "quoted" &&
        r.result.marginPassed &&
        r.routing.available &&
        r.routing.compatible &&
        r.routing.whiteLabel &&
        r.routing.destinationConfirmed &&
        r.routing.days <= maxDays &&
        r.routing.quality >= minimumQuality,
    )
    .sort(
      (a, b) =>
        a.result.landed - b.result.landed ||
        b.routing.quality - a.routing.quality ||
        a.routing.days - b.routing.days ||
        a.routing.incidentBps - b.routing.incidentBps ||
        Number(suppliers[b.supplier].region === "RO") -
          Number(suppliers[a.supplier].region === "RO") ||
        a.id.localeCompare(b.id),
    );
}
