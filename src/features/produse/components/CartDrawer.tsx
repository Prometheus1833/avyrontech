import { useNavigate } from "react-router-dom";
import GuestDigitalPurchase from "@/components/GuestDigitalPurchase";
import { useLiveLogoPrice } from "../lib/useLogoPrice";
import { useAccountCart } from "@/hooks/useAccountCart";
import { useEffect, useMemo, useRef, useState } from "react";
import { ShoppingCart, Trash2, X } from "lucide-react";
import type { Lang } from "@/i18n/translations";
import { ITEM_BY_SLUG } from "../data/items";
import { useLivePlans } from "../lib/useLivePlans";
import { EUR_FOR_RON } from "../data/taxonomy";
import { store, useProduseStore } from "../lib/store";
import { useProduseAccount } from "../lib/account";
import { type AccountCartItem } from "@/lib/accountCart";
import { billingApi, type BillingAccount } from "@/lib/billingApi";

/**
 * Coșul paginii. Alegerile stau local; plata trece prin Worker, care
 * recalculează prețul din catalog și deschide checkout-ul găzduit de Revolut
 * sau Stripe. Browserul nu primește și nu stochează date complete de card.
 */
export default function CartDrawer({
  lang,
  open,
  onOpenChange,
}: {
  lang: Lang;
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const navigate=useNavigate();
  const ro = lang === "ro";
  const cart = useProduseStore((s) => s.cart);
  const logoPrice = useLiveLogoPrice(
    open &&
      cart.some(
        (line) => line.kind === "item" && line.slug === "logo-studio-3d",
      ),
  );
  const unknownLogoPrice =
    cart.some(
      (line) => line.kind === "item" && line.slug === "logo-studio-3d",
    ) && logoPrice === null;
  const account = useProduseAccount(open);
  const { replace: replaceAccountCart } = useAccountCart();
  const previousSelection = useRef<AccountCartItem[] | null>(null);
  const [paying, setPaying] = useState(false);
  const [payNotice, setPayNotice] = useState<string | null>(null);
  const [providers, setProviders] = useState<
    BillingAccount["providers"] | null
  >(null);
  const plans = useLivePlans();
  const planById = useMemo(
    () => new Map(plans.map((plan) => [plan.id, plan])),
    [plans],
  );

  const unavailablePlan = cart.some(line=>line.kind==="plan" && !planById.get(line.plan)?.payable);

  useEffect(() => {
    const lines: AccountCartItem[] = cart.map((line) => {
      if (line.kind === "plan") {
        const plan = planById.get(line.plan);
        return {
          id: `partnership-${line.plan}`,
          source: "products",
          sku: `partnership-${line.plan}`,
          type: "partnership",
          name: plan?.name ?? line.plan,
          period: "annual",
        };
      }
      const item = ITEM_BY_SLUG.get(line.slug);
      return {
        id: `product-${line.slug}`,
        source: "products",
        sku: `product-${line.slug}`,
        type: "product",
        name: item?.name[lang] ?? line.slug,
        productSlug: line.slug,
      };
    });
    const previous = previousSelection.current;
    previousSelection.current = lines;
    // Do not resurrect old browser selections on mount. Only deliberate changes
    // in this visit enter the native cart, including pending guest changes.
    if (!previous) return;
    // The public drawer owns its selection, not every product in the account.
    const same = (a: AccountCartItem, b: AccountCartItem) =>
      a.type === b.type &&
      (a.productSlug ? a.productSlug === b.productSlug : a.sku === b.sku);
    const removed = previous.filter(
      (old) => !lines.some((line) => same(old, line)),
    );
    const added = lines.filter(
      (line) => !previous.some((old) => same(old, line)),
    );
    if (!added.length && !removed.length) return;
    replaceAccountCart((current) => {
      const kept = current.filter(
        (item) => !removed.some((old) => same(item, old)),
      );
      const additions = added.filter(
        (line) => !kept.some((item) => same(item, line)),
      );
      return [...kept, ...additions];
    });
  }, [cart, lang, planById, replaceAccountCart]);

  useEffect(() => {
    if (!open || account.signedIn !== true) {
      setProviders(null);
      return;
    }
    let active = true;
    void billingApi
      .account()
      .then((result) => {
        if (active) setProviders(result.providers);
      })
      .catch(() => {
        if (active) setProviders(null);
      });
    return () => {
      active = false;
    };
  }, [account.signedIn, open]);

  /**
   * Plata pornește de la prima linie din coș: Worker-ul creează o comandă pe
   * produs sau pe parteneriat. Fără cont nu există comandă, deci trimitem
   * întâi la autentificare; fără chei Stripe comanda rămâne înregistrată.
   */
  const pay = async (provider: "revolut" | "stripe") => {
    const first = cart[0];
    if (!first) return;
    if (account.signedIn === false) {
      setPayNotice(
        ro
          ? "Intră în cont ca să finalizezi plata — durează un minut."
          : "Sign in to complete the payment — it takes a minute.",
      );
      window.setTimeout(() => {
        window.location.href = "/autentificare";
      }, 1200);
      return;
    }
    setPaying(true);
    setPayNotice(null);
    try {
      const result = await account.checkout(
        first.kind === "plan"
          ? { kind: "plan", id: first.plan, provider, savePaymentMethod: true }
          : { kind: "item", id: first.slug, provider, savePaymentMethod: true },
      );
      if (result.ok && result.url) {
        window.location.href = result.url;
        return;
      }
      if (result.code === "provider_unconfigured") {
        setPayNotice(
          ro
            ? "Comanda a fost înregistrată, dar procesatorul ales nu este încă activ. Poți folosi celălalt procesator sau solicita o proformă."
            : "Your order is recorded, but the selected provider is not active yet. Use the other provider or request a proforma.",
        );
        return;
      }
      setPayNotice(
        ro
          ? "Nu am putut deschide plata. Încearcă pe WhatsApp, mai jos."
          : "We could not open the payment. Try WhatsApp below.",
      );
    } finally {
      setPaying(false);
    }
  };

  const lines = useMemo(
    () =>
      cart.map((line, index) => {
        if (line.kind === "plan") {
          const plan = planById.get(line.plan);
          return {
            index,
            name: plan?.name ?? line.plan,
            detail: ro ? "parteneriat anual" : "annual partnership",
            ron: plan?.priceRon ?? 0,
            eur: plan?.priceEur ?? 0,
          };
        }
        const item = ITEM_BY_SLUG.get(line.slug);
        return {
          index,
          name: item?.name[lang] ?? line.slug,
          detail: ro ? "licență pe viață" : "lifetime licence",
          ron:
            line.slug === "logo-studio-3d"
              ? (logoPrice || 0) / 100
              : (item?.priceRon ?? 0),
          eur:
            line.slug === "logo-studio-3d"
              ? 0
              : item?.priceRon
                ? EUR_FOR_RON[item.priceRon]
                : 0,
        };
      }),
    [cart, lang, ro, planById, logoPrice],
  );

  const totalRon = lines.reduce((sum, line) => sum + line.ron, 0);
  const totalEur = lines.reduce((sum, line) => sum + line.eur, 0);

  const whatsapp = `https://wa.me/40734605055?text=${encodeURIComponent(
    (ro
      ? "Salut! Vreau să comand din Produse Avyron:\n"
      : "Hi! I'd like to order from Avyron Products:\n") +
      lines
        .map(
          (l) =>
            `• ${l.name} — ${unknownLogoPrice && cart[l.index]?.kind === "item" && (cart[l.index] as { slug: string }).slug === "logo-studio-3d" ? "preț de verificat" : `${l.ron} lei`}`,
        )
        .join("\n") +
      `\n${ro ? "Total" : "Total"}: ${unknownLogoPrice ? "preț de verificat" : `${totalRon} lei`}`,
  )}`;

  return (
    <>
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className="pa-glass fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-foreground shadow-lg transition hover:-translate-y-0.5"
        aria-label={ro ? `Coș (${cart.length})` : `Cart (${cart.length})`}
      >
        <ShoppingCart className="size-4" aria-hidden />
        {cart.length > 0 && (
          <span className="pa-mono tabular-nums">{cart.length}</span>
        )}
        <span className="hidden sm:inline">{ro ? "Coș" : "Cart"}</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm"
          onClick={() => onOpenChange(false)}
        >
          <aside
            className="pa-glass absolute bottom-0 right-0 top-0 w-full max-w-sm overflow-y-auto p-5"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={ro ? "Coș" : "Cart"}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-foreground">
                {ro ? "Coșul tău" : "Your cart"}
              </h2>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label={ro ? "Închide" : "Close"}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-foreground/10"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {lines.length === 0 ? (
              <p className="mt-6 text-sm text-muted-foreground">
                {ro
                  ? "Coșul e gol. Adaugă un parteneriat sau un produs premium și îl găsești aici."
                  : "Your cart is empty. Add a partnership or a premium product and it shows up here."}
              </p>
            ) : (
              <>
                <ul className="mt-4 grid list-none gap-2 p-0">
                  {lines.map((line) => (
                    <li
                      key={`${line.name}-${line.index}`}
                      className="flex items-start gap-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground">
                          {line.name}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {line.detail}
                        </p>
                      </div>
                      <p className="pa-mono whitespace-nowrap text-sm tabular-nums text-foreground">
                        {unknownLogoPrice &&
                        cart[line.index]?.kind === "item" &&
                        (cart[line.index] as { slug: string }).slug ===
                          "logo-studio-3d"
                          ? ro
                            ? "Preț indisponibil"
                            : "Price unavailable"
                          : `${line.ron} lei`}
                      </p>
                      <button
                        type="button"
                        onClick={() => store.removeFromCart(line.index)}
                        aria-label={ro ? "Scoate din coș" : "Remove"}
                        className="rounded-lg p-1 text-muted-foreground hover:text-red-300"
                      >
                        <Trash2 className="size-3.5" aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex items-center justify-between border-t border-foreground/10 pt-3">
                  <span className="text-sm text-muted-foreground">
                    {ro ? "Total" : "Total"}
                  </span>
                  <span className="pa-mono text-base font-semibold tabular-nums text-foreground">
                    {unknownLogoPrice
                      ? ro
                        ? "Prețul se verifică la checkout"
                        : "Price verified at checkout"
                      : `${totalRon} lei`}
                    {!unknownLogoPrice &&
                      !cart.some(
                        (line) =>
                          line.kind === "item" &&
                          line.slug === "logo-studio-3d",
                      ) &&
                      ` · ${totalEur} €`}
                  </span>
                </div>

                {cart.length>0&&<button className="mt-3 w-full rounded-full bg-brand px-4 py-3 font-semibold text-white" onClick={()=>{
                  const selection=previousSelection.current||[];
                  replaceAccountCart(current=>[...current,...selection.filter(line=>!current.some(old=>line.productSlug?old.productSlug===line.productSlug:old.sku===line.sku))].slice(0,20));
                  onOpenChange(false);navigate("/checkout");
                }}>{ro?"Verifică toate articolele în checkout":"Review all items in checkout"}</button>}
                {open && account.signedIn===false && cart.filter(line=>line.kind==="item").map(line=>line.kind==="item" && <GuestDigitalPurchase key={line.slug} item={line.slug} lang={lang}/>)}
                {unavailablePlan && <p role="status">{ro ? "Planul selectat este momentan indisponibil pentru achiziție." : "The selected plan is currently unavailable for purchase."}</p>}
                {account.signedIn !== true ? (
                  <button
                    type="button"
                    onClick={() => void pay("revolut")}
                    disabled={paying || unavailablePlan || unknownLogoPrice || cart.length === 0}
                    className="mt-3 w-full rounded-full bg-gradient-to-br from-brand to-brand-2 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-55"
                    data-ripple
                  >
                    {ro ? "Continuă în cont" : "Continue in your account"}
                  </button>
                ) : (
                  <>
                    {providers?.revolut.enabled && (
                      <button
                        type="button"
                        onClick={() => void pay("revolut")}
                        disabled={
                          paying || unavailablePlan || unknownLogoPrice || cart.length === 0
                        }
                        className="mt-3 w-full rounded-full bg-gradient-to-br from-brand to-brand-2 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-55"
                        data-ripple
                      >
                        {paying
                          ? ro
                            ? "Se pregătește plata…"
                            : "Preparing payment…"
                          : ro
                            ? "Continuă cu plata online"
                            : "Continue with online payment"}
                      </button>
                    )}
                    {providers?.stripe.enabled && (
                      <button
                        type="button"
                        onClick={() => void pay("stripe")}
                        disabled={
                          paying || unavailablePlan || unknownLogoPrice || cart.length === 0
                        }
                        className="mt-2 w-full rounded-full border border-foreground/15 px-4 py-2.5 text-sm font-semibold text-foreground disabled:opacity-55"
                      >
                        {ro ? "Plătește cu cardul" : "Pay by card"}
                      </button>
                    )}
                    {providers &&
                      !providers.revolut.enabled &&
                      !providers.stripe.enabled && (
                        <p className="mt-3 rounded-xl border border-foreground/10 bg-foreground/[0.03] px-3 py-2 text-[11.5px] text-foreground/75">
                          {ro
                            ? "Plata online nu este disponibilă pentru această comandă. Poți solicita oferta sau proforma pe WhatsApp."
                            : "Online payment is not available for this order. You can request a quote or pro forma on WhatsApp."}
                        </p>
                      )}
                  </>
                )}
                {payNotice && (
                  <p
                    className="mt-2 rounded-xl border border-brand/25 bg-brand/[0.07] px-3 py-2 text-[11.5px] text-foreground"
                    role="status"
                  >
                    {payNotice}
                  </p>
                )}
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 block w-full rounded-full border border-foreground/15 px-4 py-2.5 text-center text-sm font-semibold text-foreground"
                  data-ripple
                >
                  {ro ? "Comandă pe WhatsApp" : "Order on WhatsApp"}
                </a>
                <button
                  type="button"
                  onClick={() => store.clearCart()}
                  className="mt-2 w-full text-center text-[11px] text-muted-foreground underline underline-offset-4"
                >
                  {ro ? "Golește coșul" : "Empty the cart"}
                </button>
                <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground/80">
                  {ro
                    ? "Dacă plata online este disponibilă, procesatorul activ apare numai după autentificare. Factura se emite după confirmarea încasării; firmele pot solicita și proformă."
                    : "When online payment is available, the active processor appears only after sign-in. The invoice is issued after payment confirmation; companies can also request a pro forma."}
                </p>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
