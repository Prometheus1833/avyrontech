import { useState, type FormEvent } from "react";
import { cfAuth } from "@/lib/cfAuth";
import { suppliers, type Supplier } from "@/shared/studioPhysical";

const base = "/api/produse/admin/physical/qualification";
const labels = {
  supplier: "Furnizor",
  division: "Categorie",
  service: "Serviciu",
  variant: "Variantă și revizie tehnică",
};
type Scope = keyof typeof labels;
type Check = {
  scope: Scope;
  revision: number;
  decision: "approved" | "suspended" | "pending";
  evidence: string;
};
type Result = { checks: Check[]; qualified: boolean };
type Props = {
  sku: string;
  supplier: Supplier;
  variant_key: string;
  revision: number;
  stage: string;
  service: string;
};

export default function PhysicalQualification({ row }: { row: Props }) {
  const target = {
    sku: row.sku,
    supplier: row.supplier,
    key: row.variant_key,
    revision: row.revision,
  };
  const [result, setResult] = useState<Result>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const refresh = async () => {
    setResult(
      await cfAuth.request<Result>(
        base +
          "?" +
          new URLSearchParams({ ...target, revision: String(target.revision) }),
      ),
    );
  };
  async function load() {
    setBusy(true);
    setMessage("");
    try {
      await refresh();
    } catch {
      setMessage("Verificarea a eșuat. Reîncarcă registrul variantelor.");
    } finally {
      setBusy(false);
    }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      data = new FormData(form);
    const scope = data.get("scope") as Scope;
    const current = result?.checks.find((r) => r.scope === scope);
    if (!current || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await cfAuth.request(base, {
        method: "POST",
        body: JSON.stringify({
          ...target,
          scope,
          expected: current.revision,
          decision: data.get("decision"),
          evidence: data.get("evidence"),
          confirmed: data.has("confirmed"),
        }),
      });
      form.reset();
      await refresh();
      setMessage("Decizia a fost înregistrată.");
    } catch {
      setMessage(
        "Verifică revizia și dovada. Aprobarea variantei cere o mostră verificată.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !result && !busy) void load();
      }}
    >
      <summary className="min-h-11 cursor-pointer py-2">
        Calificare comercială · {suppliers[row.supplier].name}
      </summary>
      {result && (
        <div>
          <p>
            {result.qualified
              ? "Aprobările sunt complete pentru această revizie."
              : "Aprobări pentru această configurație"}
          </p>
          <ul>
            {result.checks.map((r) => (
              <li key={r.scope}>
                {labels[r.scope]} ·{" "}
                {r.decision === "approved"
                  ? "Aprobat"
                  : r.decision === "suspended"
                    ? "Suspendat"
                    : "În așteptare"}{" "}
                {r.evidence && "· " + r.evidence}
              </li>
            ))}
          </ul>
          <form className="my-3 grid max-w-xl gap-2" onSubmit={save}>
            <fieldset className="grid gap-2" disabled={busy}>
              <label>
                Nivelul deciziei{" "}
                <select name="scope" defaultValue="variant">
                  {result.checks.map((r) => (
                    <option key={r.scope} value={r.scope}>
                      {labels[r.scope]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Decizie{" "}
                <select name="decision" required defaultValue="">
                  <option disabled value="">
                    Alege decizia
                  </option>
                  <option value="approved">Aprobă</option>
                  <option value="suspended">Suspendă</option>
                </select>
              </label>
              <label>
                Referința documentului justificativ{" "}
                <input
                  name="evidence"
                  className="block min-h-11 w-full rounded border bg-background px-2"
                  minLength={4}
                  maxLength={240}
                  required
                />
              </label>
              <label>
                <input required name="confirmed" type="checkbox" /> Confirm
                dovezile și aplicarea deciziei tuturor variantelor din nivelul
                selectat.
              </label>
              <button className="min-h-11 rounded border px-3">
                Înregistrează decizia
              </button>
            </fieldset>
          </form>
        </div>
      )}
      <button
        type="button"
        className="min-h-11 underline"
        onClick={() => void load()}
        disabled={busy}
      >
        Actualizează situația
      </button>
      <p role="status">{message}</p>
    </details>
  );
}
