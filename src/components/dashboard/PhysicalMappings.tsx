import PhysicalQualification from "./PhysicalQualification";
import { useRef, useState } from "react";
import { cfAuth } from "@/lib/cfAuth";
import { studioCategories, studioInDevelopment } from "@/features/avyStudio/registry";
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
  stage: keyof typeof stages;
  created_at: number;
};
const stages = {
  documented: "Documentat",
  sandbox_verified: "Sandbox verificat",
  sample_verified: "Mostră verificată",
  suspended: "Suspendat",
} as const;
type Page = { items: Row[]; next: number | null };
function VariantHistory({ row }: { row: Row }) {
  const [page, setPage] = useState<Page>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function load(before?: number) {
    setBusy(true);
    setError(false);
    const query = new URLSearchParams({
      sku: row.sku,
      supplier: row.supplier,
      key: row.variant_key,
    });
    if (before) query.set("before", String(before));
    try {
      const result = await cfAuth.request<Page>(base + "/history?" + query);
      setPage((prev) => ({
        items: before
          ? [...(prev?.items ?? []), ...result.items]
          : result.items,
        next: result.next,
      }));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      {!page && (
        <button
          type="button"
          className="min-h-11 underline"
          onClick={() => void load()}
          disabled={busy}
        >
          Istoricul variantei
        </button>
      )}
      {page && (
        <ol>
          {page.items.map((v) => (
            <li key={v.revision} className="border-l pl-3 my-2">
              <strong>
                v{v.revision} · {stages[v.stage]}
              </strong>{" "}
              · {new Date(v.created_at).toLocaleDateString("ro-RO")}
              <p>
                {v.material} · {v.finish} · {v.dimensions} · {v.supplier_sku} ·{" "}
                {v.preset}
              </p>
              <p>{v.evidence}</p>
            </li>
          ))}
        </ol>
      )}
      {page?.next && (
        <button
          type="button"
          className="min-h-11 underline"
          disabled={busy}
          onClick={() => void load(page.next!)}
        >
          Revizii anterioare
        </button>
      )}
      {error && (
        <p role="alert">Istoricul nu a putut fi încărcat. Reîncearcă.</p>
      )}
    </div>
  );
}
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
  const [next, setNext] = useState<number | null>(null);
  const [editing, setEditing] = useState<Row>();
  const formRef = useRef<HTMLFormElement>(null);
  const refresh = async (before?: number) => {
    const page = await cfAuth.request<Page>(
      base + (before ? "?before=" + before : ""),
    );
    setRows((prev) => (before ? [...prev, ...page.items] : page.items));
    setNext(page.next);
  };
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
        key={
          editing
            ? [
                editing.sku,
                editing.supplier,
                editing.variant_key,
                editing.revision,
              ].join("|")
            : "new"
        }
        ref={formRef}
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
            formRef.current?.reset();
            setEditing(undefined);
            await refresh();
            setStatus("Versiune înregistrată.");
          });
        }}
      >
        <fieldset disabled={busy} className="my-3 grid gap-2 sm:grid-cols-2">
          <label>
            Serviciu Studio
            <select
              name="service"
              defaultValue={editing?.service}
              className={input}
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
            Furnizor
            {editing && (
              <input type="hidden" name="supplier" value={editing.supplier} />
            )}
            <select
              name="supplier"
              disabled={!!editing}
              defaultValue={editing?.supplier}
              className={input}
            >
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
              <input
                required
                className={input}
                name={k}
                defaultValue={
                  editing &&
                  (k === "key"
                    ? editing.variant_key
                    : k === "supplierSku"
                      ? editing.supplier_sku
                      : editing[k as keyof Row])
                }
                readOnly={!!editing && (k === "sku" || k === "key")}
              />
            </label>
          ))}
          <label>
            Stadiu
            <select
              name="stage"
              defaultValue={editing?.stage}
              className={input}
            >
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
              value={editing?.revision ?? 0}
              readOnly
              min="0"
              required
              className={input}
            />
          </label>
          {editing && (
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => setEditing(undefined)}
            >
              Renunță la revizie
            </button>
          )}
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
              {stages[r.stage]} · {r.evidence}
            </p>
            <button
              type="button"
              className="min-h-11 underline"
              disabled={busy}
              onClick={() => {
                setEditing(r);
                requestAnimationFrame(() =>
                  formRef.current
                    ?.querySelector<HTMLInputElement>('[name="material"]')
                    ?.focus(),
                );
              }}
            >
              Revizuiește varianta
            </button>
            {!studioInDevelopment.has(r.service) && <>
              <PhysicalQualification key={"qualification-"+r.revision} row={r}/>
              <VariantHistory key={r.revision} row={r} />
            </>}
          </li>
        ))}
      </ul>
      {next && (
        <button
          type="button"
          disabled={busy}
          className="min-h-11 underline"
          onClick={() => void run(() => refresh(next))}
        >
          Mai multe variante
        </button>
      )}
      <p role="status">{status}</p>
    </details>
  );
}
