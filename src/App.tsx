import FreeExports from "./features/avyStudio/FreeExports";
import { studioDetailPaths, studioLegacyRedirects } from "./features/avyStudio/registry";
import { AccountCartProvider } from "@/hooks/AccountCartProvider";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import LangRouteSync from "@/components/site/LangRouteSync";
import { FEATURES } from "@/config/features";
import { AuthProvider,useAuth } from "@/hooks/useAuth";
import { LanguageProvider } from "@/i18n/LanguageContext";
import { trackPageViewWhenReady } from "@/lib/analytics";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { resetManagedHead } from "@/lib/seo";
import { Bot, Loader2 } from "lucide-react";
import { Suspense,useEffect,useRef,useState,type ComponentType } from "react";
import { BrowserRouter,Navigate,Route,Routes,useLocation } from "react-router-dom";
import Index from "./pages/Index.tsx";


const Checkout = lazyWithRetry(() => import("./pages/Checkout"));
const Gdpr = lazyWithRetry(() => import("./pages/Gdpr.tsx"));
const Terms = lazyWithRetry(() => import("./pages/Terms.tsx"));
const CookiePolicy = lazyWithRetry(() => import("./pages/CookiePolicy.tsx"));
const ComplianceAudit = lazyWithRetry(() => import("./pages/services/ComplianceAudit"));
const Services = lazyWithRetry(() => import("./pages/Services.tsx"));
const Configurator = lazyWithRetry(() => import("./pages/Configurator.tsx"));
const AboutUs = lazyWithRetry(() => import("./pages/AboutUs.tsx"));
const Portfolio = lazyWithRetry(() => import("./pages/Portfolio.tsx"));
const Careers = lazyWithRetry(() => import("./pages/Careers.tsx"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound.tsx"));
const ErrorPage = lazyWithRetry(() => import("./pages/ErrorPage.tsx"));
const Auth = lazyWithRetry(() => import("./pages/Auth.tsx"));
const ForgotPassword = lazyWithRetry(() => import("./pages/ForgotPassword.tsx"));
const ResetPassword = lazyWithRetry(() => import("./pages/ResetPassword.tsx"));
const Profile = lazyWithRetry(() => import("./pages/Profile.tsx"));
const Blog = lazyWithRetry(() => import("./pages/Blog.tsx"));
const ExamplePage = lazyWithRetry(() => import("./pages/ExamplePage.tsx"));
const Unsubscribe = lazyWithRetry(() => import("./pages/Unsubscribe.tsx"));
const ProjectPage = lazyWithRetry(() => import("./pages/intern/ProjectPage.tsx"));
const InternHome = lazyWithRetry(() => import("./pages/intern/InternHome.tsx"));
const InternBlog = lazyWithRetry(() => import("./pages/intern/InternBlog.tsx"));
const WebsiteSubscriptionPage = lazyWithRetry(() => import("./features/websiteSubscriptions/WebsiteSubscriptionPage"));
const LazyServiceDetail = lazyWithRetry(() => import("./pages/services/ServicePage.tsx"));
const QaTesting = lazyWithRetry(() => import("./pages/services/QaTestingPage.tsx"));
const Partners = lazyWithRetry(() => import("./pages/Partners"));
const MaintenancePartnerships = lazyWithRetry(() => import("./pages/MaintenancePartnerships.tsx"));
const BlogProfessional = lazyWithRetry(() => import("./pages/services/BlogProfessional.tsx"));
const LogoDinamic3D = lazyWithRetry(() => import("./pages/services/LogoDinamic3DPage.tsx"));
const LogoStudio = lazyWithRetry(() => import("./pages/services/LogoStudioPage.tsx"));
const LazyGrowthService = lazyWithRetry(() => import("./pages/services/GrowthServicePage.tsx"));
const AiOsConsole = lazyWithRetry(() => import("./pages/intern/AiOs.tsx"));
const LazyAvyStudio = lazyWithRetry(() => import("./features/avyStudio/Studio"));
import { TOOL_PATHS } from "./features/tools/locales";
import type { GrowthServiceKey } from "./data/growthServices";
import type { InternationalProductLocale } from "./features/produse/data/internationalCopy";
import type { ProductHubLocale } from "./features/produse/data/productLocales";
const LazyToolDirectory = lazyWithRetry(() => import("./features/tools/ToolHub"));
const ToolDetail = lazyWithRetry(() => import("./features/tools/ToolDetail"));
const LazyProduseApp = lazyWithRetry(() => import("./features/produse/ProduseApp.tsx"));
const LazyInternationalProductsHome = lazyWithRetry(() => import("./features/produse/pages/InternationalHome.tsx"));
const AiProjects = lazyWithRetry(() => import("./pages/intern/AiProjects.tsx"));
const AiProjectPage = lazyWithRetry(() => import("./pages/intern/AiProjectPage.tsx"));
const Finance = lazyWithRetry(() => import("./pages/intern/Finance.tsx"));
const ProduseAvyronOs = lazyWithRetry(() => import("./pages/intern/ProduseAvyron.tsx"));
const ServiciiAvyronOs = lazyWithRetry(() => import("./pages/intern/ServiciiAvyron.tsx"));
const AvyEngine = lazyWithRetry(() => import("./pages/intern/AvyEngine.tsx"));
const Biblioteca = lazyWithRetry(() => import("./pages/Biblioteca.tsx"));
const AvyChat = lazyWithRetry(() => import("@/components/ai/AvyChat"));
const ContextualNotificationPrompt=lazyWithRetry(()=>import("@/components/site/ContextualNotificationPrompt"));
const NewsletterPrompt = lazyWithRetry(() => import("@/components/site/NewsletterPrompt"));
const SurveyLanding = lazyWithRetry(() => import("./pages/surveys/Landing.tsx"));
const SurveyInterview = lazyWithRetry(() => import("./pages/surveys/Interview.tsx"));

const surveyHost = typeof window !== "undefined" && window.location.hostname === "surveys.avyron.ro";

const DeferredNewsletterPrompt = () => {
  const { pathname } = useLocation();
  const [ready, setReady] = useState(false);
  const excluded = surveyHost || pathname === "/surveys" || pathname.startsWith("/s/") || /^\/(auth|autentificare|staff|admin|profil|checkout|cos|intern|finance|gdpr|en\/privacy|termeni|en\/terms|politica-cookies|en\/cookie-policy|unsubscribe|403|500|offline|mentenanta|exemple|examples|demo)(\/|$)/.test(pathname);
  useEffect(() => {
    setReady(false);
    if (excluded) return;
    const timer = window.setTimeout(() => setReady(true), 3000);
    return () => window.clearTimeout(timer);
  }, [excluded, pathname]);
  if (!ready || excluded) return null;
  return <Suspense fallback={null}><NewsletterPrompt /></Suspense>;
};

/** Butonul AVY apare pe paginile comerciale, nu pe cele private sau pe demo-uri. */
const AvyLauncher = () => {
  const { pathname } = useLocation();
  const websiteDock = /^\/(servicii\/website-prin-abonament|en\/services\/website-subscription)\/?$/.test(pathname);
  const currentPath = pathname.replace(/\/$/, "");
  const toolsDock = Object.values(TOOL_PATHS).some((path) => currentPath === path || currentPath.startsWith(path + "/"));
  const bottomDock = websiteDock || toolsDock || ["/parteneri", "/en/partners", "/portofoliu", "/en/portfolio", "/configurator", "/en/configurator"].includes(currentPath);
  const [ready, setReady] = useState(false);
  const [openOnLoad, setOpenOnLoad] = useState(false);
  const excluded = surveyHost || pathname === "/surveys" || pathname.startsWith("/s/") || /^\/(auth|autentificare|staff|admin|profil|checkout|cos|intern|finance|exemple|examples|demo|forgot-password|reset-password|403|500|offline|mentenanta|unsubscribe)/.test(pathname);
  useEffect(() => {
    if (excluded) return;
    const timer = window.setTimeout(() => setReady(true), 1800);
    return () => window.clearTimeout(timer);
  }, [excluded, pathname]);
  if (excluded) return null;
  if (!ready) return <button
    type="button"
    aria-label="Discută cu AVY, asistentul Avyron"
    onClick={() => { setOpenOnLoad(true); setReady(true); }}
    hidden={websiteDock}
    className={`avy-chat-launcher fixed ${websiteDock ? "ws-avy-launcher" : bottomDock ? "bottom-4 right-4" : "left-3 top-20"} z-40 select-none rounded-2xl border border-border/60 bg-background/70 p-3 shadow-lg backdrop-blur-xl transition hover:scale-105 hover:bg-background/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50`}
  ><span className="relative flex items-center gap-2"><span className="absolute -inset-2 -z-10 rounded-2xl bg-primary/20 blur-xl" aria-hidden /><Bot className="size-5 text-primary" strokeWidth={2.25} /><span className="hidden text-xs font-semibold tracking-wide sm:inline">AVY</span></span></button>;
  return (
    <Suspense fallback={null}>
      <AvyChat initiallyOpen={openOnLoad} dock={websiteDock ? "website" : bottomDock ? "bottom-right" : "default"} />
    </Suspense>
  );
};


import AppHostGuard from "@/components/auth/AppHostGuard";
import CookieBanner from "@/components/site/CookieBanner";
import PerformanceGovernor from "@/components/site/PerformanceGovernor";
import RouteTransition from "@/components/site/RouteTransition";
import RouteErrorBoundary from "@/components/site/RouteErrorBoundary";

const Notifications = lazyWithRetry(() =>
  import("@/components/ui/sonner").then(({ Toaster }) => ({ default: Toaster })),
);

/**
 * Notification and account-dialog packages are useful only after interaction
 * or after a session is found. Keeping them out of the first render prevents
 * private Radix UI code from entering the public homepage preload graph.
 */
const DeferredGlobalUi = () => {
  const { user } = useAuth();
  const [ready, setReady] = useState(Boolean(user));

  useEffect(() => {
    if (user) {
      setReady(true);
      return;
    }
    const activate = () => setReady(true);
    const timer = window.setTimeout(activate, 2500);
    window.addEventListener("pointerdown", activate, { once: true, passive: true });
    window.addEventListener("keydown", activate, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", activate);
      window.removeEventListener("keydown", activate);
    };
  }, [user]);

  return (
    <Suspense fallback={null}>
      {ready && <Notifications />}
    </Suspense>
  );
};

const AnalyticsTracker = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    return trackPageViewWhenReady(pathname);
  }, [pathname]);
  return null;
};

const RouteLoading = () => {
  const { pathname } = useLocation();
  const ro = !/^\/(en|it|hu|de|fr|pl)(\/|$)/.test(pathname);
  return <div role="status" className="grid min-h-[70dvh] place-items-center px-6 text-muted-foreground"><span className="inline-flex items-center gap-3 rounded-2xl border border-border/60 bg-card/80 px-5 py-4 text-sm"><Loader2 className="size-5 motion-safe:animate-spin text-brand" aria-hidden />{ro ? "Se încarcă pagina…" : "Loading page…"}</span></div>;
};

/**
 * Wipes the previous route's managed head (hreflang, og:locale:alternate,
 * JSON-LD graph) during render — i.e. BEFORE the page effects of the new route
 * write their own tags. Guarantees no Product/Service schema survives a
 * navigation to pricing or the homepage.
 */
const HeadManager = () => {
  const { pathname } = useLocation();
  const last = useRef<string | null>(null);
  if (last.current !== pathname) {
    resetManagedHead(last.current === null ? pathname : undefined);
    last.current = pathname;
  }
  return null;
};

type AppProps = {
  ServiceDetail?: ComponentType;
  GrowthService?: ComponentType<{ kind: GrowthServiceKey }>;
  ProduseApp?: ComponentType;
  InternationalProductsHome?: ComponentType<{ lang: InternationalProductLocale }>;
  AvyStudio?: ComponentType;
  ToolDirectory?: ComponentType<{ lang: ProductHubLocale }>;
  WebsiteSubscriptionOffer?: ComponentType;
};

const App = ({
  ServiceDetail = LazyServiceDetail,
  GrowthService = LazyGrowthService,
  ProduseApp = LazyProduseApp,
  InternationalProductsHome = LazyInternationalProductsHome,
  AvyStudio = LazyAvyStudio,
  ToolDirectory = LazyToolDirectory,
  WebsiteSubscriptionOffer = WebsiteSubscriptionPage,
}: AppProps = {}) => {
 const checkoutPath=typeof window!=="undefined"&&/^\/(checkout|cos)\/?$/.test(window.location.pathname);
 const servicePreview=typeof window!=="undefined"&&new URLSearchParams(window.location.search).has("servicePreview");
 return <LanguageProvider>
    <AuthProvider><BrowserRouter><FreeExports><AccountCartProvider>
        <PerformanceGovernor />
        <HeadManager />
        <LangRouteSync />
        {!servicePreview&&!checkoutPath&&<AnalyticsTracker />}
        {!servicePreview&&<AvyLauncher />}
        {!servicePreview&&!checkoutPath&&<><Suspense fallback={null}><ContextualNotificationPrompt /></Suspense><DeferredNewsletterPrompt /></>}

        <AppHostGuard>
          <RouteErrorBoundary>
          <Suspense fallback={<RouteLoading />}>
            <RouteTransition>
              <Routes>
                <Route path="/" element={surveyHost ? <SurveyLanding /> : <Index />} />
                <Route path="/surveys" element={<SurveyLanding />} />
                <Route path="/s/:token" element={<SurveyInterview />} />
                <Route path="/en" element={<Index />} />
                <Route path="/gdpr" element={<Gdpr />} />
                <Route path="/en/privacy" element={<Gdpr />} />
                <Route path="/termeni" element={<Terms />} />
                <Route path="/en/terms" element={<Terms />} />
                <Route path="/politica-cookies" element={<CookiePolicy />} />
                <Route path="/en/cookie-policy" element={<CookiePolicy />} />
                {studioLegacyRedirects.map(([from, to]) => <Route key={from} path={from} element={<Navigate to={to} replace />} />)}
                {studioDetailPaths.flatMap(pair => [pair.ro, pair.en]).map(path => <Route key={path} path={path} element={<AvyStudio />} />)}
                <Route path="/studio" element={<AvyStudio />} />
                <Route path="/en/studio" element={<AvyStudio />} />
                {/* Produse Avyron este public implicit; VITE_PRODUSE_LIVE=0 îl
                    poate retrage temporar din prerender, sitemap și hreflang. */}
                {FEATURES.produse && (
                  <>
                    {(Object.keys(TOOL_PATHS) as ProductHubLocale[]).map(lang => <Route key={lang} path={TOOL_PATHS[lang]} element={<ToolDirectory lang={lang} />} />)}
                    <Route path="/unelte/:slug" element={<ToolDetail lang="ro" />} />
                    <Route path="/en/tools/:slug" element={<ToolDetail lang="en" />} />
                    <Route path="/produse/*" element={<ProduseApp />} />
                    <Route path="/en/products/*" element={<ProduseApp />} />
                    <Route path="/it/prodotti" element={<InternationalProductsHome lang="it" />} />
                    <Route path="/hu/termekek" element={<InternationalProductsHome lang="hu" />} />
                    <Route path="/de/produkte" element={<InternationalProductsHome lang="de" />} />
                    <Route path="/fr/produits" element={<InternationalProductsHome lang="fr" />} />
                    <Route path="/pl/produkty" element={<InternationalProductsHome lang="pl" />} />
                  </>
                )}
                <Route path="/configurator" element={<Configurator />} />
                <Route path="/en/configurator" element={<Configurator />} />
                <Route path="/servicii" element={<Services />} />
                <Route path="/en/services" element={<Services />} />
                <Route path="/servicii/website-prin-abonament" element={<WebsiteSubscriptionOffer />} />
                <Route path="/en/services/website-subscription" element={<WebsiteSubscriptionOffer />} />
                <Route path="/servicii/website-prezentare-profesional" element={<ServiceDetail />} />
                <Route path="/servicii/creare-logo-3d-dinamic-cinematic" element={<LogoDinamic3D />} />
                <Route path="/en/services/cinematic-dynamic-3d-logo-design" element={<LogoDinamic3D />} />
                <Route path="/servicii/creare-logo-3d-dinamic-cinematic/creeaza" element={<LogoStudio />} />
                <Route path="/en/services/cinematic-dynamic-3d-logo-design/create" element={<LogoStudio />} />
                <Route path="/servicii/identitate-social-media" element={<ServiceDetail />} />
                <Route path="/servicii/magazin-online" element={<ServiceDetail />} />
                <Route path="/servicii/blog-profesional" element={<BlogProfessional />} />
                <Route path="/servicii/aplicatii-si-platforme" element={<ServiceDetail />} />
                <Route path="/servicii/automatizari-si-ai" element={<ServiceDetail />} />
                <Route path="/servicii/audit-website" element={<ComplianceAudit />} />
                <Route path="/servicii/qa-testing-web-mobile" element={<QaTesting />} />
                <Route path="/servicii/seo-ai-visibility-performance" element={<GrowthService kind="seo-ai" />} />
                <Route path="/servicii/digital-marketing-ads" element={<GrowthService kind="marketing-ads" />} />
                <Route path="/en/services/professional-presentation-website" element={<ServiceDetail />} />
                <Route path="/en/services/social-media-identity" element={<ServiceDetail />} />
                <Route path="/en/services/online-store" element={<ServiceDetail />} />
                <Route path="/en/services/professional-blog" element={<BlogProfessional />} />
                <Route path="/en/services/apps-and-platforms" element={<ServiceDetail />} />
                <Route path="/en/services/automation-and-ai" element={<ServiceDetail />} />
                <Route path="/en/services/website-audit" element={<ComplianceAudit />} />
                <Route path="/en/services/web-mobile-qa-testing" element={<QaTesting />} />
                <Route path="/en/services/seo-ai-visibility-performance" element={<GrowthService kind="seo-ai" />} />
                <Route path="/en/services/digital-marketing-ads" element={<GrowthService kind="marketing-ads" />} />
                {/* Client-side safety net for bookmarks; production serves the
                    same mappings as HTTP 301 redirects at the edge. */}
                <Route path="/costuri" element={<Navigate to="/servicii" replace />} />
                <Route path="/costurisiproduse" element={<Navigate to="/servicii" replace />} />
                <Route path="/en/pricing" element={<Navigate to="/en/services" replace />} />
                <Route path="/servicii/website-prezentare" element={<Navigate to="/servicii/website-prezentare-profesional" replace />} />
                <Route path="/produse/website-prezentare-premium" element={<Navigate to="/servicii/website-prezentare-profesional" replace />} />
                <Route path="/en/products/premium-presentation-website" element={<Navigate to="/en/services/professional-presentation-website" replace />} />
                <Route path="/produse/identitate-social-media" element={<Navigate to="/servicii/identitate-social-media" replace />} />
                <Route path="/en/products/social-media-identity" element={<Navigate to="/en/services/social-media-identity" replace />} />
                <Route path="/produse/magazin-online" element={<Navigate to="/servicii/magazin-online" replace />} />
                <Route path="/en/products/online-store" element={<Navigate to="/en/services/online-store" replace />} />
                <Route path="/produse/blog-profesional" element={<Navigate to="/servicii/blog-profesional" replace />} />
                <Route path="/en/products/professional-blog" element={<Navigate to="/en/services/professional-blog" replace />} />
                <Route path="/produse/aplicatii-web-si-mobile" element={<Navigate to="/servicii/aplicatii-si-platforme" replace />} />
                <Route path="/en/products/web-and-mobile-apps" element={<Navigate to="/en/services/apps-and-platforms" replace />} />
                <Route path="/produse/agent-ai-personalizat" element={<Navigate to="/servicii/automatizari-si-ai" replace />} />
                <Route path="/en/products/personalized-ai-agent" element={<Navigate to="/en/services/automation-and-ai" replace />} />
                <Route path="/produse/testare-qa-web-mobile" element={<Navigate to="/servicii/qa-testing-web-mobile" replace />} />
                <Route path="/en/products/qa-testing-web-mobile" element={<Navigate to="/en/services/web-mobile-qa-testing" replace />} />
                <Route path="/produse/audit-website" element={<Navigate to="/servicii/audit-website" replace />} />
                <Route path="/en/products/website-audit" element={<Navigate to="/en/services/website-audit" replace />} />
                <Route path="/servicii/logo" element={<Navigate to="/servicii/creare-logo-3d-dinamic-cinematic" replace />} />
                <Route path="/en/services/logo" element={<Navigate to="/en/services/cinematic-dynamic-3d-logo-design" replace />} />
                <Route path="/parteneri" element={<Partners />} />
                <Route path="/en/partners" element={<Partners />} />
                {FEATURES.biblioteca && (
                  <>
                    <Route path="/biblioteca" element={<ProtectedRoute dashboard={false}><Biblioteca /></ProtectedRoute>} />
                    <Route path="/en/library" element={<ProtectedRoute dashboard={false}><Biblioteca /></ProtectedRoute>} />
                  </>
                )}
                <Route path="/mentenanta-si-colaborari" element={<MaintenancePartnerships />} />
                <Route path="/en/maintenance-and-partnerships" element={<MaintenancePartnerships />} />
                <Route path="/pachete-mentenanta" element={<Navigate to="/mentenanta-si-colaborari" replace />} />
                <Route path="/en/care-plans" element={<Navigate to="/en/maintenance-and-partnerships" replace />} />

                <Route path="/despre" element={<Navigate to="/despre-noi" replace />} />
                <Route path="/despre-si-portofoliu" element={<Navigate to="/servicii/website-prezentare-profesional#portofoliu" replace />} />
                <Route path="/despre-noi" element={<AboutUs />} />
                <Route path="/en/about" element={<AboutUs />} />
                <Route path="/cariere" element={<Careers />} />
                <Route path="/en/careers" element={<Careers />} />
                <Route path="/portofoliu" element={<Portfolio />} />
                <Route path="/en/portfolio" element={<Portfolio />} />
                <Route path="/exemple/flawlesstudio" element={<Navigate to="/portofoliu#wellness" replace />} />
                <Route path="/exemple/retuvo" element={<Navigate to="/portofoliu#servicii" replace />} />
                <Route path="/blog" element={<Blog />} />
                <Route path="/blog/:slug" element={<Blog />} />
                <Route path="/en/blog" element={<Blog />} />
                <Route path="/en/blog/:slug" element={<Blog />} />
                <Route path="/noutati" element={<Navigate to="/blog" replace />} />
                <Route path="/examples/:slug" element={<ExamplePage />} />

                <Route path="/checkout" element={<Checkout />} />
                <Route path="/cos" element={<Navigate to="/checkout" replace />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/autentificare" element={<Auth />} />
                <Route path="/staff" element={<Auth key="staff" staffPage />} />
                <Route path="/admin" element={<Auth key="staff" staffPage />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route
                  path="/profil"
                  element={
                    <ProtectedRoute>
                      <Profile />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/finance"
                  element={
                    <ProtectedRoute>
                      <Finance />
                    </ProtectedRoute>
                  }
                />
                <Route path="/403" element={<ErrorPage variant="403" />} />
                <Route path="/500" element={<ErrorPage variant="500" />} />
                <Route path="/mentenanta" element={<ErrorPage variant="maintenance" />} />
                <Route path="/offline" element={<ErrorPage variant="offline" />} />
                <Route path="/unsubscribe" element={<Unsubscribe />} />
                <Route
                  path="/intern"
                  element={
                    <ProtectedRoute>
                      <InternHome />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/intern/blog"
                  element={
                    <ProtectedRoute>
                      <InternBlog />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/intern/servicii"
                  element={
                    <ProtectedRoute>
                      <ServiciiAvyronOs />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/intern/produse"
                  element={
                    <ProtectedRoute>
                      <ProduseAvyronOs />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/intern/ai-os"
                  element={
                    <ProtectedRoute>
                      <AiOsConsole />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/intern/ai-projects"
                  element={
                    <ProtectedRoute>
                      <AiProjects />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/intern/ai-projects/:slug"
                  element={
                    <ProtectedRoute>
                      <AiProjectPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/intern/avy-engine"
                  element={
                    <ProtectedRoute>
                      <AvyEngine />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/intern/projects"
                  element={<Navigate to="/intern" replace />}
                />
                <Route
                  path="/intern/projects/:slug"
                  element={
                    <ProtectedRoute>
                      <ProjectPage />
                    </ProtectedRoute>
                  }
                />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </RouteTransition>
          </Suspense>
          </RouteErrorBoundary>
        </AppHostGuard>
        {!surveyHost&&!servicePreview && <CookieBanner />}
      {!surveyHost&&!servicePreview && <DeferredGlobalUi />}
    </AccountCartProvider></FreeExports></BrowserRouter></AuthProvider>
  </LanguageProvider>;
};

export default App;
