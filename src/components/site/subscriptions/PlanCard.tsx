import { Check, ChevronDown, Crown, Shield, Zap } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import type { PlanTier, SubscriptionCategory, SubscriptionPlan } from "@/data/subscriptionPlans";
import { ANNUAL_DISCOUNT_PERCENT } from "@/lib/subscriptionCheckout";

const TIER_ICONS: Record<PlanTier, React.ComponentType<{ className?: string }>> = {
  plus: Shield,
  pro: Zap,
  proactiv: Crown,
};

type Props = {
  plan: SubscriptionPlan;
  category: SubscriptionCategory;
  active: boolean;
  detailsId: string;
  price: string;
  annualPrice: string;
  secondaryPrice: string;
  converted: boolean;
  onOpen: (plan: SubscriptionPlan, element: HTMLElement) => void;
};

const PlanCard = ({ plan, category, active, detailsId, price, annualPrice, secondaryPrice, converted, onOpen }: Props) => {
  const { lang } = useLang();
  const ro = lang === "ro";
  const text = plan.copy[lang];
  const theme = category.theme;
  const Icon = TIER_ICONS[plan.tier];
  const projectTime = plan.specs.find(spec => spec.key === "projectTime");

  return (
    <button
      type="button"
      onClick={(event) => onOpen(plan, event.currentTarget)}
      aria-expanded={active}
      aria-controls={active ? detailsId : undefined}
      aria-label={`${plan.name} — ${ro ? "vezi detalii și specificații" : "see details and specifications"}`}
      className="group block h-full w-full text-left focus-visible:outline-none"
    >
      <div
        className={`relative flex h-full flex-col overflow-hidden rounded-2xl border p-3.5 transition-colors group-focus-visible:ring-2 group-focus-visible:ring-foreground/50 sm:p-4 ${
          plan.recommended
            ? `${theme.border} bg-gradient-to-b from-foreground/[0.10] to-foreground/[0.02] shadow-[0_30px_70px_-45px_rgba(0,0,0,0.65)]`
            : "border-foreground/10 bg-foreground/[0.03] hover:border-foreground/25"
        } ${active ? `ring-2 ${theme.ring}` : ""}`}
      >
        <div className="text-center">
          <p className={`text-xs font-medium ${theme.text}`}>{text.level}</p>
          <h3 className="mt-1 inline-flex items-center gap-2 font-display text-xl font-extrabold">
            <Icon className={`size-4 shrink-0 ${theme.text}`} aria-hidden />
            {plan.name}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-baseline justify-center gap-x-1.5">
            <span className="font-display text-2xl font-extrabold tabular-nums">{plan.startingAt ? (ro ? "de la " : "from ") : ""}{price}</span>
            <span className="text-xs text-foreground/70">/{ro ? "lună" : "mo"}</span>
          </div>
          {converted && <p className="text-xs text-foreground/70">{ro ? `${secondaryPrice} facturați în lei` : `Billed at ${secondaryPrice}`}</p>}
          {!category.inquiryOnly && !category.monthlyOnly && <p className={`mt-1 text-xs font-semibold ${theme.text}`}>
            {ro ? `${annualPrice}/an · −${ANNUAL_DISCOUNT_PERCENT}%` : `${annualPrice}/year · −${ANNUAL_DISCOUNT_PERCENT}%`}
          </p>}
          {projectTime && <p className="mt-1 text-xs text-foreground/75">
            {ro ? `${projectTime.ro} alocate proiectului` : `${projectTime.en} allocated to your project`}
          </p>}
          <p className="mt-2 text-sm leading-snug text-foreground/75">{text.summary}</p>
        </div>

        <ul className="mb-2.5 mt-2.5 space-y-1">
          {text.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-[13px] leading-snug text-foreground/85">
              <Check className={`mt-0.5 size-3.5 shrink-0 ${theme.text}`} aria-hidden />
              <span>{feature}</span>
            </li>
          ))}
        </ul>

        <div className="mt-auto flex items-center justify-center border-t border-foreground/10 pt-2">
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${theme.text}`}>
            {active ? (ro ? "Ascunde detaliile" : "Hide details") : (ro ? "Detalii și specificații" : "Details and specs")}
            <ChevronDown className={`size-3.5 transition-transform duration-300 ${active ? "rotate-180" : ""}`} aria-hidden />
          </span>
        </div>
      </div>
    </button>
  );
};

export default PlanCard;
