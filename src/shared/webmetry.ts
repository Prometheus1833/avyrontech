import type { AuditLanguage } from "./complianceAudit";
export type Lang = AuditLanguage;
export const wm = {
  name: "Webmetry",
  host: "webmetry.avyron.ro",
  account: "https://avyron.ro",
  auth: "https://api.avyron.ro",
  paths: { ro: "/", en: "/en" },
  version: 1,
} as const;
export const origin = "https://" + wm.host;
export const plans = {
  report: {
    sku: "webmetry-report-v1",
    amount: 2500,
    ro: "Raport complet",
    en: "Full report",
  },
  annual: {
    sku: "webmetry-annual-v1",
    amount: 9900,
    ro: "Abonament anual",
    en: "Annual plan",
  },
  lifetime: {
    sku: "webmetry-lifetime-v1",
    amount: 19900,
    ro: "Acces Lifetime",
    en: "Lifetime access",
  },
} as const;
export type Plan = keyof typeof plans;
export function price(p: Plan, l: Lang) {
  const n = plans[p].amount / 100;
  return l === "ro"
    ? n +
        " lei" +
        (p === "annual" ? "/an" : p === "lifetime" ? ", plată unică" : "")
    : "RON " + n + (p === "annual" ? "/year" : p === "lifetime" ? " once" : "");
}
export const modules = {
  speed: ["Performanță în laborator", "Lab performance"],
  field: ["Core Web Vitals", "Core Web Vitals"],
  seo: ["SEO și indexare", "SEO & indexing"],
  ai: ["Bing și AI", "Bing & AI"],
  access: ["WCAG 2.2", "WCAG 2.2"],
  quality: ["ISO/IEC 25010", "ISO/IEC 25010"],
  shop: ["Magazin online", "Online store"],
  journey: ["Conversii", "Conversions"],
};
export type Module = keyof typeof modules;
export const goals = ["auto", "sales", "contact", "booking", "info"] as const;
export type Goal = (typeof goals)[number];
export const switches = [
  "engine",
  "anonymous",
  "sales",
  "pro",
  "extended",
  "sharing",
  "integrations",
  "monitoring",
] as const;
type Copy = { ro: string; en: string };
export type Policy = Record<(typeof switches)[number], boolean> & {
  revision: number;
  monthly: number;
  sample: number;
  parallel: number;
  disabled: string[];
  stopped?: string[];
  unavailablePlans?: Plan[];
  rules: Record<string, { severity: number; ro: string; en: string }>;
  copy: Record<string, Copy>;
};
export const stages = [
  "accept",
  "discover",
  "measure",
  "interpret",
  "summary",
] as const;
export type PlanInput = {
  urls: string[];
  goal: Goal;
  extended: boolean;
  desktop: boolean;
};
export type Lab = {
  lcp?: number;
  cls?: number;
  fcp?: number;
  tbt?: number;
  seo?: number;
  best?: number;
  performance?: number;
  access?: number;
  resource?: string;
  discovery?: number;
  issues?: string[];
};
export type Field = {
  level: "url" | "origin";
  from: string;
  to: string;
  lcp?: number;
  inp?: number;
  cls?: number;
};
export type Traffic = {
  from: string;
  to: string;
  clicks: number;
  impressions: number;
};
export type Page = {
  url: string;
  final?: string;
  status?: number;
  chain?: string[];
  reason?: string;
  title?: string;
  description?: string;
  canonical?: string;
  robots?: string;
  alternates?: string[];
  depth?: number;
  incoming?: number;
  sitemap?: "listed" | "unseen" | "unknown";
  bytes?: number;
  rendered?: { initial: number; after: number };
  search?: {
    google?: { verdict: string; lastCrawlTime?: string };
    analytics?: Traffic;
    bing?: Traffic;
  };
  thirdParties?: number;
  entities?: string[];
  og?: string;
  kind?: Goal;
  deep: boolean;
  lab?: Partial<Record<"mobile" | "desktop", Lab>>;
  field?: Partial<Record<"mobile" | "desktop", Field>>;
};
export type Outcome =
  "pass" | "issue" | "observe" | "manual" | "na" | "unknown";
export type Check = {
  rule: string;
  url: string;
  state: Outcome;
  evidence: string;
  target?: string;
  device?: string;
};
export type DocumentView = {
  pages: Page[];
  checks: Check[];
  extra: number;
  eligible: boolean;
  at: number;
  version: number;
  goal: Goal;
  full: boolean;
  revision: number;
  overrides?: Policy["rules"];
};
export type Status = {
  guest?: boolean;
  simulatedMail?: boolean;
  id: string;
  state: string;
  stage: number;
  reason?: string;
  report?: DocumentView;
  payment?: {
    id: string;
    sku: string;
    state: "pending" | "confirmed" | "refunded" | "expired";
  } | null;
  brand?: string;
  previous?: string;
  project?: string;
  monitor_at?: number;
  alert?: string;
  scope?: string;
};
export type Account = {
  owner: string;
  pro: Plan | null;
  until: number | null;
  started?: number;
  cancel?: boolean;
  used: number;
  reset: number;
  reports: {
    id: string;
    created: number;
    state: string;
    project: string | null;
    alert: string | null;
    version: number;
    revision: number;
    url: string;
  }[];
  searchProviders?: ("google" | "bing")[];
  connections?: {
    project: string;
    origin: string;
    provider: string;
    expires: number;
  }[];
  projects: { id: string; name: string }[];
};
export type Offer = Pick<
  Policy,
  "revision" | "monthly" | "copy" | "sample" | (typeof switches)[number]
> & {
  archive?: boolean;
  stripeTest?: boolean;
  emailTest?: boolean;
  maxPages: number;
  local: boolean;
  unavailablePlans?: Plan[];
};
export function csv(rows: string[][]) {
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((cell) => {
            const clean = cell.replace(
              /[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu,
              " ",
            );
            return (
              '"' +
              (/^[\s\u200b]*[=+@\-＝＋＠－]/u.test(clean) ? "'" : "") +
              clean.replace(/"/g, '""') +
              '"'
            );
          })
          .join(","),
      )
      .join("\r\n")
  );
}
export function compare(
  before: DocumentView,
  after: DocumentView,
  scope?: string,
) {
  const key = (x: Check) => JSON.stringify([x.rule, x.url, x.target, x.device]);
  const a = new Map(before.checks.map((x) => [key(x), x])),
    b = new Map(after.checks.map((x) => [key(x), x]));
  return [...new Set([...a.keys(), ...b.keys()])].flatMap((id) => {
    const x = a.get(id),
      y = b.get(id),
      check = (y || x)!;
    if (
      (scope && scope !== check.rule) ||
      (x?.state !== "issue" && y?.state !== "issue")
    )
      return [];
    const comparable =
      before.version === after.version &&
      before.revision === after.revision &&
      x &&
      y &&
      [x.state, y.state].every((s) => ["pass", "issue"].includes(s));
    return [
      {
        ...check,
        before: x?.evidence,
        after: y?.evidence,
        change: !comparable
          ? "unverified"
          : x.state === "pass"
            ? "new"
            : y.state === "pass"
              ? "fixed"
              : "persistent",
      },
    ];
  });
}
