import {defaultCheckoutPage,type CheckoutPageSettings} from "@/shared/checkoutOperations";
import {apiUrl} from "@/lib/apiBase";
import StudioPayment from "@/features/checkout/StudioPayment";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowUpRight,
  LockKeyhole,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useAccountCart } from "@/hooks/useAccountCart";
import { useAuth } from "@/hooks/useAuth";
import { COMMERCE_CATALOG } from "@/data/commerceCatalog";
import { cartDisplayItem, type Catalog } from "@/lib/clientCommerce";
import { type AccountCartItem } from "@/lib/accountCart";
import { billingApi, type BillingAccount } from "@/lib/billingApi";
import {
  countCheckoutInteraction,
  checkoutHeaders,
  checkoutRequest,
  type Contact,
} from "@/features/checkout/api";
import Invoice from "@/features/checkout/Invoice";
import Review from "@/features/checkout/Review";
import "./checkout.css";

type Choice = {
  key: string;
  name: string;
  sku: string;
  type: AccountCartItem["type"];
  serviceKey?: string;
  productSlug?: string;
};
const emptyContact: Contact = { name: "", email: "", address: "", taxId: "" };
function Cart({
  guest,
  email,
  accountName,
  recommendations,
}: {
  guest: boolean;
  email: string;
  accountName: string;
  recommendations:boolean;
}) {
  const cart = useAccountCart(),
    navigate = useNavigate();
  const [catalog, setCatalog] = useState<Catalog>(),
    [revision, reload] = useState(0),
    [choice, setChoice] = useState(""),
    [error, setError] = useState("");
  const [contact, setContact] = useState<Contact | null>(null),
    [billing, setBilling] = useState<BillingAccount>();

  useEffect(() => {
    let active = true;
    setError("");
    checkoutRequest<Catalog>(guest, "/catalog")
      .then((c) => {
        if (active) setCatalog(c);
      })
      .catch(() => {
        if (active)
          setError("Catalogul nu poate fi încărcat. Încearcă din nou.");
      });
    return () => {
      active = false;
    };
  }, [guest, revision]);
  useEffect(() => {
    let active = true;
    if (!guest) {
      billingApi
        .account()
        .then((v) => {
          if (active) setBilling(v);
        })
        .catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [guest, revision]);
  const choices = useMemo<Choice[]>(
    () =>
      !catalog
        ? []
        : [
            ...catalog.services.map((i) => ({
              key: "s:" + i.key,
              name: i.name,
              sku: i.sku || "custom-request",
              type: "service" as const,
              serviceKey: i.key,
            })),
            ...catalog.products.map((i) => ({
              key: "p:" + i.key,
              name: i.name,
              sku: i.sku || "custom-request",
              type: "product" as const,
              productSlug: i.key,
            })),
            ...[
              ...COMMERCE_CATALOG.filter((i) => i.type === "package"),
              ...(catalog.subscriptions || []),
            ].map((i) => ({
              key: i.sku,
              name: i.name,
              sku: i.sku,
              type: i.type,
            })),
          ],
    [catalog],
  );
  const display = cart.items.map((i) =>
    catalog ? cartDisplayItem(i, catalog) : i,
  );
  const selected = (c: Choice) =>
    display.some((i) =>
      c.serviceKey
        ? i.serviceKey === c.serviceKey
        : c.productSlug
          ? i.productSlug === c.productSlug
          : i.sku === c.sku,
    );
  const available = choices.filter((i) => !selected(i));
  const context = display
    .map((i) => [i.sku, i.name, i.serviceKey].join(" "))
    .join(" ");
  const recommended = /website|prezentare/i.test(context)
    ? ["sub-site-plus", "s:blog-profesional", "seo-opt-5-15"]
    : /magazin|shop/i.test(context)
      ? ["sub-shop-plus", "seo-opt-5-15"]
      : /blog/i.test(context)
        ? ["sub-blog-plus", "sub-seo-essential"]
        : [];
  const change = (id: string, v: Partial<AccountCartItem>) =>
    cart.replace((old) => old.map((i) => (i.id === id ? { ...i, ...v } : i)));
  const remove = (id: string) =>
    cart.replace((old) => old.filter((i) => i.id !== id));
  function add(c: Choice) {
    if (selected(c) || display.length >= 20) return;
    cart.replace((old) => [
      ...old,
      {
        id: crypto.randomUUID(),
        source: "dashboard",
        sku: c.sku,
        name: c.name,
        type: c.type,
        serviceKey: c.serviceKey,
        productSlug: c.productSlug,
        ...(c.type === "subscription" ? { period: "monthly" as const } : {}),
      },
    ]);
    countCheckoutInteraction("cta_click");
    setChoice("");
  }
  const recipient =
    contact ||
    (guest
      ? emptyContact
      : {
          name: billing?.profile?.legal_name || accountName,
          email: billing?.profile?.invoice_email || email,
          address: billing?.profile?.address || "",
          taxId: billing?.profile?.tax_id || "",
        });
  const ready =
    !!catalog &&
    !cart.loading &&
    recipient.name.trim().length >= 2 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient.email.trim());
  const regular = display.filter(
      (i) => i.type !== "subscription" && i.type !== "partnership",
    ),
    recurring = display.filter((i) => i.type === "subscription");
  function created(id: string, items: AccountCartItem[]) {
    countCheckoutInteraction("view_configurator");
    if (guest)
      sessionStorage.setItem(
        "avy.order." + id,
        checkoutHeaders()["X-Checkout-Token"],
      );
    const ids = new Set(items.map((i) => i.id));
    cart.replace((old) => old.filter((i) => !ids.has(i.id)));
    navigate("/checkout?order=" + encodeURIComponent(id));
  }
  return (
    <div className="ck-layout">
      <div className="ck-stack">
        <section className="ck-panel">
          <h2>
            <ShoppingBag /> Coșul tău <span>{display.length}</span>
          </h2>
          {cart.loading ? (
            <p role="status">Se încarcă selecția…</p>
          ) : (
            !display.length && (
              <p>
                Alege primul serviciu sau produs pentru a vedea detaliile și
                prețul.
              </p>
            )
          )}
          {cart.error && (
            <p role="status">
              {cart.error}{" "}
              <button className="ck-link" onClick={() => void cart.retry()}>
                Reîncearcă
              </button>
            </p>
          )}
          {display.map((i) => {
            return (
              <article className="ck-item" key={i.id}>
                <div className="ck-row">
                  <div>
                    <small>
                      {i.type === "subscription"
                        ? "Abonament"
                        : i.type === "product"
                          ? "Produs digital"
                          : "Serviciu AVYRON"}
                    </small>
                    <h3>{i.name}</h3>
                  </div>
                  <button
                    aria-label={"Elimină " + i.name}
                    onClick={() => remove(i.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
                {i.type === "partnership" ? (
                  <p>
                    {guest ? (
                      <Link to="/auth" state={{ from: "/checkout" }}>
                        Conectează-te pentru a activa accesul în cont →
                      </Link>
                    ) : (
                      "Acces în cont pentru 12 luni, cu plată unică."
                    )}
                  </p>
                ) : (
                  <>
                    {i.type === "subscription" && (
                      <label>
                        Perioada de facturare
                        <select
                          value={i.period || "monthly"}
                          onChange={(e) =>
                            change(i.id, {
                              period: e.target.value as "annual" | "monthly",
                            })
                          }
                        >
                          <option value="monthly">Lunar</option>
                          <option value="annual">Anual</option>
                        </select>
                      </label>
                    )}
                    <details>
                      <summary>Detalii și cerințe</summary>
                      <label>
                        Observații pentru echipă
                        <textarea
                          value={i.notes || ""}
                          maxLength={1000}
                          onChange={(e) =>
                            change(i.id, { notes: e.target.value })
                          }
                        />
                      </label>
                    </details>
                  </>
                )}
              </article>
            );
          })}
          <form
            className="ck-picker"
            onSubmit={(e) => {
              e.preventDefault();
              const c = available.find((i) => i.key === choice);
              if (c) add(c);
            }}
          >
            <label>
              Adaugă din catalog
              <select
                value={choice}
                onChange={(e) => setChoice(e.target.value)}
              >
                <option value="">Alege un serviciu sau produs</option>
                {available.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              aria-label="Adaugă articolul selectat"
              disabled={!choice || display.length >= 20}
            >
              <Plus />
            </button>
          </form>
          {recommendations && recommended.some((k) => available.some((c) => c.key === k)) && (
            <div className="ck-suggest">
              <h3>Completează proiectul</h3>
              {recommended.map((k) => {
                const c = available.find((v) => v.key === k);
                return (
                  c && (
                    <button
                      key={k}
                      onClick={() => add(c)}
                      disabled={display.length >= 20}
                    >
                      {c.name}
                      <Plus size={14} />
                    </button>
                  )
                );
              })}
            </div>
          )}
        </section>
        {!!display.length && (
          <section className="ck-panel">
            <h2>Date de facturare</h2>
            {
              <div className="ck-fields">
                {(
                  [
                    ["name", "Nume sau denumirea firmei", "organization"],
                    ["email", "E-mail pentru confirmare", "email"],
                    [
                      "address",
                      "Adresă de facturare (opțional)",
                      "street-address",
                    ],
                    ["taxId", "Cod fiscal (pentru firme)", "off"],
                  ] as const
                ).map(([field, label, auto]) => (
                  <label key={field}>
                    {label}
                    <input
                      type={field === "email" ? "email" : "text"}
                      autoComplete={auto}
                      maxLength={
                        field === "taxId"
                          ? 40
                          : field === "address"
                            ? 300
                            : field === "name"
                              ? 160
                              : 254
                      }
                      required={field === "name" || field === "email"}
                      value={recipient[field]}
                      onChange={(e) =>
                        setContact({ ...recipient, [field]: e.target.value })
                      }
                    />
                  </label>
                ))}
              </div>
            }
            {!guest && (
              <>
                <Link to="/profil?tab=payments&billingView=settings">
                  Gestionează datele de facturare și cardurile{" "}
                  <ArrowUpRight size={14} />
                </Link>
              </>
            )}
          </section>
        )}
        {error && (
          <p className="ck-panel" role="status">
            {error}{" "}
            <button className="ck-link" onClick={() => reload((v) => v + 1)}>
              Actualizează
            </button>
          </p>
        )}
      </div>
      <aside className="ck-panel ck-summary">
        <small>PREVIZUALIZARE FACTURĂ</small>
        <h2>Sumarul comenzii</h2>
        <p>
          {[recipient.name, recipient.email, recipient.address, recipient.taxId]
            .filter(Boolean)
            .join(" · ") ||
            "Articolele și datele de facturare apar aici pe măsură ce le adaugi."}
        </p>
        {regular.length > 0 && (
          <Invoice
            items={regular}
            guest={guest}
            ready={ready}
            contact={recipient}
            onCreated={created}
          />
        )}
        {!guest &&
          display
            .filter((i) => i.type === "partnership")
            .map((i) => (
              <Invoice
                key={i.id}
                items={[i]}
                guest={false}
                ready={ready}
                contact={recipient}
                onCreated={created}
              />
            ))}
        {recurring.map((i) => (
          <Invoice
            key={i.id + ":" + i.period}
            items={[i]}
            guest={guest}
            ready={ready}
            contact={recipient}
            onCreated={created}
          />
        ))}
        {!display.length && (
          <div className="ck-total">
            Total <strong>0 lei</strong>
          </div>
        )}
        {regular.length > 0 && recurring.length > 0 && (
          <p>
            Confirmi separat plata unică și abonamentul. Restul selecției rămâne
            în coș.
          </p>
        )}
        <div className="ck-assurance">
          <LockKeyhole size={17} /> Cardul este procesat prin Stripe. Factura
          fiscală este disponibilă după emitere.
        </div>
      </aside>
    </div>
  );
}
export default function Checkout() {
  const { user, loading } = useAuth(),
    [params] = useSearchParams(),
    id = params.get("order") || "";
  const [page,setPage]=useState<CheckoutPageSettings>(defaultCheckoutPage);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(apiUrl("/api/public/checkout-page"),{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"}).then(r=>r.ok?r.json():null).then(v=>{
      if(v&&typeof v==="object"&&"title" in v&&typeof v.title==="string"&&"intro" in v&&typeof v.intro==="string"&&"recommendations" in v&&typeof v.recommendations==="boolean")setPage({title:v.title,intro:v.intro,recommendations:v.recommendations});
    }).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  const [access, setAccess] = useState({ id: "", receipt: "", token: "" });
  useEffect(() => {
    if (!id) {
      setAccess({ id: "", receipt: "", token: "" });
      return;
    }
    const params = new URLSearchParams(location.hash.slice(1));
    for (const [field, prefix] of [
      ["offer", "avy.order."],
      ["receipt", "avy.receipt."],
    ]) {
      const value = params.get(field);
      if (value && /^[a-f0-9]{64}$/.test(value))
        sessionStorage.setItem(prefix + id, value);
    }
    if (location.hash)
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
    setAccess({
      id,
      receipt: sessionStorage.getItem("avy.receipt." + id) || "",
      token: sessionStorage.getItem("avy.order." + id) || "",
    });
  }, [id]);
  useEffect(() => {
    countCheckoutInteraction("page_view");
    document.title = "Checkout · AVYRON";
    const meta = document.querySelector('meta[name="robots"]');
    const previous = meta?.getAttribute("content");
    meta?.setAttribute("content", "noindex, nofollow");
    return () => {
      if (previous) meta?.setAttribute("content", previous);
    };
  }, []);
  return (
    <main className="ck">
      <header className="ck-nav">
        <Link to="/" aria-label="AVYRON · pagina principală">
          AVYRON
        </Link>
        <span>
          <LockKeyhole size={14} /> Checkout securizat
        </span>
        <Link
          to={user ? "/profil" : "/auth"}
          state={{
            from: "/checkout" + (id ? "?order=" + encodeURIComponent(id) : ""),
          }}
        >
          {user ? "Contul meu" : "Autentificare"} ↗
        </Link>
      </header>
      <div className="ck-hero">
        <picture>
          <source
            media="(max-width:600px)"
            srcSet="/images/website-presentation/atelier-mobile-480.webp 480w, /images/website-presentation/atelier-mobile-840.webp 840w"
            sizes="100vw"
          />
          <img
            src="/images/website-presentation/atelier-1024.webp"
            srcSet="/images/website-presentation/atelier-1024.webp 1024w, /images/website-presentation/atelier-1920.webp 1920w, /images/website-presentation/atelier-3840.webp 3840w"
            sizes="100vw"
            alt=""
            fetchPriority="high"
          />
        </picture>
        <div>
          <h1>{id ? "Comanda ta" : page.title}</h1>
          <p>
            {id
              ? "Verifică detaliile, plata și livrarea."
              : page.intro}
          </p>
        </div>
      </div>
      <div className="ck-content">
        {!id&&<StudioPayment/>}
        {loading || (id && access.id !== id) ? (
          <p role="status">Se pregătește coșul…</p>
        ) : id ? (
          <Review
            key={id}
            id={id}
            guest={!user || !!access.token}
            token={access.token}
            receipt={access.receipt}
          />
        ) : (
          <Cart
            key={user?.id || "guest"}
            guest={!user}
            email={user?.email || ""}
            accountName={user?.display_name || ""}
            recommendations={page.recommendations}
          />
        )}
      </div>
      <footer>
        <Link to="/termeni">Termeni și condiții</Link>
        <Link to="/gdpr">Confidențialitate</Link>
        <a href="mailto:contact@avyron.ro">contact@avyron.ro</a>
      </footer>
    </main>
  );
}
