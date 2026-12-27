import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  Activity, ArrowRight, BadgePercent, BarChart3, Boxes, CalendarClock, Check, CreditCard, Cpu,
  Globe, HeartHandshake, LifeBuoy, ListChecks, MessageCircle, PenLine, Receipt, RefreshCw, Search,
  Server, Shield, ShoppingBag, Smartphone, Sparkles, Wallet, TrendingUp, Gauge, Waypoints, Bug,
} from "lucide-react";
import Nav from "@/components/site/Nav";
import PageBackLink from "@/components/site/PageBackLink";
import HomeIntro from "@/components/site/HomeIntro";
import CurrencySwitch from "@/components/site/CurrencySwitch";
import PaymentMethods from "@/components/site/PaymentMethods";
import QuickNav, { type QuickNavItem } from "@/components/site/QuickNav";
import { useLang } from "@/i18n/LanguageContext";
import { trackEvent } from "@/lib/analytics";
import { trackFunnel } from "@/lib/siteAnalytics";
import { ANNUAL_DISCOUNT_PERCENT, annualSubscriptionTotal } from "@/lib/subscriptionCheckout";
import { useDualPrice } from "@/hooks/useDualPrice";
import { hasStoredCurrency } from "@/hooks/useCurrency";
import {
  categoriesWithSocialRates, SUBSCRIPTION_PATH, type SocialPlanRate,
  type SubscriptionCategory,
} from "@/data/subscriptionPlans";
import { homePath as productsHomePath } from "@/features/produse/lib/paths";
import { useLivePlans } from "@/features/produse/lib/useLivePlans";
import SectionBackdrop from "@/components/site/subscriptions/SectionBackdrop";
import PartnerPlanCarousel from "@/components/site/subscriptions/PartnerPlanCarousel";
import PlanCarousel from "@/components/site/subscriptions/PlanCarousel";
import PlanComparisonTable from "@/components/site/subscriptions/PlanComparisonTable";
import PlanProgressBar from "@/components/site/subscriptions/PlanProgressBar";

const Footer = lazyWithRetry(() => import("@/components/site/Footer"));
const ContactBar = lazyWithRetry(() => import("@/components/site/ContactBar"));
const PlanCheckout = lazyWithRetry(() => import("@/components/site/subscriptions/PlanCheckout"));

const WHATSAPP = "https://wa.me/40734605055?text=";

const CATEGORY_ICONS = {
  social: MessageCircle,
  globe: Globe,
  store: ShoppingBag,
  pen: PenLine,
  cpu: Cpu,
  smartphone: Smartphone,
  search: Search,
  chart: TrendingUp,
} as const;

const sectionId = (key: string) => `abonamente-${key}`;
const productPlansId = sectionId("produse-digitale");
const tierKeys = ["plus", "pro", "proactiv"] as const;
const MaintenancePartnerships = () => {
  const { lang } = useLang();
  const ro = lang === "ro";
  const { pathname, hash } = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { primary, secondary, converted, setCurrency } = useDualPrice(ro ? "ro-RO" : "en-IE");
  const [selectedSku, setSelectedSku] = useState<string | null>(null);
  const [comparisonVisible, setComparisonVisible] = useState(false);
  const [socialRates, setSocialRates] = useState<SocialPlanRate[] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/public/subscriptions/social-plans", { signal: controller.signal })
      .then(response => response.ok ? response.json() as Promise<{ plans?: SocialPlanRate[] }> : null)
      .then(data => { if (!controller.signal.aborted && Array.isArray(data?.plans)) setSocialRates(data.plans); })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);
  const categories = useMemo(() => categoriesWithSocialRates(socialRates), [socialRates]);
  const displayCategories = useMemo<(SubscriptionCategory | "developer")[]>(() => [...categories, "developer"], [categories]);
  const progressSections = useMemo(() => displayCategories.map(category => category === "developer"
    ? { id: productPlansId, hue: "264 85% 60%" }
    : { id: sectionId(category.key), hue: category.theme.hue }), [displayCategories]);
  const selectedCategory = selectedSku ? categories.find(category => category.plans.some(plan => plan.sku === selectedSku)) : undefined;
  const selectedPlan = selectedCategory?.plans.find(plan => plan.sku === selectedSku);
  const productPlans = useLivePlans();
  const productPlansTitle = ro ? "Developer/Agenție Abonament" : "Developer/Agency Subscription";
  const productPlansHref = `${productsHomePath(lang)}#parteneriate`;
  const formatPlanPrice = new Intl.NumberFormat(ro ? "ro-RO" : "en-IE", { maximumFractionDigits: 2 });
  const productPrice = (amount: number) => amount === 0
    ? (ro ? "Gratuit" : "Free")
    : `${formatPlanPrice.format(amount)} ${ro ? "lei/an" : "RON/year"}`;
  const productEuroPrice = (amount: number) => `${formatPlanPrice.format(amount)} ${ro ? "€/an" : "€/year"}`;
  const tierLabels = tierKeys.map((_, index) => `${ro ? "Nivel" : "Tier"} ${index + 1}`);
  const serviceComparisonRows = (annual: boolean) => categories
    .filter(category => !annual || (!category.inquiryOnly && !category.monthlyOnly))
    .map(category => {
      const Icon = CATEGORY_ICONS[category.icon];
      return {
        id: sectionId(category.key),
        title: category.copy[lang].title,
        icon: <Icon className={`size-3.5 shrink-0 ${category.theme.text}`} aria-hidden />,
        cells: tierKeys.map(tier => {
          const plan = category.plans.find(item => item.tier === tier);
          if (!plan) return null;
          const amount = annual ? annualSubscriptionTotal(plan.priceCents) : plan.priceCents;
          return {
            name: plan.name,
            price: `${plan.startingAt ? (ro ? "de la " : "from ") : ""}${primary(amount)}`,
            secondary: converted ? secondary(amount) : undefined,
          };
        }),
      };
    });

  const path = ro ? SUBSCRIPTION_PATH.ro : SUBSCRIPTION_PATH.en;


  useEffect(() => {
    trackFunnel("page_view", "abonamente", { language: lang, surface: "maintenance_partnerships" });
  }, [lang]);

  useEffect(() => {
    const comparison = document.getElementById("comparatie");
    if (!comparison || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setComparisonVisible(entry.isIntersecting));
    observer.observe(comparison);
    return () => observer.disconnect();
  }, []);

  // Abonamentele se facturează în lei, deci vizitatorul care nu a ales încă o
  // monedă vede prețul real, nu o conversie.
  useEffect(() => {
    if (!hasStoredCurrency()) setCurrency("RON");
  }, [setCurrency]);

  // Revenirea din autentificare (`?plan=sku`) redeschide direct abonamentul ales.
  useEffect(() => {
    const sku = searchParams.get("plan");
    if (!sku) return;
    const category = categories.find(item => item.plans.some(plan => plan.sku === sku));
    const plan = category?.plans.find(item => item.sku === sku);
    if (category && plan && !category.inquiryOnly) setSelectedSku(plan.sku);
    const next = new URLSearchParams(searchParams);
    next.delete("plan");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams, categories]);

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    // Wait until the route is committed. Native anchors handle clicks within it.
    const frame = requestAnimationFrame(() => {
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, hash]);

  const faq = useMemo(() => (ro
    ? [
        { q: "Pot renunța oricând la abonament?", a: "Pentru mentenanță se aplică termenii indicați în plan. Pentru Ads recomandăm un contract de minimum 3 luni; durata exactă se confirmă în propunere." },
        { q: "De ce prețurile sunt afișate în lei?", a: "Factura este în lei. Comutatorul EUR afișează un echivalent orientativ la cursul de referință al Băncii Centrale Europene." },
        { q: "Pot schimba treapta mai târziu?", a: "La abonamentele de mentenanță poți schimba treapta; diferența se calculează proporțional cu zilele rămase din luna curentă, fără taxă de schimbare. Pentru SEO și Ads, modificările se stabilesc în propunere." },
        { q: "Ce câștig dacă plătesc anual?", a: "Abonamentele de mentenanță eligibile au o reducere de 20% față de 12 plăți lunare. Vezi totalul înainte de confirmare." },
        { q: "Am mai multe produse. Se cumulează abonamentele?", a: "Pentru mentenanța mai multor produse putem pregăti o ofertă comună. Condițiile fiecărei colaborări sunt indicate în ofertă." },
        { q: "Faceți mentenanță și pentru un produs făcut de altcineva?", a: "Da. Facem întâi o evaluare gratuită, îți spunem exact ce trebuie corectat la preluare și abia apoi pornim abonamentul. Nu preluăm proiecte fără să știm în ce stare sunt." },
        { q: "Ce se întâmplă dacă produsul cade noaptea?", a: "Monitorizarea ne alertează automat. La treptele Pro Activ intervenim și în afara programului, restaurăm din backup dacă e nevoie și îți trimitem un raport cu ce s-a întâmplat și ce am schimbat ca să nu se repete." },
        { q: "Ce înseamnă „modificări nelimitate”?", a: "Înseamnă că nu numărăm cererile obișnuite de conținut și de întreținere. Sunt excluse proiectele noi, refacerea completă a produsului sau funcționalitățile mari, care se estimează separat." },
        { q: "Ce intră în mentenanță și când cer un deviz separat?", a: "Descrie schimbarea prin rezultatul dorit. Actualizarea unui text și introducerea unui sistem de rezervări au cerințe diferite. Verificăm ce acoperă planul ales și stabilim înainte de lucru ce necesită estimare separată." },
      ]
    : [
        { q: "Can I cancel at any time?", a: "Maintenance follows the terms shown in each plan. For Ads, we recommend a minimum 3-month agreement; the exact term is confirmed in the proposal." },
        { q: "Why are prices shown in lei?", a: "We invoice in RON. The EUR toggle shows an estimate based on the European Central Bank reference rate." },
        { q: "Can I change tier later?", a: "You can change a maintenance tier; the difference is prorated for the days left in the current month, with no switching fee. Changes to SEO and Ads plans are agreed in the proposal." },
        { q: "What do I gain by paying annually?", a: "Eligible maintenance plans cost 20% less than 12 monthly payments. Check the total before confirming." },
        { q: "I have several products. Do plans stack?", a: "We can prepare a combined maintenance proposal for multiple products. Each proposal sets out its own terms." },
        { q: "Do you maintain a product built by someone else?", a: "Yes. We first run a free evaluation, tell you exactly what needs fixing at handover and only then start the subscription. We never take over a project blind." },
        { q: "What happens if the product goes down at night?", a: "Monitoring alerts us automatically. On Pro Activ tiers we step in outside working hours too, restore from backup if needed and send you a report on what happened and what we changed so it doesn't repeat." },
        { q: "What does \"unlimited changes\" mean?", a: "It means we don't count ordinary content and upkeep requests. New projects, full rebuilds or large features are excluded and estimated separately." },
        { q: "Which changes need a separate quote?", a: "Replacing opening hours and adding a booking system involve different work. Share the expected outcome so we can check your plan and flag anything that needs a separate estimate before work starts." },
      ]), [ro]);

  useEffect(() => {
    const title = ro
      ? "Abonamente de mentenanță, SEO și marketing | AVYRON"
      : "Maintenance, SEO and marketing subscriptions | AVYRON";
    const description = ro
      ? "Compară abonamentele AVYRON pentru site-uri, magazine online, aplicații, SEO, social media și Ads, cu tarife lunare și opțiuni anuale."
      : "Compare AVYRON plans for websites, online stores, apps, SEO, social media and Ads, with monthly prices and annual options.";

    Promise.all([import("@/lib/seo"), import("@/lib/structuredData")]).then(
      ([{ setPageMeta, setJsonLd }, { organizationLd, breadcrumbLd, serviceLd, subscriptionCatalogLd, faqPageLd }]) => {
        setPageMeta({
          title,
          description,
          path,
          alternates: { ro: SUBSCRIPTION_PATH.ro, en: SUBSCRIPTION_PATH.en },
        });
        setJsonLd("ld-organization", organizationLd);
        setJsonLd("ld-service", serviceLd({
          name: ro ? "Mentenanță și colaborări digitale" : "Digital maintenance and partnerships",
          description,
          path,
        }));
        setJsonLd("ld-subscriptions", subscriptionCatalogLd({
          name: ro ? "Abonamente AVYRON" : "AVYRON plans",
          path,
          currency: "RON",
          items: categories.flatMap((category) =>
            category.plans.filter((plan) => !plan.startingAt).map((plan) => ({
              name: `${category.copy[lang].title} — ${plan.name}`,
              description: plan.copy[lang].summary,
              price: plan.priceCents / 100,
              sku: plan.sku,
              category: category.copy[lang].title,
            })),
          ),
        }));
        setJsonLd("ld-faq", faqPageLd(faq));
        setJsonLd("ld-breadcrumb", breadcrumbLd([
          { name: ro ? "Acasă" : "Home", path: ro ? "/" : "/en" },
          { name: ro ? "Servicii AVYRON" : "AVYRON Services", path: ro ? "/servicii" : "/en/services" },
          { name: ro ? "Mentenanță & Colaborări" : "Maintenance & Partnerships", path },
        ]));
      },
    );
  }, [ro, lang, path, faq, categories]);

  const steps = [
    { icon: Search, ro: ["Alegi categoria", "Site, magazin, aplicație, mentenanță, vizibilitate sau acces la produse digitale."], en: ["Pick a category", "Website, store, app, maintenance, visibility or access to digital products."] },
    { icon: CalendarClock, ro: ["Compari ce primești", "Vezi ce include fiecare treaptă, tariful lunar și totalul anual, unde este disponibil."], en: ["Compare what’s included", "See what each tier includes, the monthly rate and the yearly total where available."] },
    { icon: CreditCard, ro: ["Alegi cum începi", "Selectezi planul din cont sau ceri o propunere pentru SEO și Ads."], en: ["Choose how to start", "Select a plan from your account or request a proposal for SEO and Ads."] },
    { icon: BarChart3, ro: ["Urmărești colaborarea", "Stabilim prioritățile, canalul de comunicare și cum îți trimitem actualizările."], en: ["Follow the work", "We agree on priorities, how to keep in touch and where to send updates."] },
  ];

  const pillars = [
    { icon: Server, ro: ["Disponibilitate și incidente", "Verificăm alertele și intervenim conform planului."], en: ["Availability and incidents", "We review alerts and respond according to your plan."] },
    { icon: Shield, ro: ["Securitate și actualizări", "Verificăm componentele, certificatul și protecția formularelor."], en: ["Security and updates", "We check components, certificates and form protection."] },
    { icon: RefreshCw, ro: ["Backup și recuperare", "Verificăm copiile de siguranță și opțiunile de restaurare."], en: ["Backups and recovery", "We check backups and available restore options."] },
    { icon: Gauge, ro: ["Performanță pe mobil", "Identificăm paginile lente și ce le încetinește."], en: ["Mobile performance", "We identify slow pages and what holds them back."] },
    { icon: Waypoints, ro: ["Integrări și fluxuri de date", "Verificăm formularele, notificările și fluxurile comerciale relevante."], en: ["Integrations and data flows", "We check forms, notifications and essential commerce flows."] },
    { icon: Bug, ro: ["Teste după intervenții", "Retestăm conturile, formularele și plățile relevante."], en: ["Post-update testing", "We retest account access, forms and payments where relevant."] },
    { icon: Search, ro: ["Vizibilitate și indexare", "Planurile SEO urmăresc accesarea și indexarea paginilor."], en: ["Visibility and indexing", "SEO plans monitor page crawling and indexing."] },
    { icon: Activity, ro: ["Raport și priorități", "Vezi ce am verificat și ce urmează, dacă planul include raportare."], en: ["Reporting and priorities", "See what we checked and what’s next if your plan includes reports."] },
    { icon: LifeBuoy, ro: ["Suport și escaladare", "Ai un canal de contact și termene de răspuns în funcție de plan."], en: ["Support and escalation", "Your plan defines the support channel and response times."] },
  ];

  const billing = [
    { icon: RefreshCw, ro: ["Facturare lunară", "Pentru mentenanță, poți opri reînnoirea cu un preaviz de 15 zile."], en: ["Monthly billing", "Stop maintenance renewal with 15 days’ notice."] },
    { icon: BadgePercent, ro: ["Mentenanță anuală", "Planurile eligibile costă cu 20% mai puțin decât 12 plăți lunare."], en: ["Annual maintenance", "Eligible plans cost 20% less than 12 monthly payments."] },
    { icon: Receipt, ro: ["Factură fiscală", "Factura emisă este disponibilă în cont."], en: ["Tax invoice", "Download your invoice from your account once issued."] },
    { icon: Wallet, ro: ["RON și EUR", "Facturăm în lei. În euro vezi echivalentul informativ la cursul BCE."], en: ["RON and EUR", "We invoice in RON. EUR amounts use the ECB rate for reference."] },
  ];

  const stats = ro
    ? [
        { value: String(categories.length), label: "categorii de servicii" },
        { value: String(categories.reduce((sum, category) => sum + category.plans.length, 0)), label: "planuri lunare" },
        { value: "0 lei", label: "audit SEO & AI inițial" },
        { value: String(productPlans.length), label: "planuri pentru dezvoltatori și agenții" },
      ]
    : [
        { value: String(categories.length), label: "service categories" },
        { value: String(categories.reduce((sum, category) => sum + category.plans.length, 0)), label: "monthly plans" },
        { value: "0 RON", label: "initial SEO & AI audit" },
        { value: String(productPlans.length), label: "developer and agency plans" },
      ];

  const quickNavItems = useMemo<QuickNavItem[]>(() => [
    { id: "prezentare", label: ro ? "Prezentare" : "Overview", icon: HeartHandshake },
    { id: "cum-functioneaza", label: ro ? "Cum funcționează" : "How it works", icon: ListChecks },
    ...displayCategories.map(category => category === "developer"
      ? { id: productPlansId, label: productPlansTitle, icon: Boxes }
      : { id: sectionId(category.key),
      label: category.copy[lang].title,
      icon: CATEGORY_ICONS[category.icon],
    }),
    { id: "comparatie", label: ro ? "Comparație" : "Comparison", icon: BarChart3 },
    { id: "comparatie-anuala", label: ro ? "Tarife anuale" : "Annual prices", icon: BadgePercent },
    { id: "mentenanta-lunara", label: ro ? "Activități lunare" : "Monthly work", icon: Activity },
    { id: "facturare", label: ro ? "Facturare" : "Billing", icon: CreditCard },
    { id: "faq", label: "FAQ", icon: MessageCircle },
    { id: "contact", label: "Contact", icon: ArrowRight },
  ], [lang, ro, productPlansTitle, displayCategories]);

  return (
    <>
      <HomeIntro ro={ro} hash={hash} theme="maintenance" skipOnEntry={searchParams.has("plan")} />
      <PlanProgressBar sections={progressSections} />
      <Nav />
      <QuickNav items={quickNavItems} />

      <main className="relative min-h-screen overflow-x-clip bg-background text-foreground">
        {/* Hero */}
        <section id="prezentare" className="relative scroll-mt-28 overflow-hidden pt-20 sm:pt-28">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -top-48 left-1/2 size-[46rem] -translate-x-1/2 rounded-full bg-brand/15 blur-3xl" />
            <div className="absolute right-[8%] top-24 size-72 rounded-full bg-brand-2/10 blur-3xl" />
            <div className="absolute left-[6%] top-56 size-64 rounded-full bg-brand-3/10 blur-3xl" />
            <div
              className="absolute inset-0 opacity-[0.06]"
              style={{
                backgroundImage: "linear-gradient(currentColor 1px, transparent 1px), linear-gradient(90deg, currentColor 1px, transparent 1px)",
                backgroundSize: "60px 60px",
                maskImage: "radial-gradient(ellipse at top, black 25%, transparent 72%)",
                WebkitMaskImage: "radial-gradient(ellipse at top, black 25%, transparent 72%)",
              }}
            />
          </div>

          <div className="relative mx-auto max-w-6xl px-4 pb-6 sm:pb-10">
            <PageBackLink
              to={ro ? "/servicii" : "/en/services"}
              label={ro ? "Înapoi" : "Back"}
              title={ro ? "Înapoi la servicii și costuri" : "Back to services and pricing"}
              className="mb-4"
            />

            <div className="mt-3 text-center sm:mt-5">
              <h1 className="mx-auto max-w-3xl text-balance font-display text-[clamp(1.75rem,5vw,3rem)] font-extrabold leading-tight tracking-tight">
                {ro ? "Abonamente pentru proiecte digitale" : "Subscriptions for digital projects"}
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-pretty text-sm leading-relaxed text-foreground/75 md:text-base">
                {ro
                  ? "Ține site-ul, magazinul sau aplicația în formă. Alege sprijinul tehnic potrivit ori un plan pentru vizibilitate, social media și campanii. Vezi dinainte ce include fiecare opțiune și cât costă."
                  : "Keep your website, store or app in good shape. Pick the technical support you need or a plan for visibility, social media and campaigns. See what each option includes and what it costs before you decide."}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <a
                  href="#comparatie"
                  className="group inline-flex min-h-10 items-center gap-2 rounded-full bg-gradient-to-r from-brand to-brand-2 px-4 py-2 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/40 sm:px-5"
                >
                  {ro ? "Compară abonamentele" : "Compare plans"}
                  <ArrowRight className="size-4" aria-hidden />
                </a>
                <CurrencySwitch compact showDetails={false} className="[&_button]:min-h-8 [&_button]:min-w-11" />
              </div>

              {/* Sări direct la tipul tău de produs */}
              <div className="mx-auto mt-5 flex max-w-4xl flex-wrap justify-center gap-1.5">
                {displayCategories.map((category) => {
                  if (category === "developer") return (
                    <a key="developer" href={`#${productPlansId}`} className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-brand/25 bg-brand/[0.06] px-2.5 py-1 text-[11px] font-semibold transition-colors hover:bg-brand/10">
                      <span className="shrink-0 text-brand">
                        <Boxes className="size-3" aria-hidden />
                      </span>
                      {productPlansTitle}
                    </a>
                  );
                  const Icon = CATEGORY_ICONS[category.icon];
                  return (
                    <a
                      key={category.key}
                      href={`#${sectionId(category.key)}`}
                      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border ${category.theme.border} bg-foreground/[0.03] px-2.5 py-1 text-[11px] font-semibold transition-colors hover:bg-foreground/[0.08]`}
                    >
                      <Icon className={`size-3 shrink-0 ${category.theme.text}`} aria-hidden />
                      {category.copy[lang].title}
                    </a>
                  );
                })}

              </div>

              <dl className="mx-auto mt-4 grid max-w-3xl grid-cols-2 gap-2 sm:mt-6 sm:grid-cols-4">
                {stats.map((stat) => (
                  <div key={stat.label} className="rounded-xl border border-foreground/10 bg-foreground/[0.03] px-2.5 py-2 text-center">
                    <dt className="sr-only">{stat.label}</dt>
                    <dd>
                      <span className="font-display text-lg font-extrabold tabular-nums">{stat.value}</span>
                      <span className="mt-1 block text-[11px] leading-tight text-foreground/70">{stat.label}</span>
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        {/* Cum funcționează */}
        <section id="cum-functioneaza" className="relative mx-auto max-w-6xl scroll-mt-28 px-4 py-6 sm:py-9">
          <div>
            <h2 className="text-center font-display text-2xl font-extrabold md:text-3xl">
              {ro ? "Cum funcționează" : "How it works"}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-foreground/70 md:text-base">
              {ro
                  ? "Patru pași pentru a compara și a începe colaborarea, în funcție de serviciul ales."
                  : "Four steps to compare plans and start working together, depending on the service you choose."}
            </p>
          </div>
          <ol className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {steps.map((step) => (
              <li key={step.en[0]} className="rounded-xl border border-foreground/10 bg-foreground/[0.03] p-3 text-center sm:p-4">
                <step.icon className="mx-auto size-5 text-brand" aria-hidden />
                <h3 className="mt-2 font-display text-sm font-bold">{step[lang][0]}</h3>
                <p className="mt-1 text-xs leading-snug text-foreground/75 sm:text-sm">{step[lang][1]}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Abonamente pe tip de produs */}
        {displayCategories.map((category) => {
          if (category === "developer") return (
            <section key="developer" id={productPlansId} aria-labelledby="product-plans-title" className="relative mx-auto max-w-6xl scroll-mt-24 px-4 py-6 sm:py-9">
              <div className="rounded-3xl border border-brand/20 bg-gradient-to-br from-brand/[0.08] to-card p-4 sm:p-7">
                <h2 id="product-plans-title" className="text-center font-display text-2xl font-extrabold md:text-3xl">{productPlansTitle}</h2>
                <p className="mx-auto mt-2 max-w-xl text-center text-sm leading-relaxed text-foreground/75">
                  {ro ? "Acces la componente, secțiuni și șabloane. Începi gratuit sau alegi un plan anual din catalog." : "Access components, sections and templates. Start free or choose an annual plan from the catalogue."}
                </p>
                <PartnerPlanCarousel plans={productPlans} lang={lang} />
                <div className="mt-5 flex justify-center">
                  <a href={productPlansHref} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-brand/30 px-4 py-2 text-sm font-semibold hover:bg-brand/10">
                    {ro ? "Detalii și activare în Produse" : "Plan details and activation in Products"}
                    <ArrowRight className="size-4" aria-hidden />
                  </a>
                </div>
              </div>
            </section>
          );
          const Icon = CATEGORY_ICONS[category.icon];
          const copy = category.copy[lang];
          return (
            <div key={category.key}>
              <section id={sectionId(category.key)} className="relative scroll-mt-24 overflow-hidden py-6 sm:py-9">
                <SectionBackdrop theme={category.theme} />
                <div className="relative mx-auto max-w-6xl px-4">
                  <div className="text-center">
                    <Icon className={`mx-auto size-5 ${category.theme.text}`} aria-hidden />
                    <h2 className="mt-1.5 font-display text-2xl font-extrabold md:text-3xl">{copy.title}</h2>
                    <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-foreground/75">{copy.lead}</p>
                  </div>

                  <div className="mt-3 sm:mt-4">
                    <PlanCarousel
                      category={category}
                      prices={{ primary, secondary, converted }}
                      onSelect={(plan, planCategory) => {
                        trackEvent("subscription_select", { sku: plan.sku, category: planCategory.key, tier: plan.tier });
                        if (!planCategory.inquiryOnly) setSelectedSku(plan.sku);
                      }}
                    />
                  </div>

                  <div>
                    <p className="mx-auto mt-3 flex max-w-2xl items-start justify-center gap-2 text-center text-xs leading-relaxed text-foreground/70">
                      <Check className={`mt-0.5 size-3.5 shrink-0 ${category.theme.text}`} aria-hidden />
                      <span>{copy.note}</span>
                    </p>
                  </div>
                </div>
              </section>
            </div>
          );
        })}





        <section id="comparatie" aria-labelledby="comparison-title" className="relative mx-auto max-w-6xl scroll-mt-28 px-4 py-6 sm:py-9">
          <h2 id="comparison-title" className="text-center font-display text-2xl font-extrabold md:text-3xl">
            {ro ? "Compară tarifele abonamentelor" : "Compare subscription prices"}
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-foreground/75">
            {ro
              ? "Tarife pe lună pentru servicii și pe an pentru planurile Developer/Agenție. Pentru SEO și Ads, confirmăm oferta înainte de începerea colaborării."
              : "Service prices are monthly. Developer and agency plans are yearly. We confirm SEO and Ads pricing in a proposal before work starts."}
          </p>
          <PlanComparisonTable
            caption={ro ? "Tarife lunare și planuri Developer/Agenție" : "Monthly service prices and developer and agency plans"}
            categoryLabel={ro ? "Categorie" : "Category"}
            tiers={tierLabels}
            rows={[
              ...serviceComparisonRows(false),
              {
                id: productPlansId,
                title: productPlansTitle,
                icon: <Boxes className="size-3.5 shrink-0 text-brand" aria-hidden />,
                cells: productPlans.map(plan => ({
                  name: plan.name,
                  price: productPrice(plan.priceRon),
                  secondary: plan.priceEur > 0 ? productEuroPrice(plan.priceEur) : undefined,
                })),
              },
            ]}
          />

          <h3 id="comparatie-anuala" className="mt-6 scroll-mt-24 text-center font-display text-xl font-extrabold sm:mt-8">
            {ro ? `Mentenanță anuală cu ${ANNUAL_DISCOUNT_PERCENT}% reducere` : `Annual maintenance at ${ANNUAL_DISCOUNT_PERCENT}% off`}
          </h3>
          <p className="mx-auto mt-2 max-w-xl text-center text-sm text-foreground/75">
            {ro
              ? "Total pentru 12 luni, cu reducerea inclusă, la abonamentele eligibile. Plătești o singură dată pe an."
              : "The discounted 12-month total for eligible plans, paid once a year."}
          </p>
          <PlanComparisonTable
            caption={ro ? "Tarife anuale de mentenanță cu reducerea inclusă" : "Annual maintenance prices after discount"}
            categoryLabel={ro ? "Categorie" : "Category"}
            tiers={tierLabels}
            rows={serviceComparisonRows(true)}
          />
          {converted && <p className="mt-2 text-center text-xs text-foreground/70">
            {ro ? "Sumele în euro sunt estimative. Facturarea se face în lei." : "EUR prices are estimates. Invoices are issued in RON."}
          </p>}
        </section>

        {/* Ce facem lună de lună */}
        <section id="mentenanta-lunara" className="relative mx-auto max-w-6xl scroll-mt-28 px-4 py-4 sm:py-6">
          <div>
            <h2 className="text-center font-display text-2xl font-extrabold md:text-3xl">
              {ro ? "Ce facem lună de lună" : "What we do every month"}
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-foreground/70 md:text-base">
              {ro
                ? "Verificările, frecvența și termenele de intervenție se stabilesc în funcție de produs și de plan."
                : "Checks, frequency and response times depend on your product and plan."}
            </p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-3">
            {pillars.map((pillar) => (
              <article key={pillar.en[0]} className="rounded-xl border border-foreground/10 bg-foreground/[0.03] p-2.5 text-center last:col-span-2 sm:p-3 lg:last:col-span-1">
                <pillar.icon className="mx-auto size-4 text-brand" aria-hidden />
                <h3 className="mt-1 font-display text-sm font-bold leading-tight">{pillar[lang][0]}</h3>
                <p className="mt-1 text-xs leading-snug text-foreground/75">{pillar[lang][1]}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Facturare și plată */}
        <section id="facturare" className="relative scroll-mt-28 overflow-hidden py-5 sm:py-7">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute left-1/2 top-0 size-[36rem] -translate-x-1/2 rounded-full bg-brand/10 blur-3xl" />
          </div>
          <div className="relative mx-auto max-w-6xl px-4">
            <div>
              <h2 className="text-center font-display text-2xl font-extrabold md:text-3xl">
                {ro ? "Facturare și condiții de colaborare" : "Billing and engagement terms"}
              </h2>
              <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-foreground/70 md:text-base">
                {ro
                  ? "Condițiile de mai jos descriu mentenanța. Pentru SEO și Ads, confirmăm prețul și livrabilele prin propunere; bugetul publicitar se achită separat."
                  : "The terms below describe maintenance. For SEO and Ads, we confirm price and deliverables in a proposal; media spend is paid separately."}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
              {billing.map((item) => (
                <article key={item.en[0]} className="rounded-xl border border-foreground/10 bg-foreground/[0.03] p-2.5 text-center sm:p-3">
                  <item.icon className="mx-auto size-4 text-brand" aria-hidden />
                  <h3 className="mt-1 font-display text-sm font-bold leading-tight">{item[lang][0]}</h3>
                  <p className="mt-1 text-xs leading-snug text-foreground/75">{item[lang][1]}</p>
                </article>
              ))}
            </div>
            <details className="mx-auto mt-3 max-w-3xl rounded-xl border border-foreground/10 bg-foreground/[0.03] text-center">
              <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
                {ro ? "Modalități de plată și documente" : "Payment methods and documents"}
              </summary>
              <PaymentMethods compact />
            </details>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="relative mx-auto max-w-3xl scroll-mt-28 px-4 py-6 sm:py-8">
          <div>
            <h2 className="text-center font-display text-2xl font-extrabold md:text-3xl">
              {ro ? "Întrebări frecvente" : "Frequently asked questions"}
            </h2>
          </div>
          <div className="mt-3 space-y-1.5">
            {faq.map((item) => (
              <div key={item.q}>
                <details className="group rounded-xl border border-foreground/10 bg-foreground/[0.03] px-3 py-2 transition-colors hover:border-foreground/20 open:border-brand/25">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold">
                    <span>{item.q}</span>
                    <span
                      aria-hidden
                      className="grid size-6 shrink-0 place-items-center rounded-full border border-foreground/15 text-brand transition-transform duration-300 group-open:rotate-90"
                    >
                      <ArrowRight className="size-3.5" />
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-foreground/70">{item.a}</p>
                </details>
              </div>
            ))}
          </div>
        </section>

        {/* CTA final */}
        <section id="contact" className="mx-auto max-w-4xl scroll-mt-28 px-4 pb-7 sm:pb-10">
          <div className="relative scroll-mt-28 overflow-hidden rounded-3xl border border-brand/25 bg-gradient-to-br from-foreground/[0.07] to-transparent p-4 text-center sm:p-6">
            <div aria-hidden className="absolute -top-24 left-1/2 size-72 -translate-x-1/2 rounded-full bg-brand/15 blur-3xl" />
            <div className="relative">
              <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-[10px] uppercase tracking-[0.22em] text-brand">
                <Sparkles className="size-3.5" aria-hidden />
                {ro ? "Evaluare gratuită" : "Free evaluation"}
              </span>
              <h2 className="mt-4 font-display text-2xl font-extrabold md:text-3xl">
                {ro ? "Alegem împreună planul potrivit" : "Find the right plan with us"}
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-foreground/70 md:text-base">
                {ro
                  ? "Spune-ne ce vrei să întreții sau să îmbunătățești. Evaluăm proiectul și îți recomandăm o opțiune potrivită."
                  : "Tell us what you want to maintain or improve. We’ll review your project and recommend a suitable option."}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <a
                  href={`${WHATSAPP}${encodeURIComponent(
                    ro ? "Bună! Aș dori o recomandare de abonament de mentenanță." : "Hi! I'd like a maintenance plan recommendation.",
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent("contact_click", { method: "whatsapp", location: "subscriptions_cta" })}
                  className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-3 text-sm font-bold text-slate-950 transition-all hover:-translate-y-0.5 hover:bg-[#1ebe5a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/50"
                >
                  <MessageCircle className="size-4" aria-hidden />
                  WhatsApp
                </a>
                <a
                  href="mailto:contact@avyron.ro"
                  onClick={() => trackEvent("contact_click", { method: "email", location: "subscriptions_cta" })}
                  className="inline-flex items-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-bold text-background transition-all hover:-translate-y-0.5 hover:bg-foreground/90"
                >
                  contact@avyron.ro
                </a>
                <Link
                  to={ro ? "/servicii" : "/en/services"}
                  className="inline-flex items-center gap-2 rounded-full border border-foreground/20 bg-foreground/[0.05] px-6 py-3 text-sm font-semibold transition-all hover:-translate-y-0.5 hover:bg-foreground/[0.1]"
                >
                  {ro ? "Vezi serviciile" : "See the services"}
                </Link>
              </div>
            </div>
          </div>
        </section>

        <Suspense fallback={<div className="h-40" />}>
          <Footer />
          <div className={comparisonVisible ? "hidden md:block" : undefined}>
            <ContactBar lang={lang} />
          </div>
        </Suspense>
      </main>

      <Suspense fallback={null}>
        {selectedCategory && selectedPlan && (
          <PlanCheckout selection={{ category: selectedCategory, plan: selectedPlan }} pagePath={pathname} onClose={() => setSelectedSku(null)} />
        )}
      </Suspense>
    </>
  );
};

export default MaintenancePartnerships;
