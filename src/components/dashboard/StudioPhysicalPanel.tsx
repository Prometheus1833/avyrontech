import { minimumPrintRun } from "@/shared/studioPrintBriefs";
import PhysicalMappings from "./PhysicalMappings";
import { useState, type FormEvent } from "react";
import { cfAuth } from "@/lib/cfAuth";
import { studioCategories, studioInDevelopment } from "@/features/avyStudio/registry";
import {
  physicalUses,
  quoteFields,
  rankRehearsals,
  type RoutingSample,
  rehearsalSteps, rehearsalLabels, type RehearsalStep,
  suppliers,
  type RehearsalRow,
  type Supplier,
} from "@/shared/studioPhysical";

const base = "/api/produse/admin/physical";
const field =
  "min-h-11 w-full rounded-lg border border-white/20 bg-slate-950 px-3 text-white";
const button =
  "min-h-11 rounded-lg border border-white/25 px-3 disabled:opacity-50";
const money = (minor: number) =>
  new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format(
    minor / 100,
  );

type RehearsalHistory = {
  revision: number;
  estimated: number;
  actual: number | null;
  events: { revision: number; state: RehearsalStep }[];
};

export default function StudioPhysicalPanel() {
  const [service, setService] =
    useState<keyof typeof physicalUses>("carte-de-vizita");
  const [provider, setProvider] = useState<Supplier>("printurionline");
  const [rows, setRows] = useState<
    (RehearsalRow & { routing: RoutingSample })[]
  >([]);
  const [catalog, setCatalog] = useState<{ key: string; label: string }[]>([]);
  const [spec, setSpec] = useState<{sku:string;groups:{title:string;locked:boolean;options:string[]}[]}>();
  const [registry,setRegistry]=useState<{id:Supplier;source:string;technicalLookup:boolean;credentialConfigured:boolean|null;decision:string}[]>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const refresh = async () =>
    setRows(
      (
        await cfAuth.request<{
          items: (RehearsalRow & { routing: RoutingSample })[];
        }>(base + "/rehearsals")
      ).items,
    );
  async function perform(task: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await task();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Datele nu au putut fi verificate.",
      );
    } finally {
      setBusy(false);
    }
  }
  const [history, setHistory] = useState<{ id: string; data: RehearsalHistory }>();
  const [attempt, setAttempt] = useState<{ key: string; id: string }>();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const costs = Object.fromEntries(
      Object.keys(quoteFields).map((key) => [key, Number(data.get(key))]),
    );
    const routing = {
      specification: String(data.get("specification")),
      days: Number(data.get("days")),
      quality: Number(data.get("quality")),
      incidentBps: Number(data.get("incidentBps")),
      available: data.has("available"),
      compatible: data.has("compatible"),
      whiteLabel: data.has("whiteLabel"),
      destinationConfirmed: data.has("destinationConfirmed"),
    };
    const input = {
      routing,
      service,
      supplier: provider,
      quantity: Number(data.get("quantity")),
      costs,
    };
    const key = JSON.stringify(input),
      id = attempt?.key === key ? attempt.id : crypto.randomUUID();
    setAttempt({ key, id });
    await perform(async () => {
      await cfAuth.request(base + "/rehearsals", {
        method: "POST",
        body: JSON.stringify({ ...input, id }),
      });
      await refresh();
      setMessage("Simulare salvată pentru 24 de ore.");
    });
  }
  return (
    <details
      className="rounded-2xl border border-white/10 p-4"
      onToggle={(e) => {
        if (e.currentTarget.open) void perform(refresh);
      }}
    >
      <summary className="cursor-pointer py-2 font-semibold">
        AVY Studio · producție externalizată
      </summary>
      <p className="my-3 text-sm text-slate-300">
        Simulare internă în RON, fără încasare sau trimitere în producție.
        Introdu costurile pentru întregul tiraj. 100 de puncte de bază
        reprezintă 1%.
      </p>
      <details className="my-4 rounded-lg border p-3">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">Registrul furnizorilor</summary>
        <button type="button" className={button} disabled={busy} onClick={()=>void perform(async()=>{
          const data=await cfAuth.request<{items:NonNullable<typeof registry>}>(base+"/suppliers");
          setRegistry(data.items);
        })}>Verifică integrările și aprobările</button>
        {registry && <ul className="mt-3 grid gap-2 sm:grid-cols-2">{registry.map(v=><li key={v.id} className="border-t py-2">
          <strong>{suppliers[v.id].name}</strong>
          <p>{suppliers[v.id].channel} · {v.technicalLookup ? (v.credentialConfigured ? "Cheie configurată" : "Necesită cheie API") : "Necesită acord cu partenerul"}</p>
          <p>{v.decision==="approved"?"Furnizor aprobat":v.decision==="suspended"?"Furnizor suspendat":"Aprobare comercială în așteptare"}</p>
          <a className="underline" href={v.source}>Documentația furnizorului</a>
        </li>)}</ul>}
      </details>
      <PhysicalMappings/>
      <fieldset disabled={busy} className="min-w-0">
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={save}>
          <label>
            Serviciu
            <select
              className={field}
              value={service}
              onChange={(e) => setService(e.target.value as typeof service)}
            >
              {studioCategories
                .filter((c) => physicalUses[c.id])
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.ro}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Furnizor de evaluat
            <select
              className={field}
              value={provider}
              onChange={(e) => {
                setProvider(e.target.value as Supplier);
                setCatalog([]);
                setSpec(undefined);
                setMessage("");
              }}
            >
              {Object.entries(suppliers).map(([id, p]) => (
                <option key={id} value={id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm sm:col-span-2">
            {physicalUses[service]} · {suppliers[provider].channel} ·{" "}
            <a className="underline" href={suppliers[provider].source}>
              Documentația furnizorului
            </a>
          </p>
          <label>
            Tiraj
            <input
              className={field}
              key={service}
              name="quantity"
              type="number"
              min={minimumPrintRun(service) ?? 1}
              max="100000"
              required
              defaultValue={minimumPrintRun(service) ?? 1}
            />
          </label>
          <label>
            Referință comună pentru material, dimensiune și finisaj
            <input
              className={field}
              name="specification"
              pattern="[A-Za-z0-9._\-]{1,80}"
              required
              placeholder="ex. carton-mat-90x50-v1"
            />
          </label>
          <label>
            Producție și livrare (zile)
            <input
              className={field}
              type="number"
              name="days"
              required
              min={1}
              max={365}
            />
          </label>
          <label>
            Scor calitate în scenariu (0–100)
            <input
              className={field}
              type="number"
              name="quality"
              required
              min={0}
              max={100}
            />
          </label>
          <label>
            Incidente în scenariu (puncte de bază)
            <input
              className={field}
              type="number"
              name="incidentBps"
              required
              min={0}
              max={10000}
            />
          </label>
          <fieldset className="grid gap-1">
            <legend>Ipoteze de comparare pentru România</legend>
            {Object.entries({
              available: "Disponibil",
              compatible: "Compatibil tehnic",
              whiteLabel: "Ambalaj white-label",
              destinationConfirmed: "Livrare la destinație",
            }).map(([key, label]) => (
              <label key={key} className="flex min-h-11 items-center gap-2">
                <input type="checkbox" name={key} />
                {label}
              </label>
            ))}
          </fieldset>
          {Object.entries(quoteFields).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                className={field}
                name={key}
                type="number"
                min={key === "production" ? 1 : 0}
                max={
                  key === "markupBps"
                    ? 100000
                    : key.endsWith("Bps")
                      ? 10000
                      : 100000000
                }
                required
                defaultValue={key === "production" ? undefined : 0}
              />
            </label>
          ))}
          <button className={button}>Calculează și salvează simularea</button>
        </form>
        <button
            className={button + " mt-3"}
            type="button"
            onClick={() =>
              void perform(async () => {
                const result = await cfAuth.request<{
                  items: { key: string; label: string }[];
                }>(base + "/catalog/" + provider, { method: "POST" });
                setCatalog(result.items);
                setMessage(
                  result.items.length + " variante mapate și nesuspendate.",
                );
              })
            }
          >
            Variante selectate pentru {suppliers[provider].name}
          </button>
        {provider === "printcom" && (
          <button
            className={button + " mt-3"}
            type="button"
            onClick={() =>
              void perform(async () => {
                const result = await cfAuth.request<{ listed: boolean }>(
                  base + "/printcom/destination-ro",
                  { method: "POST" },
                );
                setMessage(
                  result.listed
                    ? "România apare în lista staging. Verifică separat configurația și adresa."
                    : "România nu a fost identificată în răspunsul staging.",
                );
              })
            }
          >
            Verifică destinația România în staging
          </button>
        )}
        {provider === "gelato" && (
          <form
            className="my-4 grid gap-2 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void perform(async () => {
                const pages = String(data.get("pages") || "");
                const result = await cfAuth.request<{
                  printable: boolean;
                  supportsRomania: boolean;
                  tiers: {
                    quantity: number;
                    price: number;
                    currency: string;
                  }[];
                }>(
                  base +
                    "/gelato/specifications/" +
                    encodeURIComponent(String(data.get("sku"))) +
                    (pages ? "?pages=" + encodeURIComponent(pages) : ""),
                  { method: "POST" },
                );
                setMessage(
                  result.printable && result.supportsRomania
                    ? "Produs imprimabil pentru RO. Tarife de producție raportate: " +
                        (result.tiers
                          .map(
                            (t) =>
                              t.quantity +
                              " buc. · " +
                              t.price +
                              " " +
                              t.currency,
                          )
                          .join(" / ") ||
                          "niciun tarif pentru această configurație")
                    : "Disponibilitatea pentru România nu este confirmată.",
                );
              });
            }}
          >
            <label>
              UID produs Gelato
              <input
                className={field}
                name="sku"
                required
                pattern="[a-zA-Z0-9_\-]{1,250}"
              />
            </label>
            <label>
              Pagini pentru carte sau album
              <input
                className={field}
                type="number"
                min="1"
                max="2000"
                name="pages"
              />
            </label>
            <button className={button}>
              Verifică produsul și tarifele pentru România
            </button>
          </form>
        )}
        {catalog.length > 0 && (
          <ul className="max-h-48 overflow-auto">
            {catalog.map((p) => (
              <li key={p.label + ":" + p.key}>
                {p.label} · {p.key}
                {!studioInDevelopment.has(p.label) && (provider === "gelato" || provider === "printcom") && <button className={button+" ml-2"} disabled={busy} type="button" onClick={()=>void perform(async ()=>{
                  setSpec(undefined);
                  const detail = await cfAuth.request<{kind:"configuration";groups:{title:string;locked:boolean;options:string[]}[]} | {kind:"eu-stock";status:string;replenishment:string|null}>(base+"/catalog/"+provider+"/"+encodeURIComponent(p.key)+"/details",{method:"POST"});
                  if(detail.kind === "configuration") setSpec({sku:p.key,groups:detail.groups});
                  else {
                    const labels:Record<string,string> = {"in-stock":"în stoc","out-of-stock":"indisponibil","out-of-stock-replenishable":"în reaprovizionare","non-stockable":"produs fără stoc raportat","not-supported":"produs nerecunoscut"};
                    setMessage(p.key+" · Stoc regional UE · "+labels[detail.status]+(detail.replenishment?" · reaprovizionare "+detail.replenishment:""));
                  }
                })}>{provider==="gelato"?"Verifică stocul regional UE":"Consultă configurațiile din staging"}</button>}
                {spec?.sku===p.key && <dl className="p-3">{spec.groups.map((g,i)=><div key={i}><dt className="font-semibold">{g.title}{g.locked?" · fix":""}</dt><dd>{g.options.join(", ") || "Fără opțiuni raportate"}</dd></div>)}</dl>}
              </li>
            ))}
          </ul>
        )}
        <ul className="mt-4 grid gap-3">
          {rows.map((row) => (
            <li key={row.id} className="rounded-xl border border-white/15 p-3">
              <h3 className="font-semibold">
                {physicalUses[row.service]} · {suppliers[row.supplier].name} ·{" "}
                {row.quantity} buc.
              </h3>
              <p>
                Specificație {row.routing.specification} · {row.routing.days}{" "}
                zile
              </p>
              <p>
                Total cu TVA {money(row.result.gross)} · marjă brută{" "}
                {money(row.result.grossMargin)} · contribuție{" "}
                {money(row.result.contribution)}
              </p>
              <p>
                {row.result.marginPassed
                  ? "Prag de contribuție îndeplinit"
                  : "Blocat sub pragul de contribuție"}{" "}
                · {rehearsalLabels[row.state]}
              </p>
              <button type="button" className={button} onClick={() => void perform(async () => {
                const data = await cfAuth.request<RehearsalHistory>(base + "/rehearsals/" + row.id + "/history");
                setHistory({ id: row.id, data });
              })}>Verifică istoricul și costul</button>
              {history?.id === row.id && history.data.revision === row.revision && <div className="my-3 border-l-2 border-violet-400 pl-3 text-sm">
                <p>Cost estimat pentru tiraj · {money(history.data.estimated)}</p>
                {history.data.actual === null ? <p>Costul facturat în simulare așteaptă reconcilierea.</p> :
                  <p>Cost reconciliat · {money(history.data.actual)} · Diferență față de estimare · {money(history.data.actual - history.data.estimated)}</p>}
                <ol aria-label="Ultimele 50 de schimbări de etapă">
                  {history.data.events.map(event => <li key={event.revision}>{event.revision}. {rehearsalLabels[event.state]}</li>)}
                </ol>
              </div>}
              {(row.state === "delivered" || row.state === "refunded") && (
                <form
                  className="my-3 grid gap-2 sm:grid-cols-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const data = new FormData(e.currentTarget);
                    void perform(async () => {
                      const result = await cfAuth.request<{
                        deltaMinor: number;
                      }>(base + "/rehearsals/" + row.id + "/reconcile", {
                        method: "POST",
                        body: JSON.stringify({
                          currency: data.get("currency"),
                          actualMinor: Number(data.get("actual")),
                          ronPerUnitMicros: Math.round(
                            Number(data.get("rate")) * 1000000,
                          ),
                        }),
                      });
                      setHistory(undefined);
                      setMessage(
                        "Diferență de cost față de estimare: " +
                          money(result.deltaMinor),
                      );
                    });
                  }}
                >
                  <label>
                    Cost final simulat, inclusiv transport (unități minore)
                    <input
                      className={field}
                      required
                      name="actual"
                      type="number"
                      min="0"
                      max="100000000"
                    />
                  </label>
                  <label>
                    Monedă
                    <select className={field} name="currency">
                      <option>RON</option>
                      <option>EUR</option>
                    </select>
                  </label>
                  <label>
                    Curs în RON folosit pentru costul final
                    <input
                      className={field}
                      name="rate"
                      type="number"
                      required
                      step="0.000001"
                      min="0.000001"
                      max="20"
                      defaultValue="1"
                    />
                  </label>
                  <button className={button}>
                    Reconciliază costul simulat
                  </button>
                </form>
              )}
              {row.state === "submitted" && !row.assigned && (
                <form
                  className="my-3 grid gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const code = String(
                      new FormData(e.currentTarget).get("code"),
                    );
                    void perform(async () => {
                      await cfAuth.request(
                        base + "/rehearsals/" + row.id + "/assign",
                        {
                          method: "POST",
                          body: JSON.stringify({ code, confirmed: true }),
                        },
                      );
                      await refresh();
                      setMessage(
                        "Simulare alocată în portalul colaboratorului.",
                      );
                    });
                  }}
                >
                  <label>
                    Codul fișei de colaborator
                    <input
                      className={field}
                      name="code"
                      maxLength={100}
                      required
                    />
                  </label>
                  <label>
                    <input type="checkbox" required /> Confirm accesul acestui
                    colaborator la simulare.
                  </label>
                  <button className={button}>Alocă simularea</button>
                </form>
              )}
              {row.state === "quoted" && (
                <button
                  type="button"
                  className={button}
                  onClick={() => {
                    const matches = rankRehearsals(
                      rows,
                      row,
                      row.routing.days,
                      row.routing.quality,
                      Date.now(),
                    );
                    setMessage(
                      matches.length
                        ? "Scenarii compatibile din ultimele 25, ordonate după cost, calitate, termen și incidente: " +
                            matches
                              .map(
                                (m) =>
                                  suppliers[m.supplier].name +
                                  " · " +
                                  money(m.result.landed),
                              )
                              .join(" / ")
                        : "Niciun scenariu compatibil cu termenul, calitatea și pragul selectate.",
                    );
                  }}
                >
                  Compară același tiraj și aceeași specificație
                </button>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {rehearsalSteps[row.state]
                  .filter((s) => row.result.marginPassed || s === "cancelled")
                  .map((to) => (
                    <button
                      type="button"
                      className={button}
                      key={to}
                      onClick={() =>
                        void perform(async () => {
                          await cfAuth.request(
                            base + "/rehearsals/" + row.id + "/step",
                            {
                              method: "POST",
                              body: JSON.stringify({
                                from: row.state,
                                to,
                                revision: row.revision,
                              }),
                            },
                          );
                          await refresh();
                        })
                      }
                    >
                      Simulează · {rehearsalLabels[to]}
                    </button>
                  ))}
              </div>
            </li>
          ))}
        </ul>
      </fieldset>
      <p role="status" className="mt-3 text-sm">
        {message}
      </p>
    </details>
  );
}
