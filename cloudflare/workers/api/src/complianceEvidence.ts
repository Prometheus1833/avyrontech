import type {
  AuditArea,
  AuditLanguage,
  PageEvidence,
} from "../../../../src/shared/complianceAudit";

type Psi = {
  lighthouseResult?: {
    runtimeError?: unknown;
    finalDisplayedUrl?: string;
    finalUrl?: string;
    categories?: Record<
      string,
      { score?: number | null; auditRefs?: { id: string }[] }
    >;
    audits?: Record<
      string,
      {
        title: string;
        description?: string;
        score: number | null;
        scoreDisplayMode: string;
        displayValue?: string;
        details?: {
          items?: {
            url?: string;
            node?: { selector?: string };
            source?: { url?: string; line?: number };
          }[];
        };
      }
    >;
  };
  loadingExperience?: {
    id?: string;
    origin_fallback?: boolean;
    metrics?: Record<string, { percentile: number; category: string }>;
  };
};
type Markup = {
  messages?: {
    type: string;
    subType?: string;
    message: string;
    lastLine?: number;
    firstColumn?: number;
    lastColumn?: number;
  }[];
};

async function readProvider<T>(
  endpoint: URL,
  signal: AbortSignal,
  max: number,
): Promise<T | null> {
  try {
    const response = await fetch(endpoint.href, {
      signal,
      redirect: "manual",
      headers: { Accept: "application/json" },
    });
    if (!response.ok || !response.body) return null;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let size = 0,
      json = "";
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.length;
      if (size > max) {
        await reader.cancel();
        return null;
      }
      json += decoder.decode(chunk.value, { stream: true });
    }
    return JSON.parse(json + decoder.decode()) as T;
  } catch {
    return null;
  }
}
const clean = (s?: string) =>
  (s || "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/`/g, "")
    .slice(0, 420);
function location(value?: string) {
  if (!value) return "";
  try {
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol)
      ? (u.origin + u.pathname).slice(0, 200)
      : "";
  } catch {
    return "";
  }
}

export function evidence(
  url: string,
  lang: AuditLanguage,
  psi: Psi | null,
  markup: Markup | null,
): PageEvidence {
  const ro = lang === "ro";
  const page: PageEvidence = {
    url,
    structure: false,
    title: "",
    checks: [],
    lab: false,
    html: false,
    checked: 0,
    passed: 0,
    vitals: [],
    findings: [],
    scores: { lab: null, access: null, field: null, standards: null },
  };
  const lab = psi?.lighthouseResult;
  const measured = location(lab?.finalDisplayedUrl || lab?.finalUrl) || url;
  const seen = new Set<string>();
  const standardScores: number[] = [];
  if (lab && !lab.runtimeError && lab.categories && lab.audits) {
    for (const [category, area] of Object.entries({
      accessibility: "access",
      seo: "standards",
      "best-practices": "standards",
      performance: "lab",
    }) as [string, AuditArea][]) {
      const entry = lab.categories[category];
      if (!entry || typeof entry.score !== "number") continue;
      page.lab = true;
      if (area === "standards") standardScores.push(entry.score * 100);
      else page.scores[area] = Math.round(entry.score * 100);
      for (const ref of entry.auditRefs || []) {
        const a = lab.audits[ref.id];
        if (
          !a ||
          seen.has(ref.id) ||
          typeof a.score !== "number" ||
          !["numeric", "binary", "metricSavings"].includes(a.scoreDisplayMode)
        )
          continue;
        seen.add(ref.id);
        page.checked++;
        page.checks.push({ id: ref.id, title: clean(a.title), score: a.score });
        if (a.score >= 0.9) {
          page.passed++;
          continue;
        }
        const locations = (a.details?.items || []).flatMap((i) => {
          const point =
            i.node?.selector ||
            location(i.url) ||
            (i.source?.url
              ? location(i.source.url) +
                (i.source.line === undefined ? "" : "#" + i.source.line)
              : "");
          return point ? [point.slice(0, 200)] : [];
        });
        const severe =
          a.score < 0.5 &&
          (area === "lab" ||
            [
              "color-contrast",
              "button-name",
              "link-name",
              "label",
              "is-on-https",
              "is-crawlable",
              "http-status-code",
            ].includes(ref.id));
        page.findings.push({
          area,
          severity: severe ? "urgent" : "moderate",
          rule: ref.id,
          page: measured,
          title:
            clean(a.title) +
            (a.displayValue ? " · " + clean(a.displayValue) : ""),
          action: clean(a.description) || clean(a.title),
          locations: [...new Set(locations)].slice(0, 6),
        });
      }
    }
  }
  if (standardScores.length)
    page.scores.standards = Math.round(
      standardScores.reduce((a, b) => a + b) / standardScores.length,
    );
  const fields = psi?.loadingExperience;
  if (fields && !fields.origin_fallback && location(fields.id) === measured) {
    const metrics = [
      [
        "LARGEST_CONTENTFUL_PAINT_MS",
        "LCP",
        "Optimizează resursa principală vizibilă la încărcare.",
        "Prioritize the main visible content.",
      ],
      [
        "INTERACTION_TO_NEXT_PAINT",
        "INP",
        "Împarte sarcinile lungi care întârzie răspunsul la interacțiuni.",
        "Split long tasks that delay interaction feedback.",
      ],
      [
        "CUMULATIVE_LAYOUT_SHIFT_SCORE",
        "CLS",
        "Rezervă spațiu pentru imagini și elementele încărcate ulterior.",
        "Reserve space for media and late-loading elements.",
      ],
    ];
    for (const [id, name, action, enAction] of metrics) {
      const m = fields.metrics?.[id] || fields.metrics?.[id + "_MS"];
      if (
        !m ||
        !Number.isFinite(m.percentile) ||
        !["FAST", "AVERAGE", "SLOW"].includes(m.category)
      )
        continue;
      const value =
        name === "CLS" ? (m.percentile / 100).toFixed(2) : m.percentile + " ms";
      page.vitals.push({ name, value, grade: m.category });
      page.checked++;
      if (m.category === "FAST") page.passed++;
      else
        page.findings.push({
          area: "field",
          rule: id,
          severity: m.category === "SLOW" ? "urgent" : "moderate",
          page: measured,
          title: name + " · " + value + " (p75)",
          locations: ["Chrome UX Report · p75"],
          action: ro ? action : enAction,
        });
    }
    if (page.vitals.length === 3)
      page.scores.field = Math.round(
        (100 * page.vitals.filter((v) => v.grade === "FAST").length) / 3,
      );
  }
  if (
    Array.isArray(markup?.messages) &&
    !markup.messages.some((m) => m.type === "non-document-error")
  ) {
    page.html = true;
    for (const m of markup.messages.slice(0, 100)) {
      if (!(m.type === "error" || m.subType === "warning") || !m.message)
        continue;
      const message = clean(m.message);
      const rule = "html:" + message;
      let item = page.findings.find((f) => f.rule === rule);
      if (!item) {
        item = {
          area: "standards",
          rule,
          severity: "moderate",
          page: url,
          title: message,
          action:
            (ro
              ? "Corectează marcajul semnalat de validator. "
              : "Correct the markup reported by the validator. ") + message,
          locations: [],
        };
        page.findings.push(item);
      }
      if (m.lastLine && item.locations.length < 6)
        item.locations.push(
          "HTML · L" + m.lastLine + (m.lastColumn ? " C" + m.lastColumn : ""),
        );
    }
  }
  return page;
}

type Metadata = {
  status?: string;
  statusCode?: number;
  data?: Record<string, unknown>;
};
const selectors = {
  pageTitle: ["title", "text"],
  heading: ["h1", "text"],
  documentLang: ["html", "lang"],
  metaDescription: ['meta[name="description"]', "content"],
  viewport: ['meta[name="viewport"]', "content"],
  canonical: ['link[rel="canonical"]', "href"],
  missingAlt: ["img:not([alt])", "src"],
};
function includeStructure(
  page: PageEvidence,
  meta: Metadata | null,
  lang: AuditLanguage,
) {
  const d = meta?.data;
  if (
    meta?.status !== "success" ||
    meta.statusCode !== 200 ||
    !d ||
    typeof d.url !== "string" ||
    !Object.keys(selectors).some((k) => typeof d[k] === "string" && d[k])
  )
    return;
  const measured = location(d.url);
  if (!measured) return;
  page.structure = true;
  const value = (key: string) =>
    typeof d[key] === "string" ? String(d[key]).trim() : "";
  page.title = clean(value("pageTitle") || value("heading")).slice(0, 125);
  if (page.lab) return;
  const ro = lang === "ro";
  // A small DOM sample has its own coverage label. Field and lab scores require Google measurements.
  const tests = [
    [
      "pageTitle",
      "standards",
      "Titlu de pagină lipsă sau gol.",
      "Page title is missing or empty.",
      "Scrie un titlu care identifică pagina în rezultate și în fila browserului.",
      "Write a title that identifies the page in search results and browser tabs.",
    ],
    [
      "heading",
      "standards",
      "Nu s-a identificat un titlu principal H1 cu text.",
      "No text heading was found in the first H1.",
      "Verifică ierarhia titlurilor și numele secțiunii principale.",
      "Review the heading hierarchy and the main section name.",
    ],
    [
      "metaDescription",
      "standards",
      "Descrierea meta lipsește sau este goală.",
      "The meta description is missing or empty.",
      "Rezumă scopul paginii într-o descriere specifică.",
      "Summarize this page’s purpose in a specific description.",
    ],
    [
      "canonical",
      "standards",
      "Pagina nu declară un link canonic în HTML.",
      "No HTML canonical link was detected.",
      "Verifică și antetul HTTP Link înainte de a indica versiunea preferată.",
      "Check the HTTP Link header before declaring the preferred version.",
    ],
    [
      "viewport",
      "standards",
      "HTML-ul nu declară o zonă de afișare mobilă.",
      "No mobile viewport declaration was detected.",
      "Configurează viewport-ul și testează mărirea textului pe mobil.",
      "Configure the viewport and test mobile text zoom.",
    ],
    [
      "documentLang",
      "access",
      "Limba documentului lipsește pe elementul HTML.",
      "The document language is missing on the HTML element.",
      "Declară limba principală pentru pronunțarea corectă în cititoarele de ecran (WCAG 3.1.1).",
      "Declare the main language for screen readers (WCAG 3.1.1).",
    ],
    [
      "missingAlt",
      "access",
      "O imagine nu declară atributul alt.",
      "An image is missing its alt attribute.",
      "Oferă o alternativă textuală sau marchează imaginea decorativă cu alt gol (WCAG 1.1.1).",
      "Provide a text alternative or use empty alt for a decorative image (WCAG 1.1.1).",
    ],
  ] as const;
  const pass = { standards: 0, access: 0 },
    total = { standards: 0, access: 0 };
  for (const [key, area, title, enTitle, action, enAction] of tests) {
    const good = key === "missingAlt" ? !value(key) : !!value(key);
    page.checked++;
    total[area]++;
    if (good) {
      page.passed++;
      pass[area]++;
    }
    const rule = "dom-" + key;
    page.checks.push({
      id: rule,
      title: selectors[key][0],
      score: good ? 1 : 0,
    });
    if (!good)
      page.findings.push({
        area,
        rule,
        page: measured,
        severity: key === "pageTitle" ? "urgent" : "moderate",
        title: ro ? title : enTitle,
        action: ro ? action : enAction,
        locations: [selectors[key][0]],
      });
  }
  for (const area of ["standards", "access"] as const)
    page.scores[area] = Math.round((100 * pass[area]) / total[area]);
}

export async function scanPage(
  url: string,
  lang: AuditLanguage,
  key: string | undefined,
  signal: AbortSignal,
  metadataAllowed = true,
) {
  const psi = new URL(
    "https://www.googleapis.com/pagespeedonline/v5/runPagespeed",
  );
  psi.searchParams.set("url", url);
  psi.searchParams.set("locale", lang);
  psi.searchParams.set("strategy", "mobile");
  if (key) psi.searchParams.set("key", key);
  for (const c of ["performance", "accessibility", "seo", "best-practices"])
    psi.searchParams.append("category", c);
  psi.searchParams.set(
    "fields",
    "loadingExperience,lighthouseResult(runtimeError,finalDisplayedUrl,finalUrl,categories,audits)",
  );
  const nu = new URL("https://validator.w3.org/nu/");
  nu.searchParams.set("doc", url);
  nu.searchParams.set("out", "json");
  const meta = new URL("https://api.microlink.io/");
  meta.searchParams.set("url", url);
  for (const [key, [selector, attr]] of Object.entries(selectors)) {
    meta.searchParams.set("data." + key + ".selector", selector);
    meta.searchParams.set("data." + key + ".attr", attr);
  }
  const [speed, html, metadata] = await Promise.all([
    readProvider<Psi>(psi, signal, 4_000_000),
    readProvider<Markup>(nu, signal, 180_000),
    metadataAllowed ? readProvider<Metadata>(meta, signal, 60_000) : null,
  ]);
  const page = evidence(url, lang, speed, html);
  includeStructure(page, metadata, lang);
  return page;
}
