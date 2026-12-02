export type InvoiceOptions = {
  language: "RO" | "EN";
  mentions: string;
  email: boolean;
};
export type CheckoutSettings = InvoiceOptions & {
  title: string;
  intro: string;
  recommendations: boolean;
  stripe: boolean;
  review: boolean;
};
export const defaultCheckoutPage = {
  title: "Finalizează comanda",
  intro:
    "Configurează serviciile și verifică suma înainte de plată. Poți comanda și fără cont.",
  recommendations: true,
};
export type CheckoutPageSettings = typeof defaultCheckoutPage;
export type InvoiceBuyer = {
  name: string;
  email: string;
  address: string;
  taxId: string;
};
export type InvoiceDraft = InvoiceOptions & { buyer: InvoiceBuyer };
export type InvoicePreview = {
  id: string;
  status: string;
  series: string | null;
  number: string | null;
  reason: string | null;
  documentUrl: string | null;
  total: number;
  currency: string;
  discount: number;
  lines: { name: string; quantity: number; unitPriceMinor: number }[];
  draft: InvoiceDraft;
  revision: number;
  settingsRevision: number;
  locked: boolean;
  emailAvailable: boolean;
  emailRequested: boolean;
  canIssue: boolean;
};
export type PipelineOrder = {
  id: string;
  status: string;
  created_at: number;
  total: number;
  currency: string;
  payment: string | null;
  invoice: string | null;
  receipt: string | null;
  studio: number;
};
export type CheckoutPipeline = {
  settings: CheckoutSettings;
  revision: number;
  manage: boolean;
  orders: PipelineOrder[];
  total: number;
  pageEvents: { event: string; total: number }[];
  webhooks: { status: string; total: number }[];
};
