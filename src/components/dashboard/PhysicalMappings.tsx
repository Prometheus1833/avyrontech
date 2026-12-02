import { useState } from "react";
import { cfAuth } from "@/lib/cfAuth";
import { studioCategories } from "@/features/avyStudio/registry";
import {
  physicalUses,
  suppliers,
  type Supplier,
} from "@/shared/studioPhysical";
const base = "/api/produse/admin/physical/variants";
type Row = {
  sku: string;
  supplier: Supplier;
  variant_key: string;
  service: keyof typeof physicalUses;
  revision: number;
  material: string;
  finish: string;
  dimensions: string;
  supplier_sku: string;
  preset: string;
  evidence: string;
  stage: string;
};
const fields = {
  sku: "SKU AVYRON cu articol contabil",
  key: "Cheie variantă",
  supplierSku: "SKU furnizor",
  material: "Material confirmat",
  finish: "Finisaj confirmat",
  dimensions: "Dimensiuni confirmate",
  preset: "Versiune preset tehnic",
  evidence: "Referință ofertă, documentație sau probă",
};
export default function PhysicalMappings() {
  const [rows, setRows] = useState<Row[]>([]),
    [busy, setBusy] = useState(false),
    [status, setStatus] = useState("");
  const refresh = async () =>
    setRows((await cfAuth.request<{ items: Row[] }>(base)).items);
  const run = async (f: () => Promise<void>) => {
    setBusy(true);
    setStatus("");
    try {
      await f();
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Operațiunea a eșuat.");
    } finally {
      setBusy(false);
    }
  };
  const input =
    "block w-full min-h-11 rounded-md border border-white/25 bg-slate-950 px-2";
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open) void run(refresh);
      }}
      className="my-4 rounded-lg border border-white/20 p-3"
    >
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">
        Mapări tehnice pentru producție
      </summary>
      <p className="text-sm">
        Înregistrează dovezile primite pentru fiecare combinație de articol,
        furnizor și material. Versiunile sunt private și păstrează istoricul.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const values = Object.fromEntries(new FormData(e.currentTarget));
          void run(async () => {
            await cfAuth.request(base, {
              method: "POST",
              body: JSON.stringify({
                ...values,
                version: Number(values.version),
              }),
            });
            await refresh();
            setStatus("Versiune înregistrată.");
          });
        }}
      >
        <fieldset disabled={busy} className="my-3 grid gap-2 sm:grid-cols-2">
          <label>
            Serviciu Studio
            <select name="service" className={input}>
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
            Furnizor
            <select name="supplier" className={input}>
              {Object.entries(suppliers).map(([k, p]) => (
                <option key={k} value={k}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {Object.entries(fields).map(([k, label]) => (
            <label key={k}>
              {label}
              <input required className={input} name={k} />
            </label>
          ))}
          <label>
            Stadiu
            <select name="stage" className={input}>
              <option value="documented">Documentat</option>
              <option value="sandbox_verified">Sandbox verificat</option>
              <option value="sample_verified">Mostră verificată</option>
              <option value="suspended">Suspendat</option>
            </select>
          </label>
          <label>
            Revizie curentă (0 la creare)
            <input
              name="version"
              type="number"
              defaultValue="0"
              min="0"
              required
              className={input}
            />
          </label>
          <button className="min-h-11 rounded border px-3">
            Înregistrează versiunea
          </button>
        </fieldset>
      </form>
      <ul>
        {rows.map((r) => (
          <li
            className="my-2 break-words"
            key={[r.sku, r.supplier, r.variant_key].join("|")}
          >
            <strong>
              {r.sku} · {r.variant_key} · v{r.revision}
            </strong>
            <p>
              {suppliers[r.supplier].name} · {r.supplier_sku} · {r.material} ·{" "}
              {r.finish} · {r.dimensions} · {r.preset}
            </p>
            <p>
              {r.stage} · {r.evidence}
            </p>
          </li>
        ))}
      </ul>
      <p role="status">{status}</p>
    </details>
  );
}
