import { useLocation } from "react-router-dom";
import { briefTopics } from "@/shared/briefTopics";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Globe,
  Layers,
  ShieldCheck,
  Sparkles,
  ShoppingBag,
  BookOpen,
  AppWindow,
  Bot,
  Palette,
  Box,
  CalendarDays,
  Megaphone,
  ClipboardCheck,
  Wrench,
  Search,
  type LucideIcon,
} from "lucide-react";
import Footer from "@/components/site/Footer";
import { SERVICE_ROUTES as routes } from "@/data/serviceRoutes";
import SurveyShell from "@/components/surveys/SurveyShell";
import Turnstile from "@/components/site/Turnstile";
import { seedTemplates } from "@/shared/surveys/templates";
import {
  hiddenPublicTemplates,
  seedPresentations,
  type SurveyPresentation,
} from "@/shared/surveys/catalog";
import { surveyRequest, surveyMessage } from "@/lib/surveysApi";
import { breadcrumbLd, organizationLd, webSiteLd } from "@/lib/structuredData";
import { setJsonLd, setPageMeta } from "@/lib/seo";

type PublicTemplate = {
  id: string;
  title: string;
  service: string;
  description: string;
  presentation?: SurveyPresentation;
};
const icons: Record<string, LucideIcon> = {
  website: Globe,
  ecommerce: ShoppingBag,
  blog: BookOpen,
  application: AppWindow,
  ai: Bot,
  branding: Palette,
  ads: Megaphone,
  logo3d: Box,
  subscription: CalendarDays,
  qa: ClipboardCheck,
  maintenance: Wrench,
  audit: Search,
};
const servicePaths = (lang: "en" | "ro"): Record<string, string> => ({
  website: routes.website[lang],
  subscription: routes.websiteSubscription[lang],
  ecommerce: routes.onlineStore[lang],
  application: routes.apps[lang],
  ai: routes.automationAi[lang],
  ads: routes.digitalMarketing[lang],
  logo3d: routes.logo3d[lang],
  branding: routes.socialIdentity[lang],
  blog: routes.professionalBlog[lang],
  qa: routes.qa[lang],
  audit: routes.audit[lang],
  maintenance:
    lang === "ro"
      ? "/mentenanta-si-colaborari"
      : "/en/maintenance-and-partnerships",
});
const order = new Map(
  Object.keys(servicePaths("ro")).map((id, index) => [id, index]),
);
const ordered = (items: PublicTemplate[]) =>
  [...items].sort(
    (a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity),
  );
const initialTemplates: PublicTemplate[] = ordered(
  seedTemplates
    .filter((t) => !hiddenPublicTemplates.has(t.id))
    .map(({ id, template }) => ({
      id,
      title: template.title,
      service: template.service,
      description: template.description,
      presentation: seedPresentations[id],
    })),
);

export default function SurveyLanding() {
  const { pathname, search } = useLocation();
  const en = pathname.startsWith("/en/");
  const services = servicePaths(en ? "en" : "ro");
  const requested = new URLSearchParams(search).get("service");
  const [selected, setSelected] = useState(
    () => initialTemplates.find((t) => t.id === requested)?.id ?? "website",
  );
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reset, setReset] = useState(0);
  const [available, setTemplates] =
    useState<PublicTemplate[]>(initialTemplates);
  const [ready, setReady] = useState(false);
  const detailRef = useRef<HTMLElement>(null);
  const campaign = new URLSearchParams(search).get("campaign") || undefined;

  const templates: PublicTemplate[] = en
    ? available.flatMap(({ id }) => {
        if (!Object.prototype.hasOwnProperty.call(briefTopics, id)) return [];
        const [service, description, ...steps] =
          briefTopics[id as keyof typeof briefTopics];
        return [
          {
            id,
            title: service,
            service,
            description,
            presentation: {
              steps,
              summary: description,
              description,
              features: [],
              fit: "",
              outcome: "",
              cta: "",
            },
          },
        ];
      })
    : available;

  useEffect(() => {
    const path = en ? "/en/surveys" : "/surveys";
    const title = en
      ? "Project brief for digital services | AVYRON Smart Surveys"
      : "Brief de proiect pentru servicii digitale | AVYRON Smart Surveys";
    const description = en
      ? "Choose a website, store, app or marketing brief. Review three questions for your project and take them to the AVYRON quote form in English."
      : "Alege serviciul AVYRON și descrie proiectul prin întrebări adaptate afacerii tale. Salvează brieful și continuă când vrei, prin linkul privat.";
    setPageMeta({
      title,
      description,
      path,
      alternates: { ro: "/surveys", en: "/en/surveys" },
    });
    setJsonLd("organization", organizationLd);
    setJsonLd("website", webSiteLd);
    setJsonLd(
      "breadcrumb",
      breadcrumbLd([
        { name: en ? "Home" : "Acasă", path: en ? "/en" : "/" },
        { name: en ? "Project brief" : "Brief de proiect", path },
      ]),
    );
    setJsonLd("survey-page", {
      "@type": "WebPage",
      "@id": "https://avyron.ro" + path + "#webpage",
      url: "https://avyron.ro" + path,
      name: title,
      description,
      inLanguage: en ? "en" : "ro-RO",
      isPartOf: { "@id": "https://avyron.ro/#website" },
    });
    // The static snapshot uses the seed catalog. Only a browser can refresh it from D1.
    if (import.meta.env.SSR || en) return;
    let active = true;
    setReady(false);
    setError("");
    surveyRequest<{ data: PublicTemplate[]; campaign?: string }>(
      `templates${campaign ? "?campaign=" + encodeURIComponent(campaign) : ""}`,
    )
      .then((r) => {
        if (!active) return;
        setTemplates(ordered(r.data));
        setSelected(
          (current) =>
            r.campaign ||
            (r.data.some((t) => t.id === current) ? current : r.data[0]?.id) ||
            "",
        );
        if (!r.data.length)
          setError(
            "Nu sunt chestionare disponibile momentan. Ne poți contacta direct.",
          );
        setReady(r.data.length > 0);
      })
      .catch((e) => {
        if (!active) return;
        if (campaign) {
          setTemplates([]);
          setSelected("");
        }
        setError(surveyMessage(e));
      });
    return () => {
      active = false;
    };
  }, [campaign, en]);

  const choose = (id: string) => {
    setSelected(id);
    requestAnimationFrame(() => {
      const top = detailRef.current?.getBoundingClientRect().top;
      if (
        !window.matchMedia("(max-width: 700px)").matches &&
        top !== undefined &&
        top >= 0 &&
        top < window.innerHeight - 100
      )
        return;
      detailRef.current?.focus({ preventScroll: true });
      detailRef.current?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
    });
  };
  const start = async () => {
    setBusy(true);
    setError("");
    try {
      const storageKey = `avyron-survey-start:${campaign || selected}`;
      let requestKey = sessionStorage.getItem(storageKey);
      if (!requestKey) {
        requestKey = crypto.randomUUID();
        sessionStorage.setItem(storageKey, requestKey);
      }
      const attribution = Object.fromEntries(
        [...new URLSearchParams(window.location.search)].filter(([k]) =>
          k.startsWith("utm_"),
        ),
      );
      const result = await surveyRequest<{ token: string }>("start", {
        template: selected,
        campaign,
        turnstileToken: token,
        requestKey,
        attribution,
      });
      sessionStorage.removeItem(storageKey);
      window.location.assign(`/s/${result.token}`);
    } catch (e) {
      setError(surveyMessage(e));
      setReset((x) => x + 1);
      setToken("");
    } finally {
      setBusy(false);
    }
  };
  const chosen = templates.find((t) => t.id === selected);
  const presentation = chosen?.presentation;
  const steps = presentation?.steps?.length
    ? presentation.steps
    : [
        "Înțelegem contextul proiectului.",
        "Clarificăm prioritățile și materialele disponibile.",
        "Pregătim un brief pentru echipa AVYRON.",
      ];

  return (
    <>
      <SurveyShell landing en={en}>
        <main>
          <section className="survey-hero">
            <div className="survey-hero-copy">
              <p className="survey-eyebrow">
                <span className="survey-live-dot" />{" "}
                {en
                  ? "AVYRON SERVICES \u00b7 PROJECT BRIEF"
                  : "SERVICII AVYRON · BRIEF DE PROIECT"}
              </p>
              <h1>
                {en ? "What should we" : "Ce vrei să"}
                <br />
                <span>{en ? "build together?" : "construim?"}</span>
              </h1>
              <p className="survey-lead">
                {en
                  ? "Select a service to see the questions that help us scope your project and prepare a proposal."
                  : "Alege un serviciu și spune-ne ce vrei să obții. Din răspunsurile tale pregătim brieful pentru echipa AVYRON."}
              </p>
              <p className="survey-hero-note">
                {en
                  ? "Take the questions to our enquiry form, add your answers and review them before you send."
                  : "Un interviu scurt, adaptat răspunsurilor tale. Fără cont, fără presiune. Îl poți continua în ritmul tău."}
              </p>
              <a className="survey-button primary" href="#alege">
                {en ? "Choose a service" : "Alege serviciul"}{" "}
                <ArrowRight size={19} />
              </a>
              <div className="survey-trust">
                <span>
                  <Check size={15} />
                  {en ? "Service-specific questions" : "Se adaptează la tine"}
                </span>
                <span>
                  <ShieldCheck size={15} />
                  {en ? "Private enquiry" : "Răspunsuri private"}
                </span>
              </div>
            </div>
            <div className="survey-orbit" aria-hidden="true">
              <div className="orbit-ring r1" />
              <div className="orbit-ring r2" />
              <div className="orbit-ring r3" />
              <div className="orbit-core">
                A<span>AVYRON</span>
              </div>
              <div className="orbit-chip chip1">
                <span>01</span> {en ? "Your ideas" : "Ideile tale"}
              </div>
              <div className="orbit-chip chip2">
                <Sparkles size={16} />{" "}
                {en ? "A clearer scope" : "Mai multă claritate"}
              </div>
              <div className="orbit-chip chip3">
                <Check size={16} />{" "}
                {en ? "Your project brief" : "Un brief pentru echipă"}
              </div>
              <span className="orbit-caption">
                {en ? "FROM IDEA TO BRIEF" : "DE LA CONVERSAȚIE LA DIRECȚIE"}
              </span>
            </div>
          </section>
          <section className="survey-choice-section" id="alege">
            <div className="survey-section-heading">
              <div>
                <p className="survey-eyebrow">
                  {en ? "AVYRON PROJECT BRIEFS" : "CHESTIONARE AVYRON"}
                </p>
                <h2>
                  {en ? "Choose a project brief" : "Alege brieful potrivit"}
                </h2>
              </div>
              <p>
                {en ? "Preview the questions" : "Vezi ce întrebări te așteaptă"}
                <br />
                {en ? "before you start." : "și ce vei putea clarifica."}
              </p>
            </div>
            <div className="survey-selection">
              <div
                className="survey-service-grid"
                aria-label={en ? "Project briefs" : "Opțiuni de brief"}
              >
                {templates.map((template) => {
                  const Icon = icons[template.id] || Layers;
                  return (
                    <button
                      type="button"
                      key={template.id}
                      className={`survey-service ${template.id === selected ? "selected" : ""}`}
                      onClick={() => choose(template.id)}
                      disabled={!!campaign}
                      aria-pressed={template.id === selected}
                      aria-controls="brief-details"
                    >
                      <span className="service-icon">
                        <Icon size={22} />
                      </span>
                      <span className="survey-service-copy">
                        <strong>{template.service}</strong>
                        <em>
                          {template.presentation?.summary ||
                            template.description}
                        </em>
                        {!!template.presentation?.features?.length && (
                          <span className="survey-service-features">
                            {template.presentation.features.map((feature) => (
                              <span key={feature}>{feature}</span>
                            ))}
                          </span>
                        )}
                        <span className="survey-service-discover">
                          {template.id === selected
                            ? en
                              ? "View selected brief"
                              : "Vezi brieful ales"
                            : en
                              ? "Explore brief"
                              : "Descoperă brieful"}{" "}
                          <ArrowUpRight size={13} />
                        </span>
                      </span>
                      <span className="service-check" aria-hidden="true">
                        {template.id === selected ? (
                          <Check size={16} />
                        ) : (
                          <ArrowUpRight size={16} />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
              <aside
                id="brief-details"
                ref={detailRef}
                tabIndex={-1}
                aria-labelledby="brief-title"
                className="survey-start-card"
              >
                {error && (
                  <p role="alert" className="survey-error">
                    {error}
                  </p>
                )}
                {chosen && (
                  <>
                    <span className="survey-eyebrow">
                      {en ? "YOUR PROJECT BRIEF" : "BRIEF PERSONALIZAT"}
                    </span>
                    <h3 id="brief-title" aria-live="polite">
                      {chosen?.service}
                    </h3>
                    <p>{presentation?.description || chosen.description}</p>
                    {services[chosen.id] && (
                      <a
                        className="survey-details-link"
                        href={services[chosen.id]}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {en
                          ? "Explore this service"
                          : "Detalii despre serviciu"}{" "}
                        <ArrowUpRight size={15} />
                      </a>
                    )}
                    {presentation?.fit && (
                      <div className="survey-fit">
                        <h4>Potrivit pentru</h4>
                        <p>{presentation.fit}</p>
                      </div>
                    )}
                    <h4 className="survey-detail-label">
                      {en
                        ? "What to include in your enquiry"
                        : "Ce clarificăm împreună"}
                    </h4>
                    <ol>
                      {steps.map((step, index) => (
                        <li key={step}>
                          <span>{String(index + 1).padStart(2, "0")}</span>
                          {step}
                        </li>
                      ))}
                    </ol>
                    {presentation?.outcome && (
                      <div className="survey-outcome">
                        <Sparkles size={18} />
                        <div>
                          <h4>Cu ce rămâi după brief</h4>
                          <p>{presentation.outcome}</p>
                        </div>
                      </div>
                    )}
                    {en ? (
                      <>
                        <a
                          className="survey-button primary"
                          href={
                            "/en?brief=" +
                            encodeURIComponent(chosen.id) +
                            "#cta"
                          }
                        >
                          Continue to the enquiry form
                          <ArrowRight size={18} />
                        </a>
                        <small>
                          Answer in the message field. Please leave out
                          passwords and private client data.
                        </small>
                        <a
                          className="survey-compare"
                          href={
                            "/surveys?service=" +
                            encodeURIComponent(chosen.id) +
                            "#brief-details"
                          }
                          hrefLang="ro"
                        >
                          Use the Romanian interview with autosave
                        </a>
                      </>
                    ) : (
                      <>
                        <div className="survey-saving-note">
                          <ShieldCheck size={17} />
                          <span>
                            Progres salvat automat.
                            <br />
                            Link privat pentru reluare.
                          </span>
                        </div>
                        <Turnstile
                          action="survey-start"
                          onToken={setToken}
                          resetKey={reset}
                        />
                        <button
                          className="survey-button primary"
                          onClick={() => void start()}
                          disabled={busy || !token || !ready}
                        >
                          {busy
                            ? "Pregătim interviul…"
                            : presentation?.cta || "Începe brief-ul"}
                          <ArrowRight size={18} />
                        </button>
                        <small>
                          Poți reveni la întrebările opționale. Trimiterea
                          briefului nu reprezintă o comandă.
                        </small>
                      </>
                    )}
                    {!campaign && (
                      <a className="survey-compare" href="#alege">
                        {en
                          ? "Compare other briefs \u2191"
                          : "Compară celelalte opțiuni ↑"}
                      </a>
                    )}
                  </>
                )}
              </aside>
            </div>
          </section>
          <section className="survey-more">
            <h2>
              {en
                ? "Looking for something you can use right away?"
                : "Cauți o soluție pe care să o folosești direct?"}
            </h2>
            {en ? (
              <p>
                Explore <a href="/en/products">digital products</a>, create in{" "}
                <a href="/en/studio">AVY Studio</a> or try our{" "}
                <a href="/en/tools">online tools</a>.
              </p>
            ) : (
              <p>
                Explorează <a href="/produse">produsele digitale</a>, creează în{" "}
                <a href="/studio">AVY Studio</a> sau încearcă{" "}
                <a href="/unelte">uneltele AVYRON</a>.
              </p>
            )}
            <p>
              {en ? "Prefer to talk?" : "Preferi să discutăm?"}{" "}
              <a
                href="https://wa.me/40734605055"
                target="_blank"
                rel="noopener noreferrer"
              >
                {en ? "Message us on WhatsApp" : "Scrie-ne pe WhatsApp"}
              </a>
              .
            </p>
          </section>
        </main>
      </SurveyShell>
      <Footer />
    </>
  );
}
