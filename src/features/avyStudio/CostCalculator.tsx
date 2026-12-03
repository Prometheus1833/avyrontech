import { useFreeExport } from "./freeExportContext";
import { useState } from "react";
import AccountReport from "./AccountReport";
import {
  calculateBatch,
  costLabels,
  defaultCosts,
  type CostInputs,
} from "./costModel";

type Scenario = { name: string; values: CostInputs };
const keys = Object.keys(costLabels) as Array<keyof CostInputs>;
function readHistory(): Scenario[] {
  try {
    const saved: unknown = JSON.parse(
      localStorage.getItem("avyron.studio.cost-scenarios.v1") ?? "[]",
    );
    return Array.isArray(saved)
      ? saved
          .filter(
            (v): v is Scenario =>
              v &&
              typeof v.name === "string" &&
              v.values &&
              keys.every((k) => typeof v.values[k] === "string") &&
              calculateBatch(v.values) !== null,
          )
          .slice(0, 20)
      : [];
  } catch {
    return [];
  }
}
export default function CostCalculator({ ro, rememberOnDevice = true }: { ro: boolean; rememberOnDevice?: boolean }) {
  const exportFile = useFreeExport();
  const label = (a: string, b: string) => (ro ? a : b);
  const [values, setValues] = useState({ ...defaultCosts });
  const [name, setName] = useState("");
  const [history, setHistory] = useState(() => rememberOnDevice ? readHistory() : []);
  const [notice, setNotice] = useState("");
  const result = calculateBatch(values);
  const locale = ro ? "ro-RO" : "en-GB";
  const money = (cents: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "RON",
    }).format(cents / 100);
  const percent = (n: number | null) =>
    n === null
      ? "—"
      : new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(n) +
        "%";
  const rows = result
    ? [
        [label("Unități vandabile", "Saleable units"), String(result.saleable)],
        [label("Cost total lot", "Batch cost"), money(result.cost)],
        [label("Cost unitar", "Unit cost"), money(result.unitCost)],
        [label("Venit din vânzări", "Sales revenue"), money(result.revenue)],
        [
          label("Comisioane și taxe", "Commission and charges"),
          money(result.charges),
        ],
        [label("Profit pe lot", "Batch profit"), money(result.profit)],
        [
          label("Marjă după comisioane", "Margin after fees"),
          percent(result.margin),
        ],
        [label("Adaos față de cost", "Markup on cost"), percent(result.markup)],
        [
          label(
            "Preț minim pe unitate pentru acoperirea costurilor",
            "Break-even selling price per unit",
          ),
          money(result.breakEven),
        ],
      ]
    : [];
  function persist(next: Scenario[]) {
    if (!rememberOnDevice) {
      setHistory(next);
      setNotice(label("Lista sesiunii a fost actualizată.", "Session list updated."));
      return;
    }
    try {
      localStorage.setItem(
        "avyron.studio.cost-scenarios.v1",
        JSON.stringify(next),
      );
      setHistory(next);
      setNotice(
        label(
          "Istoricul de pe dispozitiv a fost actualizat.",
          "Device history updated.",
        ),
      );
    } catch {
      setNotice(
        label(
          "Browserul nu a permis salvarea istoricului.",
          "The browser could not save the history.",
        ),
      );
    }
  }
  const reportTitle = name.trim() || "AVY Cost Calculator";
  const reportBody = [
    ...keys.map(k => costLabels[k][ro ? 0 : 1] + "\t" + (values[k] || "0")),
    ...rows.map(row => row.join("\t")),
  ].join("\n");
  function exportScenario() {
    exportFile("avy-cost-calculator.txt",new Blob([reportTitle,"\n",reportBody],{type:"text/plain;charset=utf-8"}));
  }
  return (
    <section id="service-editor"
      className="scroll-mt-24 mt-8 grid items-start gap-6 lg:grid-cols-2"
      aria-label="AVY Cost Calculator"
    >
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="font-display text-2xl font-bold">
          {label("Datele lotului", "Batch inputs")}
        </h2>
        <p className="my-3 text-sm text-muted-foreground">
          {label(
            "Introdu costurile întregului lot în lei. Calculatorul presupune vânzarea tuturor unităților rămase după pierderi. Comisionul și taxa se aplică veniturilor.",
            "Enter whole-batch costs in RON. The calculator assumes all units left after losses are sold. Commission and charges apply to sales revenue.",
          )}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {keys.map((k) => (
            <label key={k} className="grid gap-1 text-sm font-medium">
              {costLabels[k][ro ? 0 : 1]}
              <input
                inputMode={k === "units" ? "numeric" : "decimal"}
                value={values[k]}
                placeholder="0"
                onChange={(e) => setValues({ ...values, [k]: e.target.value })}
                className="min-w-0 rounded-lg border bg-background p-3"
              />
            </label>
          ))}
        </div>
      </div>
      <div className="rounded-2xl border bg-card p-5">
        <h2 className="font-display text-2xl font-bold">
          {label("Rezultatul lotului", "Batch results")}
        </h2>
        {!result ? (
          <p role="status">
            {label(
              "Verifică valorile. Folosește sume pozitive sau zero, până la două zecimale, cel puțin o unitate vandabilă și procente cumulate de comision și taxe sub 100%.",
              "Check your inputs. Use non-negative amounts with up to two decimals, at least one saleable unit and combined charges below 100%.",
            )}
          </p>
        ) : (
          <dl className="my-4 divide-y">
            {rows.map(([k, v]) => (
              <div
                key={k}
                className="flex items-baseline justify-between gap-3 py-2"
              >
                <dt>{k}</dt>
                <dd className="text-right font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <label className="grid gap-1">
          {label("Numele scenariului", "Scenario name")}
          <input
            className="rounded-lg border bg-background p-3"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            className="rounded-xl bg-primary px-4 py-3 text-primary-foreground disabled:opacity-50"
            disabled={!result || !name.trim() || history.length >= 20}
            onClick={() =>
              persist([
                { name: name.trim(), values: { ...values } },
                ...history,
              ])
            }
          >
            {rememberOnDevice ? label("Salvează pe acest dispozitiv", "Save on this device") : label("Păstrează în sesiune", "Keep in session")}
          </button>
          <button
            className="rounded-xl border px-4 py-3 disabled:opacity-50"
            disabled={!result}
            onClick={exportScenario}
          >
            {label("Descarcă rezultatul", "Download result")}
          </button>
          <button className="rounded-xl border px-4 py-3 disabled:opacity-50" disabled={!result}
            onClick={()=>{
              const lines = [[label("Indicator","Metric"),label("Valoare","Value")],...keys.map(k=>[costLabels[k][ro?0:1],(values[k].trim() || "0").replace(",",".")]),...rows];
              const csv = lines.map(row=>row.map(cell=>'"'+cell.replace(/"/g,'""')+'"').join(",")).join("\r\n");
              exportFile("avy-cost-calculator.csv",new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));
            }}>{label("Descarcă tabelul CSV","Download CSV table")}</button>
        </div>
        {result && import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY?.startsWith("sb_publishable_") && (
          <AccountReport title={reportTitle} body={reportBody} ro={ro} />
        )}
        <p role="status">{notice}</p>
      </div>
      {history.length > 0 && (
        <section className="rounded-2xl border p-5 lg:col-span-2">
          <h2 className="text-xl font-bold">
            {label("Compară scenariile salvate", "Compare saved scenarios")} (
            {history.length}/20)
          </h2>
          <ul className="divide-y">
            {history.map((s, i) => {
              const r = calculateBatch(s.values)!;
              return (
                <li key={i} className="flex flex-wrap items-center gap-4 py-3">
                  <strong>{s.name}</strong>
                  <span>
                    {label("Profit", "Profit")} {money(r.profit)}
                  </span>
                  <span>
                    {label("Marjă", "Margin")} {percent(r.margin)}
                  </span>
                  <button
                    className="min-h-11 underline"
                    onClick={() => {
                      setValues({ ...s.values });
                      setName(s.name);
                    }}
                  >
                    {label("Încarcă", "Load")}
                  </button>
                  <button
                    className="min-h-11 underline"
                    onClick={() =>
                      persist(history.filter((_, idx) => idx !== i))
                    }
                  >
                    {label("Elimină", "Remove")}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </section>
  );
}
