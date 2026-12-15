import GuestDigitalPurchase from "@/components/GuestDigitalPurchase";
import ServiceContentProvider from "@/components/services/ServiceContentProvider";
import logo from "@/assets/avyron-logo.webp";
import ServiceCinematicIntro from "@/components/services/ServiceCinematicIntro";
import ServiceReviews from "@/components/services/ServiceReviews";
import PresentationTechnologyRail from "@/components/services/PresentationTechnologyRail";
import ContactBar from "@/components/site/ContactBar";
import "./presentation-website.css";
import CurrencySwitch from "@/components/site/CurrencySwitch";
import Footer from "@/components/site/Footer";
import LangSwitch from "@/components/site/LangSwitch";
import PageBackLink from "@/components/site/PageBackLink";
import PaymentMethods from "@/components/site/PaymentMethods";
import PortfolioCarousel from "@/components/site/PortfolioCarousel";
import QuickNav,{ type QuickNavItem } from "@/components/site/QuickNav";
import Reveal from "@/components/site/Reveal";
import PlanTeaser from "@/components/site/subscriptions/PlanTeaser";
import ThemeToggle from "@/components/site/ThemeToggle";
import { SERVICE_INLINE_GENERIC } from '@/data/managedServiceCopy/inline-generic';
import { isServiceIntroKey } from "@/data/serviceIntros";
import { getServiceByPath,SERVICES,type IconKey } from "@/data/services";
import { categoryForService } from "@/data/subscriptionPlans";
import { useAuth } from "@/hooks/useAuth";
import { useCurrency } from "@/hooks/useCurrency";
import { useServicePageContent } from '@/hooks/useServicePageContent';
import { useLang } from "@/i18n/LanguageContext";
import { addLocalAccountCartItem,syncLocalAccountCartSource } from "@/lib/accountCart";
import { trackEvent } from "@/lib/analytics";
import { setPageMeta } from "@/lib/seo";
import { getServiceEnquiry, serviceEnquiryHref } from "@/shared/serviceEnquiries";
import ServiceDecisionGuide from "@/components/services/ServiceDecisionGuide";
import NotFound from "@/pages/NotFound";
import {
Accessibility,
ArrowRight,
ArrowUpRight,
BarChart3,
Bug,
Check,
Clock,
Cloud,
Code2,
Cpu,
FlaskConical,
Gauge,
Globe,
HeartHandshake,
MessageCircle,
Palette,
ScanSearch,
Search,
Share2,
Shield,
ShoppingBag,
ShoppingCart,
Smartphone,
Users,
Zap,
} from "lucide-react";
import { useEffect,useState } from "react";
import { Link,useLocation } from "react-router-dom";

const ICONS: Record<IconKey, React.ComponentType<{ className?: string }>> = {
  globe: Globe,
  share: Share2,
  store: ShoppingBag,
  smartphone: Smartphone,
  cpu: Cpu,
  scan: ScanSearch,
  check: Check,
  shield: Shield,
  zap: Zap,
  search: Search,
  gauge: Gauge,
  accessibility: Accessibility,
  chart: BarChart3,
  palette: Palette,
  code: Code2,
  cloud: Cloud,
  users: Users,
  bug: Bug,
  flask: FlaskConical,
  clock: Clock,

};

const technologyDesigns = [
  { key: "design", Icon: Palette },
  { key: "hosting", Icon: Cloud },
  { key: "discovery", Icon: Search },
  { key: "quality", Icon: Shield },
] as const;

const WHATSAPP = "https://wa.me/40734605055?text=";

const ServicePage = () => {
  const { pathname } = useLocation();
  const { lang } = useLang();
  const ro = lang === "ro";
  const { formatFixedPrice } = useCurrency(ro ? "ro-RO" : "en-IE");
  const { user } = useAuth();
  const [addedToCart, setAddedToCart] = useState(false);
  const sourceProduct = getServiceByPath(pathname);
 const serviceInlineCopy=useServicePageContent(sourceProduct?.key || "","inline",SERVICE_INLINE_GENERIC);

  const product = useServicePageContent(sourceProduct?.key || "", "service", sourceProduct);

  useEffect(() => {window.scrollTo(0, 0);}, [pathname]);
  useEffect(() => {
    if (!product) return;

    const c = product.copy[lang];
    const path = product.path[lang];
    // Update the canonical synchronously on SPA redirects. The structured-data
    // helpers can stay deferred, but metadata must never retain the previous
    // route while a service chunk is loading.
    setPageMeta({
      title: c.metaTitle,
      description: c.metaDescription,
      path,
      alternates: { ro: product.path.ro, en: product.path.en },
    });
    void Promise.all([import("@/lib/seo"), import("@/lib/structuredData")]).then(
      ([{ setJsonLd }, { organizationLd, breadcrumbLd, serviceLd, faqPageLd }]) => {
        setJsonLd("ld-organization", organizationLd);
        setJsonLd(
          "ld-service",
          serviceLd({
            name: c.name,
            description: c.metaDescription,
            path,
            priceRon: product.priceRon || undefined,
            priceEur: product.priceEur || undefined,
          }),
        );
        setJsonLd("ld-faq", faqPageLd(c.faq));

        setJsonLd(
          "ld-breadcrumb",
          breadcrumbLd([
            { name: ro ? "Acasă" : "Home", path: ro ? "/" : "/en" },
            {
              name: ro ? "Servicii AVYRON" : "AVYRON Services",
              path: ro ? "/servicii" : "/en/services",
            },
            { name: c.name, path },
          ]),
        );
      },
    );
  }, [product, lang, ro]);

  if (!product) return <NotFound />;

  const c = product.copy[lang];
  const a = product.accent;
  const presentation = product.key === "premium-website";
  const enquiry = getServiceEnquiry(product.key);
  const enquiryHref = enquiry && serviceEnquiryHref(enquiry.key, lang);
  const sectionAccent = presentation ? "presentation-accent-text" : a.text;
  const HeroIcon = ICONS[product.icon];
  // The audit is intentionally available only from the complete services overview,
  // where its protected request flow has the necessary context and anti-spam checks.
  const others = SERVICES.filter((p) => p.key !== product.key && p.key !== "audit");
  const planCategory = categoryForService(product.key);
  const addServiceToCart = () => {
    addLocalAccountCartItem({
      id: `service-${product.key}`,
      serviceKey: product.key,
      source: "services",
      sku: "custom-request",
      type: "service",
      name: c.name,
      notes: ro ? `Cerere pentru serviciul ${c.name}` : `Request for ${c.name}`,
      ...(product.priceRon > 0 ? { price_estimate: product.priceRon * 100, price_currency: "RON" as const } : {}),
    });
    setAddedToCart(true);
    if (user) void syncLocalAccountCartSource("services").catch(() => undefined);
    trackEvent("service_add_to_cart", { product: product.key, signed_in: Boolean(user) });
  };

  const quickNavItems: QuickNavItem[] = [
    { id: "prezentare", label: ro ? "Prezentare" : "Overview", icon: HeroIcon },
    ...(c.audiences ? [{ id: "pentru-cine", label: ro ? "Pentru cine" : "Who it's for", icon: Users }] : []),
    { id: "pachet", label: ro ? "Ce include" : "What's included", icon: ShoppingBag },
    { id: "proces", label: ro ? "Proces" : "Process", icon: Clock },
    ...(product.key === "premium-website" ? [{ id: "portofoliu", label: ro ? "Portofoliu" : "Portfolio", icon: Globe }] : []),
    ...(product.key !== "premium-website" ? [{ id: "faq", label: "FAQ", icon: MessageCircle }] : []),
    ...(planCategory ? [{ id: "abonamente", label: ro ? "Abonamente" : "Plans", icon: HeartHandshake }] : []),
    ...(product.key === "premium-website" ? [{ id: "recenzii", label: ro ? "Recenzii" : "Reviews", icon: MessageCircle }] : []),
    ...(product.key === "premium-website" ? [{ id: "faq", label: "FAQ", icon: MessageCircle }] : []),
    { id: "contact", label: ro ? "Contact" : "Contact", icon: ArrowRight },
  ];

  const faqSection = <section id="faq" className="mt-14 scroll-mt-28">
    <Reveal><h2 className="font-display text-2xl md:text-3xl font-extrabold">{(ro ? serviceInlineCopy.text_48a83c853f46.ro : serviceInlineCopy.text_48a83c853f46.en)}</h2></Reveal>
    <div className="mt-6 space-y-3">{c.faq.map((f, i) => <Reveal key={f.q} delay={i * 50}>
      <details className="group rounded-2xl border border-foreground/10 bg-foreground/[0.03] px-5 py-4 md:backdrop-blur transition-colors hover:border-foreground/20 open:border-foreground/25">
        <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold list-none"><span>{f.q}</span><span aria-hidden className={`shrink-0 grid place-items-center size-6 rounded-full border border-foreground/15 transition-transform duration-300 group-open:rotate-90 ${a.text}`}><ArrowRight className="size-3.5" /></span></summary>
        <p className="mt-3 text-sm text-foreground/70 leading-relaxed">{f.a}</p>
      </details>
    </Reveal>)}</div>
  </section>;

  const relatedSection = <section className="mt-16">
    <Reveal><h2 className="text-center font-display text-xl font-extrabold md:text-2xl">{(ro ? serviceInlineCopy.text_d993123bfb95.ro : serviceInlineCopy.text_d993123bfb95.en)}</h2></Reveal>
    <div data-testid="related-product-list" className="mt-5 grid gap-2 sm:grid-cols-2">
      {others.map((p, i) => {
        const Icon = ICONS[p.icon];
        const oc = p.copy[lang];
        return <Reveal key={p.key} delay={i * 50}><Link to={p.path[lang]} className="group grid min-h-16 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-foreground/10 bg-foreground/[0.03] px-3 py-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-foreground/25 hover:bg-foreground/[0.06]">
          <div className={`grid size-9 place-items-center rounded-lg bg-gradient-to-br ${p.accent.from} ${p.accent.to} text-white`}><Icon className="size-4.5" aria-hidden /></div>
          <div className="min-w-0 text-left"><h3 className="truncate font-display text-sm font-bold">{oc.name}</h3><p className={`mt-0.5 truncate text-[11px] ${presentation ? "text-foreground/75" : "text-foreground/55"}`}>{oc.tagline}</p></div>
          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${presentation ? sectionAccent : p.accent.text}`}><span className="hidden min-[370px]:inline">{(ro ? serviceInlineCopy.text_757b697da745.ro : serviceInlineCopy.text_757b697da745.en)}</span><ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" aria-hidden /></span>
        </Link></Reveal>;
      })}
    </div>
  </section>;


  return (
    <main className={`relative min-h-screen overflow-x-clip bg-background text-foreground ${presentation ? "presentation-website" : ""}`}>
      {isServiceIntroKey(product.key) && <ServiceCinematicIntro service={product.key} />}
      <QuickNav items={quickNavItems} />
      {/* Ambient background */}
      {!presentation && <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className={`absolute -top-40 left-1/2 -translate-x-1/2 size-[42rem] rounded-full blur-3xl opacity-40 ${a.glow}`} />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse at top, black 30%, transparent 75%)",
          }}
        />
      </div>}

      <div className="relative mx-auto max-w-5xl px-4 pt-6 sm:pt-8 pb-24">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          <PageBackLink
            to={ro ? "/servicii" : "/en/services"}
            label={ro ? "Înapoi" : "Back"}
            title={ro ? "Înapoi la servicii" : "Back to services"}
          />
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-foreground/[0.04] px-2 py-1 backdrop-blur">
              <LangSwitch />
              <span aria-hidden className="w-px h-3 bg-foreground/15" />
              <ThemeToggle />
            </div>
            <a
              href={ro ? "/#hero" : "/en#hero"}
              aria-label={ro ? "AVYRON — Acasă" : "AVYRON — Home"}
              className="flex items-center gap-2 rounded-full px-1.5 py-1 hover:bg-foreground/5 transition-colors"
            >
              <img src={logo} alt="Avyron" width={32} height={32} className="size-7 sm:size-8 rounded-md ring-1 ring-foreground/15" />
              <span className="font-display tracking-[0.2em] text-xs sm:text-sm">AVYRON</span>
            </a>
          </div>
        </div>


        {/* Hero */}
        <section id="prezentare" className={`mt-8 scroll-mt-28 sm:mt-10 ${presentation ? "presentation-hero" : "text-center"}`}>
          {presentation && <picture className="presentation-hero-scene" aria-hidden="true">
            <source media="(max-width: 700px)" srcSet="/images/website-presentation/atelier-mobile-480.webp 480w, /images/website-presentation/atelier-mobile-840.webp 840w" sizes="100vw" />
            <img src="/images/website-presentation/atelier-1920.webp"
              srcSet="/images/website-presentation/atelier-1024.webp 1024w, /images/website-presentation/atelier-1920.webp 1920w, /images/website-presentation/atelier-3840.webp 3840w"
              sizes="100vw" width={1920} height={960} fetchPriority="high" alt="" />
          </picture>}
          <div className={presentation ? "presentation-hero-copy" : undefined}>
          {!presentation && <div className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.25em] ${a.chipBg} ${a.chipText}`}>
            <HeroIcon className="size-3.5" aria-hidden />
            {c.kicker}
          </div>}
          <h1 className="mt-5 font-display text-3xl sm:text-4xl md:text-5xl font-extrabold leading-[1.08] tracking-tight">
            <span className={`bg-gradient-to-r ${a.from} ${a.to} bg-clip-text text-transparent`}>
              {c.heroTitle}
            </span>
          </h1>
          <p className="mt-2 text-xs uppercase tracking-[0.25em] text-foreground/50">{c.subtitle}</p>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-foreground/75 md:text-lg">{c.heroLead}</p>

          <div data-testid="product-hero-actions" className="mx-auto mt-7 grid w-full max-w-lg grid-cols-2 gap-2 sm:gap-3">
            <a
              href={`${WHATSAPP}${encodeURIComponent(c.whatsapp)}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent("contact_click", { method: "whatsapp", location: "product_hero", product: product.key })}
              className={`group inline-flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r ${a.from} ${a.to} px-2.5 py-2.5 text-center text-xs font-bold leading-tight text-white shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40 sm:rounded-full sm:px-5 sm:text-sm`}
            >
              {c.ctaButton}
              <ArrowRight className="size-3.5 shrink-0 transition-transform duration-300 group-hover:translate-x-1 sm:size-4" aria-hidden />
            </a>
            <Link
              to={enquiryHref ?? (ro ? "/servicii#cta" : "/en/services#cta")}
              onClick={enquiryHref ? () => trackEvent("contact_click", { method: "contact_form", location: "product_hero", product: product.key }) : undefined}
              className="inline-flex min-h-12 min-w-0 items-center justify-center rounded-2xl border border-foreground/20 bg-foreground/[0.05] px-2.5 py-2.5 text-center text-xs font-semibold leading-tight transition-colors hover:bg-foreground/[0.1] sm:rounded-full sm:px-5 sm:text-sm"
            >
              {(ro ? serviceInlineCopy.text_b16a46159d55.ro : serviceInlineCopy.text_b16a46159d55.en)}
            </Link>
            {addedToCart ? (
              <Link
                to="/checkout"
                className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 text-sm font-semibold text-emerald-600 transition-colors hover:bg-emerald-400/15 dark:text-emerald-300"
              >
                <ShoppingCart className="size-4" aria-hidden />
                {ro ? "Continuă la coș" : "Continue to checkout"}
              </Link>
            ) : (
              <button
                type="button"
                onClick={addServiceToCart}
                className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-foreground/15 bg-foreground/[0.035] px-4 text-sm font-semibold transition-colors hover:border-foreground/30 hover:bg-foreground/[0.07]"
              >
                <ShoppingCart className="size-4" aria-hidden />
                {(ro ? serviceInlineCopy.text_1bcbe7ffecee.ro : serviceInlineCopy.text_1bcbe7ffecee.en)}
              </button>
            )}
          </div>

          <dl data-testid="product-hero-facts" className="mx-auto mt-7 grid w-full max-w-xl grid-cols-3 gap-1.5 sm:gap-2">
            <div className={`flex min-w-0 flex-col items-center justify-center rounded-xl border px-1.5 py-2.5 text-center ${a.chipBg} ${a.chipText}`}>
              <dt className="text-[8px] font-semibold uppercase tracking-[0.12em] opacity-70 sm:text-[9px]">
                {(ro ? serviceInlineCopy.text_f3c081d88d28.ro : serviceInlineCopy.text_f3c081d88d28.en)}
              </dt>
              <dd className="mt-0.5 text-[10px] font-bold leading-tight sm:text-xs">
                {product.priceRon > 0 ? `${(ro ? serviceInlineCopy.text_d9e6b8bc2f02.ro : serviceInlineCopy.text_d9e6b8bc2f02.en)} ${formatFixedPrice(product.priceRon, product.priceEur)}` : (ro ? serviceInlineCopy.text_bdef36ada3ae.ro : serviceInlineCopy.text_bdef36ada3ae.en)}
              </dd>
            </div>
            <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-foreground/15 bg-foreground/[0.04] px-1.5 py-2.5 text-center text-foreground/70">
              <dt className="inline-flex items-center gap-1 text-[8px] font-semibold uppercase tracking-[0.12em] sm:text-[9px]">
                <Clock className="size-3 shrink-0" aria-hidden />
                {(ro ? serviceInlineCopy.text_859e040a3ae9.ro : serviceInlineCopy.text_859e040a3ae9.en)}
              </dt>
              <dd className="mt-0.5 text-[10px] font-bold leading-tight sm:text-xs">{product.duration[lang]}</dd>
            </div>
            <div className="flex min-w-0 flex-col items-center justify-center rounded-xl border border-foreground/15 bg-foreground/[0.04] px-1.5 py-2.5 text-center text-foreground/70">
              <dt className="inline-flex items-center gap-1 text-[8px] font-semibold uppercase tracking-[0.12em] sm:text-[9px]">
                <Shield className="size-3 shrink-0" aria-hidden />
                {(ro ? serviceInlineCopy.text_9e0aa5eb7d13.ro : serviceInlineCopy.text_9e0aa5eb7d13.en)}
              </dt>
              <dd className="mt-0.5 text-[10px] font-bold leading-tight sm:text-xs">
                {(ro ? serviceInlineCopy.text_d27a1fa7e879.ro : serviceInlineCopy.text_d27a1fa7e879.en)}
              </dd>
            </div>
          </dl>

          {product.priceRon > 0 && <CurrencySwitch compact fixedPricing showDetails={false} className="mt-4" />}

          {!presentation && c.heroStats && (
            <dl className="mx-auto mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
              {c.heroStats.map((s) => (
                <div
                  key={s.label}
                  className="rounded-2xl border border-foreground/10 bg-foreground/[0.03] px-4 py-3 md:backdrop-blur transition-colors duration-300 hover:border-foreground/25"
                >
                  <dt className="sr-only">{s.label}</dt>
                  <dd>
                    <span className={`block font-display text-xl sm:text-2xl font-extrabold bg-gradient-to-r ${a.from} ${a.to} bg-clip-text text-transparent`}>
                      {s.value}
                    </span>
                    <span className="mt-1 block text-[11px] leading-snug text-foreground/60">
                      {s.label}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
          </div>
        </section>

        <section className={presentation ? "presentation-intro mt-12" : "mt-14 border-t border-foreground/10 pt-10"} aria-labelledby="service-intro-title">
          <h2 id="service-intro-title" className="font-display text-2xl font-extrabold md:text-3xl">{c.tagline}</h2>
          <div className="max-w-3xl space-y-4 text-sm leading-relaxed text-foreground/80 md:text-base">
            {c.intro.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
          </div>
        </section>

        {/* Highlights */}
        <section id="beneficii" className="mt-14 scroll-mt-28">
          <Reveal>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold">
              {(ro ? serviceInlineCopy.text_c09f6c952661.ro : serviceInlineCopy.text_c09f6c952661.en)}
            </h2>
          </Reveal>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            {c.highlights.map((h, i) => {
              const Icon = ICONS[h.icon];
              return (
                <Reveal key={h.title} delay={i * 60} as="article">
                    <div className="group flex h-full flex-col items-center rounded-lg border border-foreground/10 bg-foreground/[0.03] p-4 text-center transition-[transform,border-color,background-color,box-shadow] duration-300 [transform:perspective(850px)_rotateX(0deg)_rotateY(0deg)] hover:border-foreground/25 hover:bg-foreground/[0.06] hover:shadow-lg hover:[transform:perspective(850px)_rotateX(1.5deg)_rotateY(-1.5deg)_translateY(-4px)] active:scale-[0.99] motion-reduce:transform-none md:backdrop-blur">
                     <div className={`size-8 rounded-lg bg-gradient-to-br ${a.from} ${a.to} grid place-items-center text-white transition-transform duration-300 group-hover:scale-110`}>
                      <Icon className="size-4" aria-hidden />
                    </div>
                    <h3 className="mt-3 font-display text-sm font-bold">{h.title}</h3>
                    <p className="mt-1 text-xs text-foreground/70 leading-relaxed">{h.desc}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* Audiences */}
        {c.audiences && (
          <section id="pentru-cine" className="mt-14 scroll-mt-28">
            <Reveal>
              <h2 className="font-display text-2xl md:text-3xl font-extrabold">{c.audiences.title}</h2>
              <p className="mt-3 max-w-2xl text-sm md:text-base text-foreground/70 leading-relaxed">
                {c.audiences.lead}
              </p>
            </Reveal>
            <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {c.audiences.items.map((it, i) => {
                const Icon = ICONS[it.icon];
                return (
                  <Reveal key={it.title} delay={i * 50} as="article">
                     <div className="group flex h-full flex-col items-center rounded-lg border border-foreground/10 bg-foreground/[0.03] p-4 text-center transition-[transform,border-color,background-color,box-shadow] duration-300 [transform:perspective(850px)_rotateX(0deg)_rotateY(0deg)] hover:border-foreground/25 hover:bg-foreground/[0.06] hover:shadow-lg hover:[transform:perspective(850px)_rotateX(1.5deg)_rotateY(-1.5deg)_translateY(-4px)] active:scale-[0.99] motion-reduce:transform-none md:backdrop-blur">
                      <div className={`inline-grid place-items-center size-9 rounded-lg border ${a.chipBg} ${a.chipText} transition-transform duration-300 group-hover:scale-110`}>
                        <Icon className="size-4" aria-hidden />
                      </div>
                      <h3 className="mt-3 font-display font-bold text-sm">{it.title}</h3>
                      <p className="mt-1 text-xs text-foreground/70 leading-relaxed">{it.desc}</p>
                    </div>
                  </Reveal>
                );
              })}
            </div>
          </section>
        )}

        {/* Technology */}
        {c.tech && (
          <section id="tehnologii" className="mt-14 scroll-mt-28">
            <Reveal>
              <h2 className="font-display text-2xl md:text-3xl font-extrabold">{c.tech.title}</h2>
              <p className="mt-3 max-w-2xl text-sm md:text-base text-foreground/70 leading-relaxed">
                {c.tech.lead}
              </p>
            </Reveal>
            <PresentationTechnologyRail ro={ro}>
              {c.tech.groups.map((group, index) => {
                const { key, Icon } = technologyDesigns[index] ?? technologyDesigns[0];
                return (
                  <article key={group.name} data-technology={key} className="presentation-technology-card">
                    <div className="presentation-technology-icon"><Icon size={22} aria-hidden /></div>
                    <h3 className="font-display text-lg font-bold">{group.name}</h3>
                    <ul>
                      {group.items.map(item => (
                        <li key={item}><Check size={15} aria-hidden /><span>{item}</span></li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </PresentationTechnologyRail>
          </section>
        )}

        {/* Deliverables */}
        <section id="pachet" className="mt-14 scroll-mt-28">
          <Reveal>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold">
              {(ro ? serviceInlineCopy.text_ee718e0f6fe0.ro : serviceInlineCopy.text_ee718e0f6fe0.en)}
            </h2>
          </Reveal>
          <Reveal delay={80}>
            <ul className="mt-6 grid sm:grid-cols-2 gap-x-8 gap-y-3 rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-6 md:backdrop-blur">
              {c.deliverables.map((d) => (
                <li key={d} className="flex items-start gap-2.5 text-sm text-foreground/85">
                  <Check className={`size-4 mt-0.5 shrink-0 ${a.text}`} aria-hidden />
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          </Reveal>
        </section>

        {/* Process */}
        <section id="proces" className="mt-14 scroll-mt-28">
          <Reveal>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold">
              {(ro ? serviceInlineCopy.text_f28c5aafd5cb.ro : serviceInlineCopy.text_f28c5aafd5cb.en)}
            </h2>
          </Reveal>
          <ol className="mt-7 relative border-l border-foreground/15 pl-6 space-y-6">
            {c.process.map((step, i) => (
              <Reveal key={step.title} delay={i * 70} as="li">
                <span
                  aria-hidden
                  className={`absolute -left-[9px] mt-1 size-4 rounded-full bg-gradient-to-br ${a.from} ${a.to} ring-4 ring-background`}
                />
                <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-foreground/65">
                  {String(i + 1).padStart(2, "0")}
                </div>
                <h3 className="mt-1 font-display font-bold">{step.title}</h3>
                <p className="mt-1 text-sm text-foreground/70 leading-relaxed max-w-2xl">{step.desc}</p>
              </Reveal>
            ))}
          </ol>
        </section>

        {/* Post-launch advice */}
        {c.advice && (
          <section id="consiliere" className="mt-14 scroll-mt-28">
            <Reveal>
              <h2 className="font-display text-2xl md:text-3xl font-extrabold">{c.advice.title}</h2>
              <p className="mt-3 max-w-2xl text-sm md:text-base text-foreground/70 leading-relaxed">
                {c.advice.lead}
              </p>
            </Reveal>
            <div className="mt-7 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {c.advice.items.map((it, i) => (
                <Reveal key={it.title} delay={i * 50} as="article">
                  <div className="h-full rounded-2xl border border-foreground/10 bg-foreground/[0.03] p-5 md:backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-foreground/25">
                    <div className={`text-[10px] font-mono uppercase tracking-[0.25em] ${sectionAccent}`}>
                      {String(i + 1).padStart(2, "0")}
                    </div>
                    <h3 className="mt-2 font-display font-bold text-sm">{it.title}</h3>
                    <p className="mt-2 text-sm text-foreground/70 leading-relaxed">{it.desc}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>
        )}

        <PortfolioCarousel lang={ro ? "ro" : "en"} carouselKey={product.key} heading={product.key === "premium-website" ? {
          eyebrow: serviceInlineCopy.text_ac6ac9de0060[lang], title: serviceInlineCopy.text_ae32a95869c2[lang], description: serviceInlineCopy.text_af843ee5535c[lang],
        } : undefined} />

        {product.key === "premium-website" && <div className="mt-6 flex justify-center">
          <Link to={ro ? "/portofoliu" : "/en/portfolio"} className="inline-flex min-h-12 items-center gap-3 rounded-xl border border-violet-400/30 bg-violet-500/10 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-violet-400/60 hover:bg-violet-500/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-400">
            {ro ? "Explorează portofoliul Avyron" : "Explore the Avyron portfolio"}<ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>}

        {product.key !== "premium-website" && faqSection}

        {/* Abonamente, recenzii și răspunsuri, înainte de opțiunile finale. */}
        {planCategory && (
          <PlanTeaser
            category={planCategory}
            accent={{ from: a.from, to: a.to, text: sectionAccent, border: a.border }}
            productName={c.name}
            productKey={product.key}
            hideAskButton={product.key === "premium-website"}
          />
        )}

        {product.key === "premium-website" && <div className="mx-auto max-w-6xl px-4 py-6"><Link className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand/25 bg-brand/5 px-4 py-3 text-sm font-medium text-brand" to={ro?"/servicii/website-prin-abonament":"/en/services/website-subscription"}>{ro?"Preferi dezvoltare inclusă și abonament lunar? Descoperă Website la 0 lei.":"Prefer development included with a monthly subscription? Explore Website subscription."} →</Link></div>}
        {enquiry && <ServiceDecisionGuide service={enquiry.key} lang={lang} />}
        {product.key === "premium-website" && <ServiceReviews lang={ro ? "ro" : "en"} />}

        {product.key === "premium-website" && faqSection}
        {product.key === "premium-website" && relatedSection}


        {/* Payment methods */}
        <Reveal as="div" className="mt-12">
          <PaymentMethods compact />
        </Reveal>

        {/* CTA */}
        <Reveal as="section" id="contact" className="mt-12 scroll-mt-28">
          <div className={`rounded-3xl border ${a.border} bg-gradient-to-br from-foreground/[0.06] to-transparent p-8 md:p-10 text-center md:backdrop-blur relative overflow-hidden`}>
            <div aria-hidden className={`absolute -top-24 left-1/2 -translate-x-1/2 size-72 rounded-full blur-3xl ${a.glow}`} />
            <div className="relative">
              <h2 className="font-display text-2xl md:text-3xl font-extrabold">{c.ctaTitle}</h2>
              <p className="mt-3 text-sm md:text-base text-foreground/70 max-w-xl mx-auto">{c.ctaDesc}</p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {enquiryHref && <Link
                  to={enquiryHref}
                  onClick={() => trackEvent("contact_click", { method: "contact_form", location: "product_cta", product: product.key })}
                  className="inline-flex items-center gap-2 rounded-full bg-foreground text-background hover:bg-foreground/90 px-6 py-3 text-sm font-bold transition-colors"
                >
                  {ro ? "Solicită o ofertă" : "Request a proposal"}<ArrowRight className="size-4" aria-hidden />
                </Link>}
                <a
                  href={`${WHATSAPP}${encodeURIComponent(c.whatsapp)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent("contact_click", { method: "whatsapp", location: "product_cta", product: product.key })}
                  className="inline-flex items-center gap-2 rounded-full bg-[#25D366] hover:bg-[#1ebe5a] px-6 py-3 text-sm font-bold text-slate-950 transition-colors"
                >
                  <MessageCircle className="size-4" aria-hidden />
                  WhatsApp
                </a>
                <a
                  href="mailto:contact@avyron.ro"
                  onClick={() => trackEvent("contact_click", { method: "email", location: "product_cta", product: product.key })}
                  className="inline-flex items-center gap-2 rounded-full bg-foreground text-background hover:bg-foreground/90 px-6 py-3 text-sm font-bold transition-colors"
                >
                  contact@avyron.ro
                </a>
                <Link
                  to={ro ? "/servicii" : "/en/services"}
                  className="inline-flex items-center gap-2 rounded-full border border-foreground/20 bg-foreground/[0.05] px-6 py-3 text-sm font-semibold hover:bg-foreground/[0.1] transition-colors"
                >
                  {(ro ? serviceInlineCopy.text_ef6b02f3cb05.ro : serviceInlineCopy.text_ef6b02f3cb05.en)}
                </Link>
              </div>
            </div>
          </div>
        </Reveal>

        {product.key !== "premium-website" && relatedSection}

      </div>
      <div className="mx-auto max-w-5xl px-4"><GuestDigitalPurchase key={product.key} item={"service-"+product.key} lang={lang}/></div>
      <Footer />
      {presentation && <ContactBar surface="presentation" lang={lang} />}
    </main>
  );
};

export default function ManagedServicePage(){return <ServiceContentProvider><ServicePage/></ServiceContentProvider>;}
