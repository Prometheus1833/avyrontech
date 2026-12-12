import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BadgePercent, CheckCircle2, CreditCard, Loader2, LogIn, Repeat, ShieldCheck, ShoppingCart, WalletCards } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { useLang } from "@/i18n/LanguageContext";
import { cfAuth } from "@/lib/cfAuth";
import { trackEvent } from "@/lib/analytics";
import { useDualPrice } from "@/hooks/useDualPrice";
import type { SubscriptionCategory, SubscriptionPlan } from "@/data/subscriptionPlans";
import {
  ANNUAL_PROMOTION_CODE, BILLING_PERIODS, authStateFor, buildOrderItems, type BillingPeriod,
} from "@/lib/subscriptionCheckout";
import { addLocalAccountCartItem, syncLocalAccountCartSource } from "@/lib/accountCart";
import { billingApi, type BillingAccount } from "@/lib/billingApi";

type Quote = {
  currency: "RON";
  subtotalCents: number;
  promotion: { code: string; label: string; discountPercent: number; discountScope: "order" | "annual_subscription" } | null;
  discountBaseCents: number;
  discountCents: number;
  totalCents: number;
  requiresManualQuote: boolean;
};

type Props = {
  selection: { plan: SubscriptionPlan; category: SubscriptionCategory } | null;
  pagePath: string;
  onClose: () => void;
};

const PlanCheckout = ({ selection, pagePath, onClose }: Props) => {
  const { lang } = useLang();
  const ro = lang === "ro";
  const { user } = useAuth();
  const { primary, secondary, converted } = useDualPrice(ro ? "ro-RO" : "en-IE");

  const [period, setPeriod] = useState<BillingPeriod>(BILLING_PERIODS[0]);
  const [promotionCode, setPromotionCode] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [addedToCart, setAddedToCart] = useState(false);
  const [providers, setProviders] = useState<BillingAccount["providers"] | null>(null);
  const quoteRequest = useRef<AbortController | null>(null);
  const sending = useRef(false);

  const plan = selection?.plan ?? null;
  const category = selection?.category ?? null;

  useEffect(() => {
    setQuote(null);
    setOrderId(null);
    setPromotionCode("");
    setPeriod(BILLING_PERIODS[0]);
    setAddedToCart(false);
  }, [plan?.sku]);

  const refreshQuote = useCallback(async (code?: string) => {
    if (!plan || !user) return;
    quoteRequest.current?.abort();
    const request = new AbortController();
    quoteRequest.current = request;
    const timeout = window.setTimeout(() => request.abort(), 8000);
    setQuote(null);
    setLoading(true);
    try {
      const response = await cfAuth.request<{ quote: Quote }>("/api/commerce/quote", {
        method: "POST",
        signal: request.signal,
        body: JSON.stringify({
          items: buildOrderItems(plan.sku, period),
          promotionCode: code?.trim() || undefined,
        }),
      });
      if (request.signal.aborted) return;
      setQuote(response.quote);
      if (code && response.quote.promotion) {
        toast.success(ro
          ? `Reducere ${response.quote.promotion.discountPercent}% aplicată`
          : `${response.quote.promotion.discountPercent}% discount applied`);
      }
    } catch (error) {
      if (request.signal.aborted) return;
      if (code) {
        toast.error(error instanceof Error && error.message
          ? error.message
          : ro ? "Codul promoțional nu poate fi aplicat" : "The promo code cannot be applied");
      }
      setQuote(null);
    } finally {
      window.clearTimeout(timeout);
      if (quoteRequest.current === request) setLoading(false);
    }
  }, [plan, period, ro, user]);

  useEffect(() => {
    if (!plan || !user) return;
    const automaticCode = period.value === "annual" ? ANNUAL_PROMOTION_CODE : undefined;
    setPromotionCode(automaticCode || "");
    void refreshQuote(automaticCode);
    return () => {
      quoteRequest.current?.abort();
      quoteRequest.current = null;
    };
  }, [plan, user, period, refreshQuote]);

  useEffect(() => {
    if (!plan || !user) {
      setProviders(null);
      return;
    }
    let active = true;
    void billingApi.account()
      .then((result) => {
        if (active) setProviders(result.providers);
      })
      .catch(() => {
        if (active) setProviders(null);
      });
    return () => {
      active = false;
    };
  }, [plan, user]);

  const submitOrder = async (provider?: "revolut" | "stripe") => {
    if (!plan || !category || !user || loading || sending.current) return;
    sending.current = true;
    setSubmitting(true);
    try {
      const response = await cfAuth.request<{ order: { id: string } }>("/api/commerce/orders", {
        method: "POST",
        body: JSON.stringify({
          items: buildOrderItems(plan.sku, period),
          promotionCode: promotionCode.trim() || undefined,
        }),
      });
      setOrderId(response.order.id);
      trackEvent("subscription_order_created", {
        sku: plan.sku,
        category: category.key,
        tier: plan.tier,
        months: period.months,
      });
      if (provider) {
        const checkout = await billingApi.checkout({ orderId: response.order.id, provider, savePaymentMethod: true });
        if (!checkout.url) throw new Error(ro ? "Procesatorul nu a returnat pagina de plată." : "The provider did not return a checkout page.");
        window.location.assign(checkout.url);
      }
    } catch (error) {
      toast.error(error instanceof Error && error.message
        ? error.message
        : ro ? "Cererea nu a putut fi trimisă" : "The request could not be sent");
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  };

  const addToCart = () => {
    if (!plan || !category) return;
    addLocalAccountCartItem({
      id: `subscription-${plan.sku}`,
      source: "subscriptions",
      sku: plan.sku,
      type: "subscription",
      name: `${category.copy.ro.title} · ${plan.name}`,
      period: period.value,
      price_estimate: plan.priceCents,
      price_currency: "RON",
    });
    setAddedToCart(true);
    if (user) void syncLocalAccountCartSource("subscriptions").catch(() => undefined);
  };

  if (!plan || !category) return null;

  const theme = category.theme;
  const localTotal = plan.priceCents * period.months;
  const subtotal = quote && !quote.requiresManualQuote ? quote.subtotalCents : localTotal;
  const total = quote && !quote.requiresManualQuote ? quote.totalCents : localTotal;

  return (
    <Dialog open={Boolean(selection)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {orderId
              ? (ro ? "Abonament înregistrat" : "Subscription registered")
              : `${category.copy[lang].title} · ${plan.name}`}
          </DialogTitle>
          <DialogDescription>
            {orderId
              ? (ro
                ? "Îl găsești în contul tău, la Produse & Servicii, și îl legăm de proiectul tău din platformă imediat ce plata este confirmată."
                : "You'll find it in your account, under Products & Services, and we attach it to your project in the platform as soon as the payment is confirmed.")
              : plan.copy[lang].bestFor}
          </DialogDescription>
        </DialogHeader>

        {orderId ? (
          <div className="space-y-4">
            <div className={`flex items-start gap-3 rounded-2xl border ${theme.border} bg-foreground/[0.03] p-4`}>
              <CheckCircle2 className={`mt-0.5 size-5 shrink-0 ${theme.text}`} aria-hidden />
              <div className="text-sm">
                <p className="font-semibold">
                  {ro ? "Comanda" : "Order"} {orderId.slice(0, 8).toUpperCase()}
                </p>
                <p className="mt-1 text-foreground/70">
                  {ro
                    ? "Comanda este în cont. Abonamentul devine activ după confirmarea plății, iar factura este emisă după încasare."
                    : "The order is in your account. The subscription becomes active after payment confirmation, and the invoice is issued after collection."}
                </p>
              </div>
            </div>
            <Link
              to="/profil?tab=subscriptions"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-foreground px-4 py-2.5 text-sm font-semibold text-background transition-colors hover:bg-foreground/90"
            >
              {ro ? "Vezi în cont" : "See it in my account"}
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        ) : !user ? (
          <div className="space-y-4">
            <div className="rounded-2xl border border-foreground/12 bg-foreground/[0.03] p-4 text-sm text-foreground/75">
              {ro
                ? "Abonamentele se activează dintr-un cont Avyron, ca să poți vedea oricând facturile, rapoartele și starea colaborării."
                : "Subscriptions are activated from an Avyron account, so you can always see invoices, reports and the state of the collaboration."}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link
                to="/auth"
                state={authStateFor(pagePath, plan.sku)}
                className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r ${theme.from} ${theme.to} px-4 py-2.5 text-sm font-bold text-white transition-transform hover:-translate-y-0.5`}
              >
                <LogIn className="size-4" aria-hidden />
                {ro ? "Autentifică-te" : "Sign in"}
              </Link>
              <a
                href={`https://wa.me/40734605055?text=${encodeURIComponent(
                  ro
                    ? `Bună! Aș dori abonamentul ${category.copy.ro.title} — ${plan.name}.`
                    : `Hi! I'd like the ${category.copy.en.title} — ${plan.name} plan.`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-foreground/15 px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-foreground/[0.06]"
              >
                {ro ? "Întreabă pe WhatsApp" : "Ask on WhatsApp"}
              </a>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-foreground/65">
                {ro ? "Ritm de facturare" : "Billing rhythm"}
              </p>
              <div className={`mt-2 grid gap-2 ${category.monthlyOnly ? "" : "grid-cols-2"}`}>
                {BILLING_PERIODS.filter(option => !category.monthlyOnly || option.value === "monthly").map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      if (period.value === option.value) return;
                      quoteRequest.current?.abort();
                      setQuote(null);
                      setLoading(true);
                      setPeriod(option);
                    }}
                    aria-pressed={period.value === option.value}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      period.value === option.value
                        ? `${theme.border} bg-foreground/[0.08] ${theme.text}`
                        : "border-foreground/12 text-foreground/65 hover:bg-foreground/[0.05]"
                    }`}
                  >
                    <span className="block text-xs font-semibold">{ro ? option.ro : option.en}</span>
                    <span className="mt-0.5 block text-[10px] text-foreground/65">{ro ? option.hintRo : option.hintEn}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-foreground/12 bg-foreground/[0.03] p-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="inline-flex items-center gap-2 text-foreground/70">
                  <Repeat className="size-4" aria-hidden />
                  {plan.name} · {period.months} {ro ? (period.months === 1 ? "lună" : "luni") : period.months === 1 ? "month" : "months"}
                </span>
                <span className="font-semibold">{primary(subtotal)}</span>
              </div>
              {quote?.promotion && (
                <div className="mt-2 flex items-center justify-between gap-3 text-sm">
                  <span className={`inline-flex items-center gap-2 ${theme.text}`}>
                    <BadgePercent className="size-4" aria-hidden />
                    {quote.promotion.label} (−{quote.promotion.discountPercent}%)
                  </span>
                  <span className="font-semibold">−{primary(quote.discountCents)}</span>
                </div>
              )}
              <div className="mt-3 flex items-end justify-between gap-3 border-t border-foreground/10 pt-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-foreground/65">{quote?.requiresManualQuote ? (ro ? "Estimare pentru ofertă" : "Quote estimate") : "Total"}</p>
                  <p className="text-[11px] text-foreground/65">{converted ? `${ro ? "facturat" : "billed"} ` : "≈ "}{secondary(total)}</p>
                </div>
                <div className="text-right">
                  <span className="font-display text-2xl font-extrabold">{primary(total)}</span>
                  {loading && <Loader2 className="ml-2 inline size-3.5 animate-spin text-foreground/65" aria-hidden />}
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <Input
                value={promotionCode}
                onChange={(event) => setPromotionCode(event.target.value.toUpperCase())}
                maxLength={32}
                placeholder={ro ? "Cod promoțional" : "Promo code"}
                className="h-10"
              />
              <button
                type="button"
                onClick={() => refreshQuote(promotionCode)}
                disabled={loading || !promotionCode.trim()}
                className="shrink-0 rounded-xl border border-foreground/15 px-4 text-sm font-semibold transition-colors hover:bg-foreground/[0.06] disabled:opacity-40"
              >
                {ro ? "Aplică" : "Apply"}
              </button>
            </div>

            <div className="space-y-2">
              {quote && !quote.requiresManualQuote && providers?.revolut.enabled && (
                <button
                  type="button"
                  onClick={() => void submitOrder("revolut")}
                  disabled={submitting || loading}
                  className={`inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r ${theme.from} ${theme.to} px-4 py-3 text-sm font-bold text-white transition-transform disabled:cursor-not-allowed disabled:opacity-45`}
                >
                  {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <WalletCards className="size-4" aria-hidden />}
                  {ro ? "Abonează-te cu plata online" : "Subscribe with online payment"}
                </button>
              )}
              {quote && !quote.requiresManualQuote && providers?.stripe.enabled && (
                <button
                  type="button"
                  onClick={() => void submitOrder("stripe")}
                  disabled={submitting || loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-foreground/15 px-4 py-3 text-sm font-bold transition-colors hover:bg-foreground/[0.06] disabled:opacity-50"
                >
                  <CreditCard className="size-4" aria-hidden />
                  {ro ? "Abonează-te cu cardul" : "Subscribe by card"}
                </button>
              )}
              {(quote?.requiresManualQuote || (providers && !providers.revolut.enabled && !providers.stripe.enabled)) && (
                <p className="rounded-xl border border-foreground/10 bg-foreground/[0.03] px-3 py-2 text-xs leading-relaxed text-foreground/70">
                  {ro ? "Plata online nu este activă pentru acest abonament. Înregistrează comanda, iar echipa îți confirmă oferta și proforma." : "Online payment is not active for this subscription. Record the order and the team will confirm the quote and pro forma."}
                </p>
              )}
              <button type="button" onClick={() => void submitOrder()} disabled={submitting || loading} className="w-full px-4 py-2 text-xs font-semibold text-foreground/65 underline underline-offset-4 disabled:opacity-50">{ro ? "Înregistrează comanda pentru ofertă / proformă" : "Record order for quote / proforma"}</button>
              {addedToCart ? (
                <Link to="/checkout" className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm font-bold text-emerald-600 dark:text-emerald-300">
                  <CheckCircle2 className="size-4" aria-hidden />
                  {ro ? "În coșul sincronizat · Vezi coșul" : "In your synced cart · View cart"}
                </Link>
              ) : (
                <button type="button" onClick={addToCart} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-foreground/15 px-4 py-3 text-sm font-bold transition-colors hover:bg-foreground/[0.06]">
                  <ShoppingCart className="size-4" aria-hidden />
                  {ro ? "Adaugă în coș" : "Add to cart"}
                </button>
              )}
              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-foreground/70">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                {ro
                  ? "Prețul este recalculat de server în RON. Procesatorul activ este afișat numai în checkout; AVYRON nu stochează numărul complet al cardului. Factura se emite după confirmarea încasării."
                  : "The server recalculates the price in RON. The active processor is shown only in checkout; AVYRON never stores the full card number. The invoice is issued after payment confirmation."}
              </p>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default PlanCheckout;
