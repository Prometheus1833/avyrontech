import { downloadStudioFile } from "@/features/avyStudio/downloadStudioFile";
import { useState } from "react";
import { cfAuth } from "@/lib/cfAuth";
import { useLang } from "@/i18n/LanguageContext";
import { studioCategories } from "@/features/avyStudio/registry";

const base = "/api/collaborations/production/rehearsals";
const actions = {
  submitted: ["Confirmă primirea", "Acknowledge"],
  accepted: ["Începe producția", "Start production"],
  in_production: ["Treci la controlul calității", "Start quality control"],
  quality_control: ["Confirmă expedierea", "Confirm shipment"],
  shipped: ["Confirmă livrarea", "Confirm delivery"],
} as const;
type Row = {
  id: string;
  quantity: number;
  service: string;
  state: string;
  revision: number;
};
export default function ProductionRehearsals() {
  const { lang } = useLang(),
    ro = lang === "ro";
  const [rows, setRows] = useState<Row[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  async function load(row?: Row) {
    setBusy(true);
    setError(false);
    try {
      if (row)
        await cfAuth.request(base + "/" + row.id, {
          method: "POST",
          body: JSON.stringify({ from: row.state, revision: row.revision }),
        });
      setRows((await cfAuth.request<{ items: Row[] }>(base)).items);
    } catch {
      setError(true);
      setRows([]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      className="rounded-xl border border-white/15 p-4"
      onToggle={(e) => {
        if (e.currentTarget.open) void load();
      }}
    >
      <summary className="cursor-pointer py-2 font-semibold">
        {ro
          ? "Simulări de producție alocate"
          : "Assigned production rehearsals"}
      </summary>
      {error ? (
        <button
          type="button"
          className="min-h-11 underline"
          onClick={() => void load()}
        >
          {ro ? "Reîncarcă simulările" : "Reload rehearsals"}
        </button>
      ) : busy ? (
        <p role="status">{ro ? "Se încarcă…" : "Loading…"}</p>
      ) : (
        !rows.length && (
          <p>
            {ro
              ? "Nu ai simulări active alocate."
              : "You have no active assignments."}
          </p>
        )
      )}
      <ul className="grid gap-3">
        {rows.map((row) => {
          const action = Object.prototype.hasOwnProperty.call(
            actions,
            row.state,
          )
            ? actions[row.state as keyof typeof actions]
            : undefined;
          return (
            <li key={row.id}>
              <strong>
                {studioCategories.find((c) => c.id === row.service)?.[lang]} ·{" "}
                {row.quantity} {ro ? "buc." : "units"}
              </strong>
              <p>{row.state}</p>
              <button
                type="button"
                className="mr-3 min-h-11 underline"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError(false);
                  try {
                    const response = await cfAuth.requestResponse(
                      base + "/" + row.id + "/worksheet",
                    );
                    downloadStudioFile(
                      "avy-production-rehearsal.csv",
                      await response.blob(),
                    );
                  } catch {
                    setError(true);
                    setRows([]);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {ro ? "Fișă de simulare CSV" : "Rehearsal worksheet (CSV)"}
              </button>
              {action && (
                <button
                  className="min-h-11 underline"
                  disabled={busy}
                  type="button"
                  onClick={() => void load(row)}
                >
                  {ro ? "Simulare" : "Rehearsal"} · {action[ro ? 0 : 1]}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
