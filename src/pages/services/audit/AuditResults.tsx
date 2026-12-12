import type { CSSProperties } from "react";
import {
  areaNames,
  type AuditLanguage,
  type AuditReport,
  type AuditPreview,
  type Finding,
} from "@/shared/complianceAudit";
const notes = {
  lab: [
    "Scor Lighthouse mobil, în condiții simulate.",
    "Mobile Lighthouse score under simulated conditions.",
  ],
  access: [
    "Scor Lighthouse sau, în lipsa lui, verificări DOM pentru limba paginii și alternativele imaginilor. Testarea manuală completează evaluarea WCAG 2.2.",
    "Lighthouse score or, when unavailable, a DOM sample of page language and image alternatives. Manual testing completes a WCAG 2.2 evaluation.",
  ],
  field: [
    "Procentul celor trei indicatori aflați în intervalul bun la percentila 75. Necesită date CrUX pentru pagina exactă.",
    "Share of the three metrics in the good range at the 75th percentile. Requires page-level CrUX data.",
  ],
  standards: [
    "Media scorurilor SEO și bune practici sau procentul celor cinci verificări DOM trecute. Validatorul HTML adaugă dovezi pe linii de cod. Certificarea ISO presupune o evaluare separată.",
    "Average SEO and best-practices scores or the percentage of five DOM checks passed. HTML validation adds source-line evidence. ISO certification requires a separate assessment.",
  ],
};
function Evidence({
  item,
  action = false,
}: {
  item: Finding;
  action?: boolean;
}) {
  return (
    <li>
      <span>{action ? item.action : item.title}</span>
      <code>
        {item.page}
        {item.locations.length
          ? " · " + item.locations.join(" · ")
          : " · " + item.rule}
      </code>
    </li>
  );
}
export default function AuditResults({
  view,
  lang,
  full,
}: {
  view: AuditPreview;
  lang: AuditLanguage;
  full: AuditReport | null;
}) {
  const ro = lang === "ro",
    severity = (s: string) =>
      s === "urgent"
        ? ro
          ? "Urgente"
          : "Urgent"
        : ro
          ? "Moderate"
          : "Moderate";
  return (
    <section
      className="audit-results"
      id="audit-results"
      aria-labelledby="audit-results-title"
    >
      <header>
        <span className="audit-kicker">{new URL(view.url).hostname}</span>
        <h2 id="audit-results-title">
          {ro ? "Rezultatele scanării" : "Scan results"}
        </h2>
        <p>{view.summary}</p>
      </header>
      <details>
        <summary>
          {ro ? "Pagini și acoperire" : "Pages and coverage"} ·{" "}
          {view.pages.length}
        </summary>
        <ul className="audit-list">
          {view.pages.map((p) => (
            <li key={p.url}>
              <code>{p.url}</code>
              {ro ? "Surse disponibile" : "Available sources"} ·{" "}
              {[
                p.lab ? "Lighthouse" : null,
                p.structure ? "DOM · Microlink" : null,
                p.html ? "Nu HTML Checker" : null,
                p.vitals.length ? "CrUX" : null,
              ]
                .filter(Boolean)
                .join(" / ") ||
                (ro ? "Date indisponibile" : "No data available")}
              {(p.lab || p.structure) && (
                <small>
                  {p.passed} / {p.checked}{" "}
                  {ro
                    ? "verificări punctate în intervalul bun"
                    : "scored checks in the good range"}
                </small>
              )}
            </li>
          ))}
        </ul>
      </details>
      <div className="audit-grid">
        {view.sections.map((s) => (
          <article key={s.area} className="audit-panel">
            <div className="audit-metric">
              <span
                className="audit-score"
                style={{ "--score": s.score ?? 0 } as CSSProperties}
              >
                {s.score ?? "—"}
              </span>
              <h3>{areaNames[s.area][lang]}</h3>
            </div>
            {s.score !== null && (
              <small>
                {s.basis} · {s.measured}/{view.pages.length}{" "}
                {ro ? "pagini măsurate" : "pages measured"}
              </small>
            )}
            <p>{notes[s.area][ro ? 0 : 1]}</p>
            {s.score === null && (
              <small>
                {ro
                  ? "Date insuficiente pentru scor."
                  : "Insufficient data for a score."}
              </small>
            )}
            <details>
              <summary>{ro ? "Detaliază" : "View details"}</summary>
              {s.area === "field" &&
                view.pages
                  .filter((p) => p.vitals.length)
                  .map((p) => (
                    <p key={p.url}>
                      <code>{p.url}</code>
                      {p.vitals.map((v) => v.name + " " + v.value).join(" · ")}
                    </p>
                  ))}
              {s.findings.length === 0 ? (
                <p>
                  {ro
                    ? "Nicio constatare raportată de sursele disponibile."
                    : "No findings reported by the available sources."}
                </p>
              ) : (
                (["urgent", "moderate"] as const).map((level) => {
                  const rows = s.findings.filter((f) => f.severity === level);
                  return (
                    rows.length > 0 && (
                      <div key={level}>
                        <h4>{severity(level)}</h4>
                        <ul className="audit-list">
                          {rows.map((f) => (
                            <Evidence key={f.page + f.rule} item={f} />
                          ))}
                        </ul>
                      </div>
                    )
                  );
                })
              )}
            </details>
          </article>
        ))}
      </div>
      <section className="audit-panel">
        <h3>{ro ? "Plan de remediere" : "Remediation plan"}</h3>
        {view.actions.length === 0 ? (
          <p>
            {ro
              ? "Măsurătorile disponibile nu indică o remediere automată."
              : "Available measurements indicate no automated remediation."}
          </p>
        ) : (
          <div className="audit-grid">
            {(["urgent", "moderate"] as const).map((level) => (
              <div key={level}>
                <h4>{severity(level)}</h4>
                <ol className="audit-list">
                  {view.actions
                    .filter((f) => f.severity === level)
                    .map((f) => (
                      <Evidence key={f.rule} item={f} action />
                    ))}
                </ol>
              </div>
            ))}
          </div>
        )}
        {view.actions.some((f) => f.rule === "color-contrast") && (
          <a
            href={
              ro
                ? "/produse/unelte/verificator-contrast"
                : "/en/products/tools/verificator-contrast"
            }
          >
            {ro
              ? "Testează paleta în verificatorul WCAG AVYRON"
              : "Test your palette with AVYRON’s WCAG checker"}
          </a>
        )}
      </section>
      <div className="audit-totals">
        {[
          [
            view.counts.urgent + view.counts.moderate,
            ro ? "Constatări" : "Findings",
          ],
          [view.counts.urgent, ro ? "Urgente" : "Urgent"],
          [view.counts.moderate, "Moderate"],
          [
            view.counts.improvements,
            ro ? "Remedieri distincte" : "Distinct fixes",
          ],
        ].map(([n, label]) => (
          <div key={label}>
            <strong>{n}</strong>
            {label}
          </div>
        ))}
      </div>
      {full && (
        <section className="audit-panel audit-full">
          <h2>{ro ? "Raport tehnic integral" : "Full technical report"}</h2>
          <p>
            {new Date(full.at).toLocaleDateString(ro ? "ro-RO" : "en-GB")} ·{" "}
            {ro
              ? "Dovezi pe pagini și verificări pentru echipa de implementare."
              : "Page-level evidence and implementation checks."}
          </p>
          {full.pages.map((p) => (
            <article key={p.url}>
              <h3>{p.url}</h3>
              <ul className="audit-list">
                {p.findings.map((f) => (
                  <li key={f.rule}>
                    <strong>{f.title}</strong>
                    <code>
                      {f.page} · {f.locations.join(" · ") || f.rule}
                    </code>
                    <p>{f.action}</p>
                  </li>
                ))}
              </ul>
              {p.checks?.length > 0 && (
                <details>
                  <summary>
                    {ro ? "Inventarul verificărilor" : "Check inventory"} ·{" "}
                    {p.checks.length}
                  </summary>
                  <ul>
                    {p.checks.map((c) => (
                      <li key={c.id}>
                        {c.title} · {Math.round(c.score * 100)}/100
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </article>
          ))}
          <h3>
            {ro
              ? "Validare umană și dosar de conformitate"
              : "Human review and compliance documentation"}
          </h3>
          <p>
            {ro
              ? "Parcurge cu tastatura și cu un cititor de ecran traseele importante. Pentru o evaluare ISO/IEC 25010, documentează cerințele de calitate, criteriile de acceptare și retestarea în contextul produsului."
              : "Exercise critical journeys using a keyboard and a screen reader. For an ISO/IEC 25010 review, document product quality requirements, acceptance criteria and repeat tests in context."}
          </p>
          <button className="audit-primary" onClick={() => window.print()}>
            {ro ? "Tipărește sau salvează PDF" : "Print or save PDF"}
          </button>
        </section>
      )}
    </section>
  );
}
