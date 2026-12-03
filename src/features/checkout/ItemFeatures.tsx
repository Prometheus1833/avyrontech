import { Check } from "lucide-react";
import { SERVICES } from "@/data/services";
import { SERVICES as summaries } from "@/data/managedServiceCopy/overview";
import { GROWTH_SERVICES } from "@/data/growthServices";
import { SEO_ONE_TIME_OFFERS } from "@/data/growthOffers";
import { planBySku } from "@/data/subscriptionPlans";
import { ITEM_BY_SLUG } from "@/features/produse/data/items";
import type { AccountCartItem } from "@/lib/accountCart";
import { WEBSITE_PLAN_DEFAULTS } from "@/shared/websiteSubscriptions";

const website = [
  "15–35 de pagini de prezentare",
  "5 pagini legale și banner de consimțământ pentru cookies",
  "Design UI/UX personalizat pentru mobil și desktop",
  "E-mail personalizat pe domeniul tău",
  "Dashboard de administrare pentru conținut",
];
function details(item: AccountCartItem): string[] {
  const key = item.serviceKey || item.sku;
  if (key === "premium-website" || item.sku === "AVY-SRV-WEB-001")
    return website;
  const product = ITEM_BY_SLUG.get(item.productSlug || "");
  if (product)
    return [
      ...product.features.ro,
      "Tehnologii: " + product.tech.join(", "),
      product.short.ro,
    ];
  const service = SERVICES.find((s) => s.key === key);
  if (service)
    return [
      ...service.copy.ro.deliverables,
      ...service.copy.ro.highlights.map((h) => h.title),
      service.duration.ro,
    ];
  const plan = planBySku(item.sku)?.plan;
  if (plan) return [...plan.copy.ro.features, ...plan.copy.ro.includes];
  const sitePlan = WEBSITE_PLAN_DEFAULTS.find((p) => p.sku === item.sku);
  if (sitePlan) return [...sitePlan.features.ro];
  if (key === "blog-profesional") {
    const blog = summaries.find((s) => s.key === "blog")!;
    return [
      ...blog.features.map((f) => f.text.ro),
      blog.time.ro,
      blog.tagline.ro,
    ];
  }
  if (key === "seo-ai" || key === "marketing-ads")
    return GROWTH_SERVICES[key].copy.ro.deliverables;
  const seo = SEO_ONE_TIME_OFFERS.find((p) => p.sku === item.sku);
  if (seo)
    return [
      ...seo.features.map((f) => f.ro),
      "Analiză tehnică a paginilor selectate",
      "Revizuirea titlurilor și a descrierilor",
      "Structură de conținut pentru căutare",
      "Optimizare punctuală, cu plată unică",
    ];
  if (key === "ads-setup")
    return [
      "Configurarea inițială a contului publicitar",
      "Stabilirea obiectivului de campanie",
      "Definirea audienței",
      "Configurarea măsurării conversiilor",
      "Costul media se stabilește separat",
    ];
  if (key === "seo-ai-audit")
    return [
      "Evaluarea prezenței în căutare",
      "Verificarea indexării",
      "Analiza structurii paginilor",
      "Identificarea priorităților SEO",
      "Audit inițial gratuit",
    ];
  return [];
}
export default function ItemFeatures({ item }: { item: AccountCartItem }) {
  const facts = details(item);
  const fallback = [
    item.type === "partnership"
      ? "Acces în cont pentru 12 luni"
      : item.type === "subscription"
        ? "Facturare periodică"
        : "Achiziție cu plată unică",
    "Sumar al comenzii înainte de confirmare",
    "Confirmare prin e-mail după plată",
    "Istoric disponibil pentru comenzile din cont",
    "Referință de comandă pentru asistență",
  ];
  const list = [...new Set([...facts, ...fallback])].slice(0, 5);
  return (
    <ul className="ck-features" aria-label={"Caracteristici " + item.name}>
      {list.map((f) => (
        <li key={f}>
          <Check size={14} aria-hidden="true" />
          {f}
        </li>
      ))}
    </ul>
  );
}
