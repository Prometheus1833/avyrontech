import { ArrowRight, Check } from "lucide-react";
import { Link } from "react-router-dom";
import type { Lang } from "@/i18n/translations";
import type { Plan } from "@/features/produse/data/plans";
import { store } from "@/features/produse/lib/store";

export default function PartnerPlanCarousel({ plans, lang }: { plans: Plan[]; lang: Lang }) {
  const ro = lang === "ro";
  return (
    <ul data-testid="plan-carousel-developer" aria-label={ro ? "Planuri pentru dezvoltatori și agenții" : "Developer and agency plans"}
      className="grid auto-cols-[min(84%,21rem)] grid-flow-col snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-1 py-2 lg:auto-cols-auto lg:grid-flow-row lg:grid-cols-3 lg:overflow-visible">
      {plans.map(plan => (
        <li key={plan.id} className={`flex min-w-0 snap-start flex-col rounded-2xl border bg-card/65 p-3.5 sm:p-4 ${plan.recommended ? "border-brand/50" : "border-foreground/15"}`}>
          <h3 className="text-center font-display text-lg font-bold">{plan.name}</h3>
          <p className="mt-1 text-center text-sm text-muted-foreground">{plan.tagline[lang]}</p>
          <p className="my-2 text-center font-display text-xl font-bold">{plan.priceRon ? `${plan.priceRon} ${ro ? "lei/an" : "RON/year"}` : ro ? "Gratuit" : "Free"}</p>
          <ul className="mb-2 space-y-1 text-sm">{plan.perks[lang].map(perk => (
            <li key={perk} className="flex items-start gap-2"><Check size={15} aria-hidden className="mt-0.5 shrink-0 text-brand" />{perk}</li>
          ))}</ul>
          <p className="mb-2 text-center text-xs text-muted-foreground">{ro ? "Limite zilnice" : "Daily limits"} · {plan.limits.components} {ro ? "componente" : "components"} · {plan.limits.sections} {ro ? "secțiuni" : "sections"} · {plan.limits.templates} {ro ? "șabloane" : "templates"}</p>
          <div className="mt-auto text-center">
            {plan.id === "free" ? <Link className={actionClass} to="/auth">{plan.cta[lang]}<ArrowRight size={14} /></Link>
              : plan.payable ? <Link className={actionClass} to="/checkout" onClick={() => store.addToCart({ kind: "plan", plan: plan.id === "studio" ? "studio" : "pro" }, plan.name)}>{plan.cta[lang]}<ArrowRight size={14} /></Link>
              : <a className={actionClass} href={`mailto:contact@avyron.ro?subject=${encodeURIComponent(plan.name)}`}>{ro ? "Solicită planul" : "Enquire about this plan"}<ArrowRight size={14} /></a>}
          </div>
        </li>
      ))}
    </ul>
  );
}

const actionClass = "inline-flex min-h-11 items-center gap-2 rounded-full border border-brand/40 px-4 text-sm font-semibold hover:bg-brand/10";
