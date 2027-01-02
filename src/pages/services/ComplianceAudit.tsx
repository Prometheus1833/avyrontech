import ServiceContentProvider from "@/components/services/ServiceContentProvider";
import {useServicePageContent} from "@/hooks/useServicePageContent";
import {AUDIT_HERO} from "@/data/managedServiceCopy/inline-audit";
import { useState, useEffect, useRef, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowDown, ArrowRight, Plus, ScanLine } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import { apiUrl } from "@/lib/apiBase";
import { cfAuth } from "@/lib/cfAuth";
import { publicFormRequest } from "@/lib/publicFormRequest";
import { setPageMeta, setJsonLd } from "@/lib/seo";
import { SERVICE_ROUTES } from "@/data/serviceRoutes";
import Footer from "@/components/site/Footer";
import LangSwitch from "@/components/site/LangSwitch";
import PageBackLink from "@/components/site/PageBackLink";
import Turnstile from "@/components/site/Turnstile";
import {
  publicPage,
  type AuditPreview,
  type AuditReport,
  type AuditTicket,
} from "@/shared/complianceAudit";
import AuditResults from "./audit/AuditResults";
import AuditContact from "./audit/AuditContact";
import artSmall from "@/assets/audit-wave-840.webp";
import artMedium from "@/assets/audit-wave-1920.webp";
import artLarge from "@/assets/audit-wave-3840.webp";
import "./audit/compliance.css";

import {origin as productOrigin} from "@/shared/webmetry";
type AccountReport = {
  webmetry?: boolean;
  preview: AuditPreview;
  report: AuditReport | null;
  orderId: string | null;
  price: number;
};
const base = "/api/compliance/account/";
function receiptFor(id: string) {
  try {
    return sessionStorage.getItem("avy.audit." + id);
  } catch {
    return null;
  }
}
function ComplianceAudit() {
  const texts = useServicePageContent("audit","hero",AUDIT_HERO);
  const { lang } = useLang(),
    ro = lang === "ro",
    copy = texts[lang],
    path = SERVICE_ROUTES.audit[lang];
  const nav = useNavigate(),
    loc = useLocation(),
    { user, loading } = useAuth();
  const query = new URLSearchParams(loc.search);
  const previewMode=query.has("servicePreview");
  const id = previewMode ? "" : query.get("report") || "";
  const [offer, setOffer] = useState<{
    price: number;
    maxPages: number;
  } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch(apiUrl("/api/public/compliance/offer"), { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { price: number; maxPages: number };
        if (
          Number.isSafeInteger(data.price) &&
          data.price >= 0 &&
          Number.isInteger(data.maxPages) &&
          data.maxPages >= 1 &&
          data.maxPages <= 3
        )
          setOffer(data);
      })
      .catch(() => {});
    return () => controller.abort();
  }, []);
  const [url, setUrl] = useState(""),
    [extra, setExtra] = useState<string[]>([]),
    [trap, setTrap] = useState(""),
    [token, setToken] = useState(""),
    [reset, setReset] = useState(0);
  const [ticket, setTicket] = useState<AuditTicket | null>(() => {
      try {
        const stored = JSON.parse(
          sessionStorage.getItem("avy.audit.preview") || "null",
        ) as AuditTicket | null;
        return stored?.id === id && stored.preview.at > Date.now() - 86400_000
          ? stored
          : null;
      } catch {
        return null;
      }
    }),
    [account, setAccount] = useState<
      (AccountReport & { owner: string; id: string }) | null
    >(null);
  const [busy, setBusy] = useState(false),
    [elapsed, setElapsed] = useState(0),
    [preparing, setPreparing] = useState(false),
    [error, setError] = useState(""),
    [accountError, setAccountError] = useState(""),
    [ordering, setOrdering] = useState(false),
    [refresh, setRefresh] = useState(0);
  const lock = useRef(false),
    orderLock = useRef(false);
  const own =
    account && account.owner === user?.id && account.id === id ? account : null;
  const local = ticket?.id === id ? ticket : null,
    view = own?.preview ?? local?.preview,
    price = own?.price ?? local?.price ?? 0;
  useEffect(() => {
    setPageMeta({
      title: copy.title + " | AVYRON",
      description: copy.desc,
      path,
      alternates: {
        ...SERVICE_ROUTES.audit,
        "x-default": SERVICE_ROUTES.audit.ro,
      },
      locale: ro ? "ro_RO" : "en_US",
    });
    setJsonLd("compliance-audit", {
      "@context": "https://schema.org",
      "@type": "Service",
      name: copy.title,
      description: copy.desc,
      url: "https://avyron.ro" + path,
      provider: { "@type": "Organization", name: "AVYRON" },
    });
  }, [copy, path, ro]);
  useEffect(() => {
    if (!busy) return;
    const start = Date.now();
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - start) / 1000)),
      250,
    );
    return () => clearInterval(timer);
  }, [busy]);
  useEffect(() => {
    let active = true;
    setAccount(null);
    setAccountError("");
    if (!id || !user || loading) return;
    const owner = user.id;
    async function load() {
      const receipt = local?.receipt || receiptFor(id);
      if (receipt)
        await cfAuth.request(base + id + "/claim", {
          method: "POST",
          body: JSON.stringify({ receipt }),
        });
      const data = await cfAuth.request<AccountReport>(base + id);
      if (active) setAccount({ ...data, owner, id });
    }
    void load().catch(() => {
      if (active)
        setAccountError(
          ro
            ? "Raportul nu a putut fi deschis în acest cont."
            : "The report could not be opened in this account.",
        );
    });
    return () => {
      active = false;
    };
  }, [id, user, loading, local, ro, refresh]);
  async function scan(e: FormEvent) {
    e.preventDefault();
    if (lock.current || previewMode) return;
    setError("");
    let first: string, pages: string[];
    try {
      first = publicPage(url);
      pages = extra.filter((v) => v.trim()).map((v) => publicPage(v, first));
    } catch {
      setError(
        ro
          ? "Introdu adrese publice de pe același site, fără parametri sau fragmente."
          : "Enter public URLs on the same origin, without query strings or fragments.",
      );
      return;
    }
    if (!token) {
      setError(
        ro
          ? "Confirmă verificarea anti-spam."
          : "Complete the anti-spam check.",
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setPreparing(false);
    setElapsed(0);
    try {
      const { response, body } = await publicFormRequest<
        AuditTicket & { error?: { code: string }; limit?: number }
      >(
        apiUrl("/api/public/compliance/scan"),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: first,
            pages,
            lang,
            token,
            company_url: trap,
          }),
        },
        60_000,
      );
      if (!response.ok || !body.preview || !body.id) {
        const code = body.error?.code;
        if (code === "page_limit")
          throw Error(
            (ro
              ? "Limita de pagini pe scanare este "
              : "The page limit per scan is ") +
              body.limit +
              ".",
          );
        if (code === "rate_limited")
          throw Error(
            ro
              ? "Cota de scanare a fost atinsă. Revino mai târziu."
              : "The scan quota has been reached. Please try later.",
          );
        if (code === "challenge")
          throw Error(
            ro
              ? "Repetă verificarea anti-spam."
              : "Repeat the anti-spam check.",
          );
        throw Error(
          ro
            ? "Sursele nu au returnat măsurători utilizabile. Poți reîncerca mai târziu."
            : "The sources returned no usable measurements. Please try again later.",
        );
      }
      setPreparing(true);
      try {
        const prepared = await publicFormRequest<{ summary: string }>(
          apiUrl("/api/public/compliance/" + body.id + "/prepare"),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ receipt: body.receipt }),
          },
          8000,
        );
        if (prepared.response.ok && prepared.body.summary)
          body.preview.summary = prepared.body.summary;
      } catch {
        /* The measured summary from the scan is ready even if prioritization times out. */
      }
      setTicket(body);
      try {
        sessionStorage.setItem("avy.audit." + body.id, body.receipt);
        sessionStorage.setItem("avy.audit.preview", JSON.stringify(body));
      } catch {
        /* In-memory receipt remains usable. */
      }
      nav(path + "?report=" + body.id + "#audit-results", { replace: true });
      requestAnimationFrame(() =>
        document.querySelector("#audit-results")?.scrollIntoView(),
      );
    } catch (e) {
      setError(
        e instanceof Error &&
          !(e instanceof DOMException) &&
          ![
            "invalid_response",
            "request_timeout",
            "Failed to fetch",
            "Load failed",
          ].includes(e.message)
          ? e.message
          : ro
            ? "Scanarea nu a putut fi încheiată în timpul disponibil. Reîncearcă."
            : "The scan did not finish in time. Please retry.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
      setToken("");
      setReset((v) => v + 1);
    }
  }
  async function order() {
    if (orderLock.current) return;
    orderLock.current = true;
    setOrdering(true);
    setAccountError("");
    try {
      const result = await cfAuth.request<{ orderId: string }>(
        base + id + "/order",
        { method: "POST", body: JSON.stringify({ price }) },
      );
      nav("/checkout?order=" + encodeURIComponent(result.orderId));
    } catch {
      setAccountError(
        ro
          ? "Oferta nu mai este disponibilă la acest tarif. Actualizează raportul."
          : "The offer is no longer available at this price. Refresh the report.",
      );
    } finally {
      orderLock.current = false;
      setOrdering(false);
    }
  }
  const authLinks = (
    <div className="audit-links">
      <Link
        className="audit-primary"
        to="/auth"
        state={{ from: path + "?report=" + id + "#audit-results" }}
      >
        {ro ? "Intră în cont" : "Sign in"}
      </Link>
      <Link
        to="/auth?tab=register"
        state={{ from: path + "?report=" + id + "#audit-results" }}
      >
        {ro ? "Creează un cont" : "Create an account"}
      </Link>
    </div>
  );
  return (
    <>
      <main className="compliance">
        <header className="audit-nav">
          <PageBackLink
            to={SERVICE_ROUTES.home[lang]}
            label={ro ? "Servicii AVYRON" : "AVYRON services"}
          />
          <LangSwitch />
        </header>
        <section className="audit-hero">
          <img
            className="audit-wave"
            width={1920}
            height={810}
            alt=""
            src={artMedium}
            srcSet={
              artSmall +
              " 840w, " +
              artMedium +
              " 1920w, " +
              artLarge +
              " 3840w"
            }
            sizes="100vw"
            fetchPriority="high"
          />
          <div>
            <span className="audit-kicker">
              <ScanLine size={17} aria-hidden /> AVYRON •{" "}
              {ro ? "Laborator web" : "Web lab"}
            </span>
            <h1>{copy.title}</h1>
            <p>{copy.lead}</p>
            <a className="audit-primary" href="#audit-scan">
              {ro ? "Începe scanarea gratuită" : "Start your free scan"}{" "}
              <ArrowDown size={16} />
            </a>
          </div>
        </section>
        <div className="audit-body">
          <section className="audit-intro">
            <h2>
              {ro
                ? "Un traseu real, patru perspective."
                : "One real journey, four perspectives."}
            </h2>
            <p>
              {ro
                ? "Scanează o pagină publică pe care ai permisiunea să o testezi. De exemplu, dacă formularul are un câmp fără etichetă, identifică acel câmp, adaugă eticheta și repetă proba cu tastatura și un cititor de ecran. Raportul automat nu certifică respectarea WCAG."
                : "Scan a public page you have permission to test. If the report flags an unlabelled field, locate it, add a label and repeat the task with a keyboard and a screen reader. An automated report cannot certify WCAG compliance."}
            </p>
            <details className="audit-method">
              <summary>
                {ro
                  ? "Cum interpretăm măsurătorile"
                  : "How to interpret the measurements"}
              </summary>
              <p>
                {ro
                  ? "Performanța simulată și experiența vizitatorilor sunt măsurate separat. La accesibilitate, testele automate acoperă o parte din WCAG 2.2. Pentru calitatea produsului, folosim ISO/IEC 25010 ca reper pentru verificarea umană. Obligațiile de accesibilitate depind de serviciu și de organizație."
                  : "Simulated speed and real visitor experience are measured separately. Automated accessibility tests cover part of WCAG 2.2. ISO/IEC 25010 guides the subsequent product quality review. Accessibility obligations depend on the service and the organization."}
              </p>
              <div className="audit-links">
                {Object.entries({
                  "PageSpeed Insights":
                    "https://developers.google.com/speed/docs/insights/v5/about",
                  "Core Web Vitals": "https://web.dev/articles/vitals",
                  "WCAG 2.2": "https://www.w3.org/TR/WCAG22/",
                  "UE 2016/2102":
                    "https://eur-lex.europa.eu/eli/dir/2016/2102/oj",
                  "UE 2019/882":
                    "https://eur-lex.europa.eu/eli/dir/2019/882/oj",
                  "ISO/IEC 25010": "https://www.iso.org/standard/78176.html",
                }).map(([name, href]) => (
                  <a key={name} href={href}>
                    {name}
                  </a>
                ))}
              </div>
            </details>
          </section>
          <section id="audit-scan" className="audit-panel audit-scan">
            <h2>
              {ro ? "Ce pagină analizăm?" : "Which page should we check?"}
            </h2>
            <p>
              {ro
                ? "Scanarea și prioritățile sunt gratuite."
                : "The scan and its priorities are free."}{" "}
              {offer && offer.price > 0
                ? (ro ? "Raport integral opțional" : "Optional full report") +
                  " · " +
                  offer.price / 100 +
                  " RON"
                : ro
                  ? "Raportul integral se achiziționează separat."
                  : "The full report is purchased separately."}
            </p>
            <form onSubmit={scan}>
              <fieldset disabled={busy || previewMode}>
                <label>
                  {ro ? "Adresa website-ului" : "Website address"}
                  <input
                    required
                    maxLength={1024}
                    inputMode="url"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="exemplu.ro"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                  />
                </label>
                {extra.map((v, i) => (
                  <label key={i}>
                    {ro ? "Pagină suplimentară" : "Additional page"} {i + 1}
                    <span className="audit-extra">
                      <input
                        placeholder="/contact"
                        value={v}
                        maxLength={1024}
                        onChange={(e) =>
                          setExtra(
                            extra.map((s, n) => (n === i ? e.target.value : s)),
                          )
                        }
                      />
                      <button
                        type="button"
                        className="audit-text"
                        onClick={() =>
                          setExtra(extra.filter((_, n) => n !== i))
                        }
                      >
                        {ro ? "Elimină" : "Remove"}
                      </button>
                    </span>
                  </label>
                ))}
                {extra.length < (offer?.maxPages ?? 3) - 1 && (
                  <button
                    type="button"
                    className="audit-text"
                    onClick={() => setExtra([...extra, ""])}
                  >
                    <Plus size={16} />
                    {ro ? "Adaugă o pagină" : "Add a page"}
                  </button>
                )}
                <input
                  className="audit-trap"
                  aria-hidden="true"
                  tabIndex={-1}
                  autoComplete="off"
                  value={trap}
                  onChange={(e) => setTrap(e.target.value)}
                />
                <small>
                  {ro
                    ? "Adresele publice sunt trimise către Google PageSpeed Insights, validatorul HTML W3C și Microlink. Folosește pagini fără date personale."
                    : "Public URLs are sent to Google PageSpeed Insights, the W3C HTML validator and Microlink. Use pages without personal data."}
                </small>
                <Turnstile
                  action="compliance-scan"
                  onToken={setToken}
                  resetKey={reset}
                  lang={lang}
                />
                <button className="audit-primary">
                  {ro ? "Scanează paginile" : "Scan pages"}
                  <ArrowRight size={17} />
                </button>
              </fieldset>
            </form>
            {busy && (
              <div role="status">
                <p>
                  {preparing
                    ? ro
                      ? "Se pregătesc rezultatele"
                      : "Preparing results"
                    : ro
                      ? "Se analizează paginile"
                      : "Measuring pages"}{" "}
                  · {elapsed} s
                </p>
                <progress
                  aria-label={
                    ro
                      ? "Timp de procesare estimat"
                      : "Estimated processing time"
                  }
                  value={preparing ? 96 : Math.min(87, 5 + elapsed * 1.45)}
                  max={100}
                />
              </div>
            )}
            {error && <p role="alert">{error}</p>}
          </section>
          {own?.webmetry&&<a referrerPolicy="no-referrer" href={productOrigin+(ro?"":"/en")+"/legacy/"+encodeURIComponent(id)}>{ro?"Deschide originalul în Webmetry":"View original in Webmetry"}</a>}
          {view && (
            <AuditResults view={view} lang={lang} full={own?.report ?? null} />
          )}
          {id && !own?.report && (
            <section className="audit-panel">
              <h2>
                {ro
                  ? "Raportul complet în contul tău"
                  : "The full report in your account"}
              </h2>
              <p>
                {ro
                  ? "Conectează-te sau creează un cont din acest browser în 24 de ore pentru a păstra scanarea. Raportul contra cost include inventarul verificărilor și dovezile pe fiecare pagină."
                  : "Sign in or create an account in this browser within 24 hours to keep your scan. The paid report includes the check inventory and page-level evidence."}
              </p>
              {price > 0 && (
                <small>
                  {ro ? "Tarif integral" : "Full report price"} · {price / 100}{" "}
                  RON
                </small>
              )}
              {!loading && !user ? (
                authLinks
              ) : own?.orderId ? (
                <Link
                  className="audit-primary"
                  to={"/checkout?order=" + own.orderId}
                >
                  {ro ? "Deschide comanda" : "Open order"}
                </Link>
              ) : user && own && price > 0 ? (
                <button
                  className="audit-primary"
                  disabled={ordering}
                  onClick={order}
                >
                  {ro ? "Continuă la plată" : "Continue to checkout"} ·{" "}
                  {price / 100} RON
                </button>
              ) : null}
              {view && price === 0 && (
                <small>
                  {ro
                    ? "Raportul pentru această scanare nu este disponibil momentan la vânzare."
                    : "The full report for this scan is currently unavailable for purchase."}
                </small>
              )}
              {user && (
                <button
                  className="audit-text"
                  onClick={() => setRefresh((v) => v + 1)}
                >
                  {ro ? "Actualizează raportul" : "Refresh report"}
                </button>
              )}
              {accountError && <p role="alert">{accountError}</p>}
            </section>
          )}
          {view && <AuditContact key={id} url={view.url} id={id} lang={lang} />}
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function ManagedComplianceAudit() {
  return <ServiceContentProvider><ComplianceAudit/></ServiceContentProvider>;
}
