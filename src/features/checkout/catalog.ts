import { ron, type QuotedLine } from "./api";
import { commerceItemBySku } from "@/data/commerceCatalog";
import type { AccountCartItem } from "@/lib/accountCart";
import type { Catalog } from "@/lib/clientCommerce";
import { WEBSITE_SUBSCRIPTION_PATH } from "@/shared/websiteSubscriptions";

export type Choice = {
  key: string;
  name: string;
  sku: string;
  type: AccountCartItem["type"];
  serviceKey?: string;
  productSlug?: string;
  section: "Servicii" | "Produse Development" | "Abonamente";
  group: string;
  price: string;
  configure?: string;
};
export function priceLabel(
  amount: number | null | undefined,
  currency: string,
  from = false,
  cycle?: string,
) {
  if (amount == null) return "La ofertă";
  const price = new Intl.NumberFormat("ro-RO", {
    maximumFractionDigits: 2,
  }).format(amount / 100);
  return (
    (from ? "de la " : "") +
    price +
    " " +
    (currency === "RON" ? "lei" : currency) +
    (cycle === "monthly" ? "/lună" : cycle === "annual" || cycle === "yearly" ? "/an" : cycle === "quarterly" ? "/trimestru" : "")
  );
}
const groups: Record<string, string> = {
  presence: "Prezență online",
  commerce: "Comerț online",
  software: "Software și automatizări",
  brand: "Identitate vizuală",
  growth: "Marketing și SEO",
  quality: "Audit și testare",
  "website-subscription": "Website prin abonament",
  tool: "Instrumente",
  component: "Componente de interfață",
  template: "Șabloane",
  effect: "Efecte vizuale",
  section: "Secțiuni de pagină",
  logo: "Identitate vizuală",
};
export function catalogChoices(catalog: Catalog): Choice[] {
  const choices: Choice[] = [];
  const subscriptions = new Map((catalog.subscriptions || []).map(item => [item.sku, item]));
  const isRecurringCycle = (cycle?: string) => ["monthly", "annual", "yearly", "quarterly"].includes(cycle || "");
  const identities = new Set<string>();
  function add(choice: Choice) {
    const identity = choice.sku === "custom-request" ? choice.key : choice.sku;
    if (identities.has(identity)) return;
    identities.add(identity);
    choices.push(choice);
  }
  for (const entry of catalog.services) {
    const sku = entry.sku || "custom-request",
      preset = subscriptions.get(sku) || commerceItemBySku(sku);
    const recurring = preset?.type === "subscription";
    add({
      key: recurring ? sku : "s:" + entry.key,
      name:
        entry.key === "premium-website"
          ? "Website Prezentare Profesional"
          : entry.name,
      sku,
      type: recurring ? "subscription" : "service",
      serviceKey: entry.key,
      section: recurring || preset?.billing === "monthly" || entry.category === "website-subscription" ||
        isRecurringCycle(entry.billingCycle) ? "Abonamente" : "Servicii",
      group:
        entry.key === "premium-website"
          ? "Prezență online"
          : recurring
            ? "Abonamente de mentenanță și promovare"
            : groups[entry.category] || "Alte servicii",
      price: priceLabel(
        entry.priceMinor,
        entry.currency,
        entry.priceModel === "starting_at",
        entry.billingCycle || preset?.billing,
      ),
      configure:
        entry.category === "website-subscription"
          ? WEBSITE_SUBSCRIPTION_PATH.ro +
            "?plan=" +
            encodeURIComponent(entry.key.replace("website-sub-", "")) +
            "#website-brief"
          : undefined,
    });
  }
  for (const entry of catalog.products)
    add({
      key: "p:" + entry.key,
      name: entry.name,
      sku: entry.sku || "custom-request",
      type: "product",
      productSlug: entry.key,
      section: isRecurringCycle(entry.billingCycle) || subscriptions.has(entry.sku || "") ? "Abonamente" : "Produse Development",
      group: groups[entry.category] || "Produse digitale",
      price: priceLabel(
        entry.priceMinor,
        entry.currency,
        entry.priceModel === "starting_at",
        entry.billingCycle,
      ),
    });
  for (const i of [
    ...(catalog.subscriptions || []),
    ...(catalog.packages || []),
  ]) {
    add({
      key: i.sku,
      name: i.name,
      sku: i.sku,
      type: i.type,
      section: i.type === "subscription" || i.billing === "monthly" ? "Abonamente" : "Servicii",
      group:
        i.billing === "monthly"
          ? "Abonamente de mentenanță și promovare"
          : "Pachete",
      price: priceLabel(
        i.referencePriceCents ?? i.unitPriceCents,
        i.referenceCurrency ?? i.currency,
        i.priceModel === "starting_at",
        i.billing,
      ),
    });
  }
  const orderedGroups = [
    "Prezență online",
    "Comerț online",
    "Identitate vizuală",
    "Software și automatizări",
    "Marketing și SEO",
    "Audit și testare",
    "Website prin abonament",
    "Abonamente de mentenanță și promovare",
    "Pachete",
  ];
  const rank = (c: Choice) => {
    if (c.serviceKey === "premium-website") return -1;
    const index = orderedGroups.indexOf(c.group);
    return index < 0 ? orderedGroups.length : index;
  };
  return choices.sort((a, b) => rank(a) - rank(b));
}

export function quotedLineAmount(line?: QuotedLine) {
  if (!line) return "…";
  if (line.lineTotalCents != null) return ron(line.lineTotalCents);
  if (line.referenceUnitPriceCents == null) return "La ofertă";
  const amount =
    line.referenceUnitPriceCents *
    (line.billingMonths || 1) *
    (line.quantity || 1);
  return "Reper: " + priceLabel(amount, line.referenceCurrency || "RON");
}
