export const auditAreas = ["lab", "access", "field", "standards"] as const;
export type AuditArea = (typeof auditAreas)[number];
export type AuditLanguage = "ro" | "en";
export const areaNames = {
  lab: { ro: "Performanță în laborator", en: "Lab performance" },
  access: { ro: "Accesibilitate WCAG", en: "WCAG accessibility" },
  field: { ro: "Core Web Vitals", en: "Core Web Vitals" },
  standards: { ro: "Standarde web și SEO", en: "Web standards and SEO" },
};
export type Finding = {
  area: AuditArea;
  severity: "urgent" | "moderate";
  rule: string;
  title: string;
  page: string;
  locations: string[];
  action: string;
};
export type PageEvidence = {
  url: string;
  lab: boolean;
  html: boolean;
  structure: boolean;
  title: string;
  scores: Record<AuditArea, number | null>;
  vitals: { name: string; value: string; grade: string }[];
  checked: number;
  passed: number;
  checks: { id: string; title: string; score: number }[];
  findings: Finding[];
};
export type AuditReport = {
  pages: PageEvidence[];
  summary: string;
  lang: AuditLanguage;
  at: number;
};
export type AuditPreview = {
  url: string;
  pages: Omit<PageEvidence, "findings" | "checks">[];
  summary: string;
  at: number;
  sections: {
    area: AuditArea;
    score: number | null;
    measured: number;
    basis: string;
    findings: Finding[];
  }[];
  actions: Finding[];
  counts: { urgent: number; moderate: number; improvements: number };
};
export type AuditTicket = {
  id: string;
  receipt: string;
  preview: AuditPreview;
  price: number;
};

export function publicPage(input: string, base?: string) {
  const value = input.trim();
  if (!value || value.length > 1024 || /[\s\\]/.test(value))
    throw Error("invalid_url");
  const url = new URL(
    value.startsWith("/") && base
      ? value
      : /^[\w+.-]+:\/\//.test(value)
        ? value
        : "https://" + value,
    base,
  );
  if (
    [...url.searchParams.keys()].some(
      (key) => !/^(?:utm_(source|medium|campaign|term|content|id)|fbclid)$/i.test(key),
    )
  )
    throw Error("invalid_url");
  url.search = "";
  url.hash = "";
  if (
    !["https:", "http:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
      url.hostname,
    ) ||
    /\.(localhost|local|internal|test|invalid|example|onion|lan|home|corp)$/i.test(
      url.hostname,
    ) ||
    (base && url.origin !== new URL(base).origin)
  )
    throw Error("invalid_url");
  return url.href;
}

export function previewReport(report: AuditReport): AuditPreview {
  const all = report.pages.flatMap((p) => p.findings);
  const frequency = new Map<string, number>();
  for (const f of all) frequency.set(f.rule, (frequency.get(f.rule) || 0) + 1);
  // A repeated failure has greater reach across the selected journey.
  all.sort(
    (a, b) => (frequency.get(b.rule) || 0) - (frequency.get(a.rule) || 0),
  );
  const improvements = frequency.size;
  function select(
    rows: Finding[],
    severity: Finding["severity"],
    limit: number,
    unique = false,
  ) {
    const seen = new Set<string>();
    return rows
      .filter((f) => {
        if (f.severity !== severity || (unique && seen.has(f.rule)))
          return false;
        seen.add(f.rule);
        return true;
      })
      .slice(0, limit)
      .map((f) => ({ ...f, locations: f.locations.slice(0, 1) }));
  }
  return {
    url: report.pages[0].url,
    at: report.at,
    summary: report.summary,
    pages: report.pages.map((p) => ({
      url: p.url,
      lab: p.lab,
      html: p.html,
      structure: p.structure,
      title: p.title,
      scores: p.scores,
      vitals: p.vitals,
      checked: p.checked,
      passed: p.passed,
    })),
    sections: auditAreas.map((area) => {
      const available = report.pages.filter((p) => p.scores[area] !== null);
      const labs = available.filter((p) => p.lab);
      const comparable =
        (area === "access" || area === "standards") && labs.length
          ? labs
          : available;
      const scores = comparable.flatMap((p) =>
        p.scores[area] === null ? [] : [p.scores[area]],
      );
      const rows = all.filter((f) => f.area === area);
      return {
        area,
        measured: scores.length,
        basis: area === "field" ? "CrUX" : labs.length ? "Lighthouse" : "DOM",
        score: scores.length
          ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
          : null,
        findings: [
          ...select(rows, "urgent", 3),
          ...select(rows, "moderate", 3),
        ],
      };
    }),
    actions: [
      ...select(all, "urgent", 5, true),
      ...select(all, "moderate", 5, true),
    ],
    counts: {
      urgent: all.filter((f) => f.severity === "urgent").length,
      moderate: all.filter((f) => f.severity === "moderate").length,
      improvements,
    },
  };
}
