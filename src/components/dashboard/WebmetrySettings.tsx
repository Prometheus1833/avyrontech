import { useEffect, useState } from "react";
import { cfAuth } from "@/lib/cfAuth";
import {
  plans,
  price,
  switches,
  stages,
  type Policy,
  type Plan,
} from "@/shared/webmetry";
import { rules } from "@/shared/webmetryRules";
import { examples, intro } from "@/features/webmetry/content";
type Run = {
  id: string;
  stage: number;
  state: string;
  reason: string;
  updated: number;
  created: number;
  due: number;
  attempts: number;
  paid: number;
};
type Snapshot = {
  config: Policy;
  runs: Run[];
  history: {
    revision: number;
    config: string;
    created: number;
    actor: string;
    reason: string;
  }[];
  log: {
    run: string;
    stage: number;
    state: string;
    attempt: number;
    provider: string;
    calls: number;
    started: number;
    ended: number;
    reason?: string;
  }[];
  sales: { sku: string; n: number; total: number }[];
  renewals?: { n: number; total: number };
  stripeMode?: "test" | "live" | "unknown";
  quotas?: {
    provider: string;
    total: number | null;
    used: number;
    status: string;
  }[];
  measures?: {
    latest?: number;
    provider: string;
    state: string;
    n: number;
    units: number;
    estimate: number | null;
    actual: number | null;
    simulated: number;
  }[];
  reviews?: {
    order_id: string;
    kind: string;
    status: string;
    amount: number;
    created: number;
  }[];
  activation?: {
    preview: boolean;
    stripe: boolean;
    email: boolean;
    google: boolean;
    bing: boolean;
    grants: { provider: string; n: number }[];
    notices: { state: string; n: number }[];
    pending: number;
  };
  transport: boolean;
  configured: Record<string, boolean>;
};
const endpoint = "/api/admin/compliance/webmetry/";
const labels = [
  "Prezentare",
  "Pipeline",
  "Reguli",
  "Pachete și abonamente",
  "Furnizori",
  "Costuri și limite",
  "Rapoarte și suport",
  "Conținut și distribuție",
  "Istoric",
];
const names = {
  engine: "Motor",
  anonymous: "Scanări anonime",
  sales: "Comenzi de test",
  pro: "Activări Pro",
  extended: "Eșantion extins",
  sharing: "Distribuire privată",
  integrations: "Măsurători externe",
  monitoring: "Monitorizare",
};
const stamp = (n: number) => (n ? new Date(n).toLocaleString("ro-RO") : "—");
const style =
  "rounded-lg border border-white/20 bg-slate-950 p-2 text-sm text-white";
export function WebmetrySettings() {
  const [tab, open] = useState(0),
    [data, set] = useState<Snapshot>(),
    [draft, edit] = useState<Policy>(),
    [reason, explain] = useState(""),
    [status, info] = useState(""),
    [query, filter] = useState(""),
    [key, rule] = useState("route"),
    [busy, wait] = useState(false);
  async function load() {
    try {
      const x = await cfAuth.request<Snapshot>(endpoint + "state");
      set(x);
      edit(x.config);
      explain("");
    } catch {
      info(
        "Webmetry indisponibil. Verifică migrările 0138–0139 și accesul MFA.",
      );
    }
  }
  useEffect(() => {
    void load();
  }, []);
  if (!data || !draft) return <p role="status">{status || "Webmetry…"}</p>;
  const { runs, log, history, config } = data;
  const durations = runs
    .filter((r) => ["ready", "partial"].includes(r.state))
    .map((r) => r.updated - r.created)
    .sort((a, b) => a - b);
  const pct = (q: number) =>
    durations.length
      ? durations[Math.ceil(durations.length * q) - 1] + " ms"
      : "—";
  const changes = Object.keys(draft).filter(
    (k) => JSON.stringify(config[k]) !== JSON.stringify(draft[k]),
  );
  const selected = rules[key],
    active = draft.rules[key] || {
      ro: selected.ro,
      en: selected.en,
      severity: selected.severity,
    };
  const allowed = reason.trim().length >= 5 && !busy;
  async function send(r?: Run, action?: string) {
    wait(true);
    const { revision, ...config } = draft;
    try {
      await cfAuth.request(endpoint + (r ? "action" : "policy"), {
        method: "POST",
        body: JSON.stringify(
          r
            ? {
                id: r.id,
                stage: r.stage,
                updated: r.updated,
                revision,
                reason,
                action,
              }
            : { config, reason, revision },
        ),
      });
      info("Înregistrat în jurnal.");
      await load();
    } catch (e) {
      info(
        (e as { status: number }).status === 409
          ? "Conflict 409. Reîncarcă versiunea și verifică diferențele."
          : "Acțiune neconfirmată. Verifică motivul, datele și autorizarea.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="space-y-4 rounded-xl border border-emerald-200/20 bg-slate-900 p-5 text-slate-100">
      <h2 className="text-xl font-semibold">Webmetry · v{draft.revision}</h2>
      <p className="text-sm text-amber-200">
        Checkout live oprit ·{" "}
        {data.transport
          ? "Transport conectat"
          : "Transport izolat neconfigurat"}
      </p>
      <div className="flex flex-wrap gap-2">
        {labels.map((l, i) => (
          <button
            type="button"
            className={
              tab === i
                ? "rounded-lg bg-emerald-200 p-2 text-sm text-black"
                : style
            }
            key={l}
            onClick={() => {
              open(i);
              filter("");
            }}
            aria-pressed={tab === i}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === 0 && (
        <>
          <p>
            Ultimele {runs.length} execuții · finalizate{" "}
            {runs.filter((r) => r.state === "ready").length} · parțiale{" "}
            {runs.filter((r) => r.state === "partial").length} · de verificat{" "}
            {runs.filter((r) => r.state === "review").length} · anulate{" "}
            {runs.filter((r) => r.state === "cancelled").length}
          </p>
          <p>
            Mediană {pct(0.5)} · p95 {pct(0.95)} · deblocări prin comenzi{" "}
            {runs.length
              ? Math.round(
                  (runs.filter((r) => r.paid).length * 100) / runs.length,
                ) + "%"
              : "—"}
          </p>
          <p>
            Încasări inițiale{" "}
            {data.sales
              .map((x) => x.sku + " × " + x.n + " · " + x.total / 100 + " RON")
              .join(", ") || "—"}
          </p>
          <p>
            Reînnoiri anuale confirmate ·{" "}
            {data.renewals
              ? data.renewals.n +
                " × total " +
                data.renewals.total / 100 +
                " RON"
              : "—"}
          </p>
          <p>Costuri necunoscute · abandonul se verifică în Pipeline.</p>
        </>
      )}
      {[1, 6].includes(tab) && (
        <>
          <p>{stages.join(" → ")}</p>
          <input
            className={style}
            value={query}
            onChange={(e) => filter(e.target.value)}
            placeholder="ID, stare, furnizor"
          />
          {runs
            .filter((r) =>
              [
                r.id,
                r.state,
                ...log.filter((x) => x.run === r.id).map((x) => x.provider),
              ]
                .join(" ")
                .toLowerCase()
                .includes(query.toLowerCase()),
            )
            .map((r) => (
              <details
                key={r.id}
                className="break-all border-b border-white/20 py-2"
              >
                <summary>
                  {r.id} · {r.state} · {stages[r.stage]} · {stamp(r.updated)}
                </summary>
                <p>
                  {r.reason} · {r.attempts} încercări ·{" "}
                  {r.paid ? "Chitanță" : "Fără chitanță asociată"} ·{" "}
                  {stamp(r.due)}
                </p>
                {log
                  .filter((l) => l.run === r.id)
                  .map((l, i) => (
                    <p key={i}>
                      {stamp(l.started)} · {l.provider} · {stages[l.stage]} ·{" "}
                      {l.state} · {l.ended ? l.ended - l.started + " ms" : "—"}{" "}
                      · {l.reason}
                    </p>
                  ))}
                {(
                  {
                    queued: ["pause", "cancel"],
                    paused: ["resume", "cancel"],
                    review: ["retry", "cancel"],
                    ready: ["revoke"],
                    partial: ["revoke"],
                  }[r.state] || []
                ).map((a) => (
                  <button
                    type="button"
                    className={style}
                    disabled={!allowed}
                    key={a}
                    onClick={() => send(r, a)}
                  >
                    {a === "revoke" ? "Revocă linkuri" : a}
                  </button>
                ))}
              </details>
            ))}
        </>
      )}
      {tab === 2 && (
        <>
          <select
            className={style}
            value={key}
            onChange={(e) => rule(e.target.value)}
          >
            {Object.entries(rules).map(([k, v]) => (
              <option key={k} value={k}>
                {v.ro}
              </option>
            ))}
          </select>
          <p>
            {key} · v{selected.version} · {selected.method} · {selected.applies}{" "}
            · {selected.fix.ro}
          </p>
          <label>
            <input
              type="checkbox"
              checked={!draft.disabled.includes(key)}
              disabled={["http", "route", "lcp", "keyboard"].includes(key)}
              onChange={(e) =>
                edit({
                  ...draft,
                  disabled: e.target.checked
                    ? draft.disabled.filter((x) => x !== key)
                    : [...draft.disabled, key],
                })
              }
            />{" "}
            Activă
          </label>
          {(["ro", "en", "severity"] as const).map((k) => (
            <label key={k} className="block">
              {k}{" "}
              <input
                className={style}
                type={k === "severity" ? "number" : "text"}
                min={1}
                max={4}
                value={active[k]}
                onChange={(e) =>
                  edit({
                    ...draft,
                    rules: {
                      ...draft.rules,
                      [key]: {
                        ...active,
                        [k]:
                          k === "severity"
                            ? Number(e.target.value)
                            : e.target.value,
                      },
                    },
                  })
                }
              />
            </label>
          ))}
          <p>
            {active.ro} · {examples[selected.module].ro}
          </p>
        </>
      )}
      {tab === 3 && (
        <>
          <p>Rezumat gratuit · 0 RON</p>
          <p>
            Cheie Stripe ·{" "}
            {data.stripeMode === "test"
              ? "test"
              : data.stripeMode === "live"
                ? "live"
                : "necunoscută"}{" "}
            · Vânzările Webmetry în producție sunt oprite.
          </p>
          {(Object.keys(plans) as Plan[]).map((p) => (
            <p key={p}>
              <label>
                <input
                  type="checkbox"
                  checked={!draft.unavailablePlans?.includes(p)}
                  onChange={(e) =>
                    edit({
                      ...draft,
                      unavailablePlans: e.target.checked
                        ? (draft.unavailablePlans || []).filter((x) => x !== p)
                        : [...(draft.unavailablePlans || []), p],
                    })
                  }
                />{" "}
                Oferă în test
              </label>{" "}
              · {plans[p].sku} · {price(p, "ro")} ·{" "}
              {p === "report" ? "Un document" : "Pro"} · cod fiscal nevalidat
            </p>
          ))}
          <a className="underline" href="/finance?view=subscriptions">
            Abonamente și reconciliere
          </a>
          {data.reviews?.map((row, i) => (
            <p key={i}>
              {stamp(row.created)} · {row.order_id} · {row.kind} · {row.status}{" "}
              · {row.amount / 100} lei
            </p>
          ))}
        </>
      )}
      {tab === 4 && (
        <fieldset>
          <legend>
            Surse permise în pipeline, dacă există autorizare și buget
          </legend>
          {["lab", "field", "render", "inspection", "analytics", "bing"].map(
            (p) => (
              <label key={p} className="block">
                <input
                  type="checkbox"
                  checked={!draft.stopped?.includes(p)}
                  onChange={(e) =>
                    edit({
                      ...draft,
                      stopped: e.target.checked
                        ? (draft.stopped || []).filter((x) => x !== p)
                        : [...(draft.stopped || []), p],
                    })
                  }
                />{" "}
                {p}
              </label>
            ),
          )}
        </fieldset>
      )}
      {tab === 4 && data.activation && (
        <fieldset>
          <legend>Pregătire pentru test izolat</legend>
          <p>
            {data.activation.preview
              ? "Mediu de test cu destinatar restricționat"
              : "Mediul de test nu este autorizat"}
            . Prezența configurației nu confirmă conectarea sau livrarea.
          </p>
          {(["google", "bing", "stripe", "email"] as const).map((k) => (
            <p key={k}>
              {
                {
                  google: "Google Search Console",
                  bing: "Bing Webmaster Tools",
                  stripe: "Stripe Checkout",
                  email: "Email tranzacțional",
                }[k]
              }{" "}
              · {data.activation![k] ? "configurat pentru test" : "blocat"}
              {(k === "google" || k === "bing") &&
                " · autorizări locale neexpirate " +
                  (data.activation!.grants.find((g) => g.provider === k)?.n ||
                    0)}
            </p>
          ))}
          <p>Mesaje în așteptare · {data.activation.pending}</p>
          {data.activation.notices.map((row) => (
            <p key={row.state}>
              {row.state} · {row.n}
            </p>
          ))}
        </fieldset>
      )}
      {tab === 4 &&
        [
          "PSI",
          "CrUX",
          "W3C",
          "Microlink",
          "Browser",
          "Google",
          "Bing",
          "Stripe",
          "Email",
          "Oblio",
          "AI",
          "Turnstile",
        ].map((k) => {
          const sources: Record<string, string[]> = {
            PSI: ["lab"],
            CrUX: ["field"],
            Browser: ["render"],
            Google: ["inspection", "analytics"],
            Bing: ["bing"],
          };
          const ids = sources[k] || [];
          const measured = (data.measures || []).filter(
            (m) => !m.simulated && ids.includes(m.provider),
          );
          const latest = Math.max(
            0,
            ...measured
              .filter((m) => m.state === "ready")
              .map((m) => m.latest || 0),
          );
          const quotas = (data.quotas || []).filter((q) =>
            ids.includes(q.provider),
          );
          const blocked = measured
            .filter((m) => m.state === "blocked")
            .reduce((n, m) => n + m.n, 0);
          const reviews = measured
            .filter((m) => m.state === "review")
            .reduce((n, m) => n + m.n, 0);
          const fallback: Record<string, string> = {
            PSI: "verificări HTML",
            CrUX: "date la nivel de origine, dacă există",
            Browser: "HTML inițial",
            Google: "verificări publice",
            Bing: "verificări publice",
            Stripe: "comenzi noi oprite",
            Email: "acces direct la raportul autorizat",
            Oblio: "document în așteptare",
            AI: "reguli deterministe",
            Turnstile: "scanări noi oprite",
          };
          return (
            <div
              key={k}
              className="my-3 rounded-xl border border-white/15 p-3 text-sm"
            >
              <strong>{k}</strong> ·{" "}
              {data.configured[k]
                ? "cheie sau binding prezent"
                : "configurație indisponibilă"}{" "}
              ·{" "}
              {latest
                ? "ultimul rezultat extern în 24 h · " + stamp(latest)
                : "neverificat în ultimele 24 h"}
              <p>
                Cotă locală ·{" "}
                {quotas.length
                  ? quotas
                      .map(
                        (q) =>
                          q.provider +
                          " " +
                          q.used +
                          "/" +
                          (q.total ?? "—") +
                          " (" +
                          q.status +
                          ")",
                      )
                      .join(", ")
                  : "necunoscută"}
              </p>
              <p>
                {measured.length
                  ? "De verificat · " + reviews + " · Blocate · " + blocked
                  : "Fără telemetrie de măsurare"}{" "}
                · La indisponibilitate · {fallback[k] || "verificare manuală"}
              </p>
            </div>
          );
        })}
      {tab === 5 && (
        <>
          <p>Măsurători în ultimele 24 de ore</p>
          {data.measures?.map((row, i) => (
            <p key={i}>
              {row.provider} · {row.simulated ? "simulare" : "transport extern"}{" "}
              · {row.state} × {row.n} · {row.units} unități rezervate · estimare{" "}
              {row.estimate == null
                ? "necunoscută"
                : row.estimate / 100 + " lei"}{" "}
              · cost{" "}
              {row.actual == null ? "necunoscut" : row.actual / 100 + " lei"}
            </p>
          ))}
          <p>
            Apeluri în jurnal {log.reduce((n, x) => n + x.calls, 0)} · cost
            necunoscut · 8 încercări/oră pe sursă, 8 scanări/oră pe destinație.
            Rezervă comercială neactivată.
          </p>
          <CostModel />
          {(["monthly", "sample", "parallel"] as const).map((k, i) => (
            <label className="block" key={k}>
              {["Credite Pro pilot", "Eșantion HTML", "Lucrări simultane"][i]}{" "}
              <input
                className={style}
                type="number"
                min={i === 1 ? 3 : 1}
                max={[4, 25, 3][i]}
                value={draft[k]}
                onChange={(e) =>
                  edit({ ...draft, [k]: Number(e.target.value) })
                }
              />
            </label>
          ))}
        </>
      )}
      {tab === 7 && (
        <>
          {(["subtitle", "example"] as const).map((k) =>
            (["ro", "en"] as const).map((l) => {
              const value =
                draft.copy[k] || (k === "example" ? examples.speed : intro);
              return (
                <label className="block" key={k + l}>
                  {k} · {l}
                  <textarea
                    className={style + " w-full"}
                    value={value[l]}
                    onChange={(e) =>
                      edit({
                        ...draft,
                        copy: {
                          ...draft.copy,
                          [k]: { ...value, [l]: e.target.value },
                        },
                      })
                    }
                  />
                </label>
              );
            }),
          )}
          <p>
            Anonim și distribuire · 24 h. PDF privat A4. Ofertele și datele
            clientului nu intră în SEO.
          </p>
        </>
      )}
      {tab === 8 &&
        history.map((h) => (
          <details key={h.revision}>
            <summary>
              v{h.revision} · {stamp(h.created)} · {h.actor} · {h.reason}
            </summary>
            <pre className="whitespace-pre-wrap break-all">
              {JSON.stringify(JSON.parse(h.config), null, 2)}
            </pre>
            <button
              type="button"
              className={style}
              onClick={() =>
                edit({ ...JSON.parse(h.config), revision: config.revision })
              }
            >
              Pregătește restaurarea
            </button>
          </details>
        ))}
      <div className="flex flex-wrap gap-4">
        {switches.map((k) => (
          <label key={k}>
            <input
              type="checkbox"
              checked={draft[k]}
              onChange={(e) => edit({ ...draft, [k]: e.target.checked })}
            />{" "}
            {names[k]}
          </label>
        ))}
      </div>
      <p>Modificări propuse · {changes.join(", ") || "—"}</p>
      <input
        className={style}
        maxLength={180}
        placeholder="Motiv obligatoriu"
        value={reason}
        onChange={(e) => explain(e.target.value)}
      />
      <button
        className={style}
        type="button"
        disabled={!allowed || !changes.length}
        onClick={() => send()}
      >
        Salvează revizia
      </button>{" "}
      <button className={style} type="button" onClick={load}>
        Reîncarcă
      </button>
      <p role="status">{status}</p>
    </section>
  );
}

function CostModel() {
  const labels = [
    "Scanări gratuite",
    "Reîncercări",
    "Retestări",
    "Randare",
    "Stocare",
    "Suport",
    "Furnizori",
    "Taxă de încasare unică",
  ];
  const [input, update] = useState<string[]>(() => labels.map(() => ""));
  const valid = input.every(
    (x) => x.trim() !== "" && Number.isFinite(Number(x)) && Number(x) >= 0,
  );
  const fee = Number(input[input.length - 1]),
    unit = input.slice(0, -1).reduce((n, x) => n + Number(x), 0);
  const gross = plans.lifetime.amount / 100;
  const ron = (n: number) =>
    n.toLocaleString("ro-RO", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  return (
    <details>
      <summary>Simulare Lifetime în lei</summary>
      <p>
        Ipoteze locale. Alocă fiecărui raport complet costul mediu pentru
        fiecare categorie. Taxa de încasare se aplică o dată pe licență. Marja
        estimată este înainte de impozite și TVA. Scenariul cu 10 rapoarte
        depășește pilotul.
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {labels.map((label, i) => (
          <label key={label}>
            {label}
            <input
              type="number"
              step="any"
              min={0}
              className={style + " w-full"}
              placeholder="necunoscut"
              value={input[i]}
              onChange={(e) =>
                update(input.map((v, j) => (i === j ? e.target.value : v)))
              }
            />
          </label>
        ))}
      </div>
      <div className="overflow-auto">
        <table className="w-full text-right">
          <caption>Scenarii pentru o licență de {gross} lei</caption>
          <thead>
            <tr>
              {[
                "Pe lună",
                "Ani",
                "Total",
                "Brut / raport",
                "Cost total",
                "Marjă",
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[1, 4, 10].flatMap((n) =>
              [1, 3, 5].map((years) => {
                const total = n * 12 * years,
                  cost = total * unit + fee;
                return (
                  <tr key={n + "-" + years}>
                    <td>{n}</td>
                    <td>{years}</td>
                    <td>{total}</td>
                    <td>{ron(gross / total)}</td>
                    <td>{valid ? ron(cost) : "necunoscut"}</td>
                    <td>{valid ? ron(gross - cost) : "necunoscută"}</td>
                  </tr>
                );
              }),
            )}
          </tbody>
        </table>
      </div>
    </details>
  );
}
