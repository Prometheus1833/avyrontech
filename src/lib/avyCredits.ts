import { cfAuth } from "./cfAuth";

export type CreditRule = {
  eligible_pack: string | null;
  channel: "partner" | "referral";
  enabled: number;
  sponsor_units: number;
  buyer_units: number;
  min_minor: number;
  sponsor_limit: number;
  revision: number;
};
export type CreditRate = { id: string; label: string; units: number };
export type CreditWallet = {
  plans: CreditRate[];
  available: number;
  history: {
    kind: string;
    delta: number;
    reference: string;
    created_at: number;
  }[];
  packs: {
    catalog_id: string;
    display_name: string;
    units: number;
    base_price_minor: number;
    ready: number;
  }[];
  rules: CreditRule[];
  codes: { channel: string; code: string }[];
  products: { slug: string; name_ro: string; units: number }[];
};
export type CreditSettings = {
  packs: { id: string; label: string }[];
  rules: CreditRule[];
  plans: CreditRate[];
  products: CreditRate[];
  totals: { kind: string; operations: number; units: number }[];
};
export const creditKinds: Record<string, string> = {
  purchase: "Pachet cumpărat",
  plan: "Beneficiu abonament",
  referral: "Recomandare",
  partner: "Cod de partener",
  use: "Produs obținut",
  restore: "Restituire",
};
const wallet = "/api/commerce/avy-credits",
  settings = "/api/finance/avy-credits";
export const creditsApi = {
  wallet: () => cfAuth.request<CreditWallet>(wallet),
  settings: () => cfAuth.request<CreditSettings>(settings),
  save: (body: unknown) =>
    cfAuth.request(settings, { method: "PUT", body: JSON.stringify(body) }),
  code: () => cfAuth.request(wallet + "/code", { method: "POST" }),
  purchase: (body: unknown) =>
    cfAuth.request<{ orderId: string }>(wallet + "/orders", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  redeem: (body: unknown) =>
    cfAuth.request(wallet + "/redeem", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
export const creditPrice = (minor: number) =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format(
    minor / 100,
  );
