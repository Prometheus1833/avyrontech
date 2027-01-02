import { useState, useRef, useEffect, type ReactNode } from "react";
import { X, ArrowUpRight } from "lucide-react";
import {
  modules,
  type Lang,
  type DocumentView,
  type Module,
  type Check,
} from "@/shared/webmetry";
import { rules, rank } from "@/shared/webmetryRules";
import { loopback } from "./transport";
import { record } from "./events";
import { examples, statusText, type Text } from "./content";

export function Drawer({
  title,
  children,
  close,
  t,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  t: Text;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [full, expand] = useState(false);
  useEffect(() => {
    const dialog = ref.current!,
      previous = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previous instanceof HTMLElement)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="wm-panel-title"
      className={full ? "expanded" : ""}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dialogHead">
        <strong id="wm-panel-title">{title}</strong>
        <button className="expand" onClick={() => expand(!full)}>
          {full ? t("Restrânge", "Collapse") : t("Extinde", "Expand")}
        </button>
        <button onClick={close} aria-label={t("Închide", "Close")}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
type Props = { doc: DocumentView; lang: Lang; t: Text };
const format = (v: number | undefined, lang: Lang, unit = "") =>
  v == null ? "—" : v.toLocaleString(lang) + unit;
export function Evidence({
  checks,
  lang,
  t,
  doc,
}: { checks: Check[] } & Props) {
  const x = checks[0],
    rule = rules[x.rule],
    override = doc.overrides?.[x.rule];
  return (
    <article className={"item " + x.state}>
      <small>
        {statusText(x.state, t)} · {rule.method} · v{rule.version}
      </small>
      <h3>
        {override?.[lang] || rule[lang]}{" "}
        {checks.length > 1 && "× " + checks.length}
      </h3>
      {x.state !== "pass" && x.state !== "na" && <p>{rule.fix[lang]}</p>}
      <details
        onToggle={(e) => {
          if (e.currentTarget.open) record("proof_opened");
        }}
      >
        <summary>{t("Vezi dovada", "View evidence")}</summary>
        {checks.map((c, i) => (
          <p key={i}>
            {c.url} {c.target && " → " + c.target}
            <br />
            <code>{c.evidence}</code>
          </p>
        ))}
      </details>
      <details>
        <summary>{t("Pentru dezvoltator", "For developers")}</summary>
        <p>
          {x.rule} · {rule.method} v{rule.version}. {rule.fix[lang]}{" "}
          {t(
            "Repetă verificarea pe aceleași pagini. Documentează rezultatul pentru fiecare.",
            "Repeat the check on the same pages. Document each result.",
          )}
        </p>
      </details>
    </article>
  );
}
export function Explain({
  module,
  doc,
  lang,
  t,
  copy,
}: {
  module: Module;
  doc?: DocumentView;
  lang: Lang;
  t: Text;
  copy?: string;
}) {
  const group = Object.entries(rules).filter(([, v]) => v.module === module);
  const results =
    doc?.checks.filter((c) => rules[c.rule].module === module) || [];
  return (
    <>
      <small>
        {doc
          ? t("Măsurători disponibile", "Available observations")
          : t("Exemplu demonstrativ", "Illustrative example")}
      </small>
      {!doc ? (
        <>
          <h2>{(module === "speed" && copy) || examples[module][lang]}</h2>
          <p>{group[0][1].fix[lang]}</p>
        </>
      ) : (
        <>
          <p>
            {new Date(doc.at).toLocaleString(lang)} · {doc.pages.length} URL
          </p>
          {results.map((c, i) => (
            <Evidence key={i} checks={[c]} doc={doc} lang={lang} t={t} />
          ))}
          {!results.length && (
            <p>
              {doc.full
                ? t(
                    "Nu avem dovezi suficiente. Verifică sursa și reia măsurarea.",
                    "Insufficient evidence. Check the source and retry.",
                  )
                : t(
                    "Rezumatul nu include alte dovezi pentru acest modul.",
                    "No further evidence for this module in the summary.",
                  )}
            </p>
          )}
        </>
      )}
      <h3>{t("Cum verificăm", "How we check")}</h3>
      <p>
        {[...new Set(group.map(([, v]) => v.method))].join(" · ")}.{" "}
        {group.map(([, v]) => v[lang]).join(" · ")}.
      </p>
      <p>
        {
          {
            speed: t(
              "Testul simulat nu descrie toți vizitatorii.",
              "Lab tests cannot represent every visitor.",
            ),
            field: t(
              "Fereastra CrUX rămâne istorică. TBT nu măsoară INP.",
              "The CrUX period is historical. TBT does not measure INP.",
            ),
            access: t(
              "Verificările automate nu certifică accesibilitatea.",
              "Automated checks cannot certify accessibility.",
            ),
            quality: t(
              "Hartă orientativă, fără certificare ISO.",
              "Guidance only, without ISO certification.",
            ),
            seo: t(
              "Accesul tehnic nu confirmă indexarea.",
              "Technical access cannot confirm indexing.",
            ),
            ai: t(
              "Citările, poziția și traficul sunt indicatori diferiți.",
              "Citations, ranking and traffic are separate signals.",
            ),
            journey: t(
              "Verificăm legături publice, fără a trimite formulare.",
              "We inspect public links without submitting forms.",
            ),
            shop: t(
              "Coșul și plata se verifică manual.",
              "Check cart and checkout manually.",
            ),
          }[module]
        }
      </p>
    </>
  );
}
export function Report({ doc, lang, t, client }: { client?: string } & Props) {
  const [device, setDevice] = useState<"mobile" | "desktop">("mobile"),
    [filter, setFilter] = useState("");
  const stats = (x?: import("@/shared/webmetry").Traffic) =>
    x
      ? [
          x.from === x.to ? x.from : x.from + " → " + x.to,
          x.clicks + t(" clicuri", " clicks"),
          x.impressions + t(" afișări", " impressions"),
        ].join(" · ")
      : "—";
  const top = rank(doc.checks, doc.overrides);
  const locale = lang === "ro" ? 0 : 1;
  const dirs = [
    ...new Set(doc.pages.map((p) => new URL(p.url).pathname.split("/")[1])),
  ];
  return (
    <div className="report">
      {client && <h1>{client}</h1>}
      {loopback() && (
        <p>
          <strong>
            {t(
              "Simulare locală · date sintetice",
              "Local simulation · synthetic data",
            )}
          </strong>
        </p>
      )}
      <small>
        {new Date(doc.at).toLocaleString(lang)} · v{doc.version} ·{" "}
        {doc.pages.length} URL
      </small>
      <h2>
        {t("Ce merită să repari prima dată?", "What should you fix first?")}
      </h2>
      {top.length ? (
        <p>
          {t(
            "Mai întâi blocajele de traseu, apoi gravitatea, paginile afectate, certitudinea și efortul.",
            "Journey blockers first, then severity, affected pages, confidence and effort.",
          )}
        </p>
      ) : (
        <p>
          {t(
            "Nu am confirmat probleme în verificările disponibile.",
            "No problems confirmed in the available checks.",
          )}
        </p>
      )}
      {top.slice(0, 3).map((group) => (
        <Evidence key={group[0].rule} checks={group} {...{ doc, lang, t }} />
      ))}
      {!top.length && doc.checks.length > 0 && (
        <Evidence checks={[doc.checks[0]]} {...{ doc, lang, t }} />
      )}
      <h2>{t("Pagini verificate", "Pages checked")}</h2>
      <div className="row controls">
        <select
          aria-label={t("Dispozitiv", "Device")}
          value={device}
          onChange={(e) => setDevice(e.target.value as typeof device)}
        >
          <option value="mobile">{t("Mobil", "Mobile")}</option>
          <option value="desktop">Desktop</option>
        </select>
        <select
          aria-label={t("Director", "Directory")}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">{t("Toate paginile", "All pages")}</option>
          {dirs.map((d) => (
            <option key={d}>/{d}</option>
          ))}
        </select>
      </div>
      {doc.pages
        .filter(
          (p) =>
            !filter || "/" + new URL(p.url).pathname.split("/")[1] === filter,
        )
        .map((p) => {
          const lab = p.lab?.[device],
            field = p.field?.[device];
          return (
            <details key={p.url} className="item" open={doc.pages.length === 1}>
              <summary>
                {p.status ?? "—"} · {p.url}
              </summary>
              <p>
                {p.deep
                  ? t("Selecție aprofundată", "In-depth selection")
                  : t("Eșantion HTML", "HTML sample")}{" "}
                ·{" "}
                {{
                  sales: t("Magazin", "Store"),
                  contact: t("Servicii", "Services"),
                  booking: t("Programări", "Bookings"),
                  info: t("Informare", "Information"),
                }[p.kind] || "—"}
              </p>
              {p.reason && (
                <p>
                  {t(
                    "Acoperire incompletă. Verifică accesul public.",
                    "Incomplete coverage. Check public access.",
                  )}{" "}
                  ({p.reason})
                </p>
              )}
              {p.chain && <p>{p.chain.join(" → ")}</p>}
              {p.deep && (
                <>
                  <h3>
                    PSI · Lighthouse ·{" "}
                    {device === "mobile" ? t("Mobil", "Mobile") : "Desktop"}
                  </h3>
                  {lab ? (
                    <p>
                      {[
                        ["LCP", lab.lcp, " ms"],
                        ["CLS", lab.cls, ""],
                        ["TBT", lab.tbt, " ms"],
                        ["FCP", lab.fcp, " ms"],
                        ["SEO", lab.seo, ""],
                        ["Best Practices", lab.best, ""],
                        ["Performance", lab.performance, ""],
                        ["Accessibility", lab.access, ""],
                      ]
                        .map(
                          ([k, v, u]) =>
                            k + " " + format(v as number, lang, u as string),
                        )
                        .join(" · ")}
                    </p>
                  ) : (
                    <p>
                      {t(
                        "Test indisponibil sau neselectat. Verifică dispozitivul.",
                        "Test unavailable or not selected. Check the device.",
                      )}
                    </p>
                  )}
                  <h3>
                    {t(
                      "Cum a funcționat pagina pentru vizitatori",
                      "What real visitors experienced",
                    )}
                  </h3>
                  {field ? (
                    <p>
                      CrUX · p75 ·{" "}
                      {field.level === "origin"
                        ? t(
                            "Date disponibile doar pentru întregul site",
                            "Only origin-level data is available",
                          )
                        : "URL"}{" "}
                      · {field.from} → {field.to}
                      <br />
                      LCP {format(field.lcp, lang, " ms")} · INP{" "}
                      {format(field.inp, lang, " ms")} · CLS{" "}
                      {format(field.cls, lang)}
                    </p>
                  ) : (
                    <p>
                      {t(
                        "CrUX indisponibil. Verifică sursa sau revino după o nouă perioadă.",
                        "No CrUX data. Check the source or try a later period.",
                      )}
                    </p>
                  )}
                </>
              )}
              {doc.full && (
                <>
                  <p>
                    {t("Simulare de căutare", "Search simulation")} ·{" "}
                    {p.title || "—"}
                    <br />
                    {p.description}
                  </p>
                  <p>
                    Open Graph · {p.og || "—"}
                    <br />
                    Canonical · {p.canonical || "—"}
                    <br />
                    Robots · {p.robots || "—"}
                  </p>
                </>
              )}
              {doc.full && (
                <>
                  <p>
                    Sitemap ·{" "}
                    {p.sitemap === "listed"
                      ? t("prezent", "listed")
                      : p.sitemap === "unseen"
                        ? t("neobservat", "not observed")
                        : "—"}{" "}
                    · {t("Adâncime", "Depth")} {p.depth ?? "—"} ·{" "}
                    {t(
                      "Legături primite în eșantion",
                      "Inbound links in sample",
                    )}{" "}
                    {p.incoming ?? "—"}
                  </p>
                  <p>
                    HTML · {p.bytes ?? "—"} B ·{" "}
                    {t("Surse terțe", "Third parties")} {p.thirdParties ?? "—"}{" "}
                    · JSON-LD {p.entities?.join(", ") || "—"}
                  </p>
                  {p.rendered && (
                    <p>
                      {t(
                        "Caractere de text, sursă și randare",
                        "Text characters, source and rendered",
                      )}{" "}
                      · {p.rendered.initial} → {p.rendered.after}
                    </p>
                  )}
                </>
              )}
              <div className="sources">
                <p>
                  <strong>{t("Acum", "Current scan")}</strong>
                  <br />
                  HTTP {p.status ?? "—"} ·{" "}
                  {new Date(doc.at).toLocaleDateString(lang)}
                </p>
                <p>
                  <strong>Google</strong>
                  <br />
                  {p.search?.google?.verdict || "—"}{" "}
                  {p.search?.google?.lastCrawlTime}
                  <br />
                  {stats(p.search?.analytics)}
                </p>
                <p>
                  <strong>Bing</strong>
                  <br />
                  {stats(p.search?.bing)}
                </p>
              </div>
              <p>
                {t(
                  "Liniuța indică date indisponibile sau surse neconectate. Istoricul nu confirmă indexarea curentă sau citările AI.",
                  "A dash means missing data or disconnected sources. History cannot confirm current indexing or AI citations.",
                )}
              </p>
              {!client && (
                <a
                  href="https://www.bing.com/webmasters/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Bing Webmaster Tools <ArrowUpRight />
                </a>
              )}
            </details>
          );
        })}
      {doc.full && (
        <>
          <h2>{t("Lista de lucrări și verificări", "Worklist and checks")}</h2>
          <details>
            <summary>
              WCAG 2.2 A / AA · {t("parcurs manual", "manual checks")}
            </summary>
            <ol>
              {[
                t(
                  "2.1.1 • Parcurge traseul fără mouse. Testează meniurile și închiderea dialogurilor.",
                  "2.1.1 • Complete the journey without a mouse. Check menus and dialog dismissal.",
                ),
                t(
                  "2.4.3 / 2.4.7 / 2.4.11 • Urmărește ordinea, vizibilitatea și acoperirea focusului.",
                  "2.4.3 / 2.4.7 / 2.4.11 • Check focus order, visibility and obstruction.",
                ),
                t(
                  "1.4.10 • La 320 px verifică accesul la conținut și acțiuni fără derulare laterală.",
                  "1.4.10 • At 320 px check content and controls without horizontal scrolling.",
                ),
                t(
                  "3.3.1 / 4.1.3 • Cu cititor de ecran verifică erorile și anunțarea stării în mediul de test.",
                  "3.3.1 / 4.1.3 • In staging, verify error identification and status announcements with a screen reader.",
                ),
              ].map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </details>
          <details>
            <summary>
              ISO/IEC 25010:2023 · {t("hartă orientativă", "quality map")}
            </summary>
            <ul>
              {[
                t(
                  "Adecvare funcțională • traseu și răspunsuri HTTP. Verifică cerințele interne.",
                  "Functional suitability • journey and HTTP responses. Verify internal requirements.",
                ),
                t(
                  "Eficiența performanței • PSI și CrUX când sunt disponibile.",
                  "Performance efficiency • PSI and CrUX when available.",
                ),
                t(
                  "Compatibilitate • dependențe HTML. Testează interoperabilitatea intern.",
                  "Compatibility • HTML dependencies. Test interoperability internally.",
                ),
                t(
                  "Capacitate de interacțiune • etichete și teste WCAG manuale.",
                  "Interaction capability • labels and manual WCAG checks.",
                ),
                t(
                  "Fiabilitate • erori observate. Disponibilitatea cere monitorizare.",
                  "Reliability • observed errors. Uptime needs monitoring.",
                ),
                t(
                  "Securitate • antete publice. Accesul intern cere audit separat.",
                  "Security • public headers. Internal access needs a separate audit.",
                ),
                t(
                  "Mentenabilitate • necesită cod, teste și istoric.",
                  "Maintainability • needs source, tests and history.",
                ),
                t(
                  "Flexibilitate • necesită scenarii de scalare și adaptare.",
                  "Flexibility • needs scaling and adaptation scenarios.",
                ),
                t(
                  "Siguranță • necesită analiza riscurilor în utilizare.",
                  "Safety • requires a risk assessment in context.",
                ),
              ].map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </details>
          {top.slice(3).map((group) => (
            <Evidence
              key={group[0].rule}
              checks={group}
              {...{ doc, lang, t }}
            />
          ))}
          {Object.keys(modules).map((k) => {
            const checks = doc.checks.filter(
              (c) => rules[c.rule].module === k && c.state !== "issue",
            );
            return (
              !!checks.length && (
                <details key={k}>
                  <summary>
                    {modules[k][locale]} · {checks.length}
                  </summary>
                  {checks.map((c, i) => (
                    <Evidence key={i} checks={[c]} {...{ doc, lang, t }} />
                  ))}
                </details>
              )
            );
          })}
        </>
      )}
    </div>
  );
}
