import { useEffect, useRef, useState } from "react";
import { ensureStudioWorkspace, studioFetch } from "./studioFetch";

type Kit = { brand_name: string; primary_color: string; revision: number };
type Props = { owner: string; ro: boolean; nameLimit?: number; onApply?: (name: string, color: string) => void };
const path = "/rest/v1/avy_studio_brand_kits";
const select = "brand_name,primary_color,revision";
const button = "min-h-11 rounded-lg border px-3 text-sm focus-visible:ring-2";

async function readKit(owner: string, signal: AbortSignal): Promise<Kit | null> {
  const query = new URLSearchParams({ select, owner_id: "eq." + owner });
  const response = await studioFetch(path + "?" + query, { method: "GET", signal });
  if (!response.ok) throw new Error("Could not read brand kit");
  const rows: Kit[] = await response.json();
  return rows[0] ?? null;
}

function KitPanel({ owner, ro, nameLimit = 28, onApply }: Props) {
  const [kit, setKit] = useState<Kit | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#6d5dfc");
  const [status, setStatus] = useState<"loading" | "ready" | "saving" | "failed" | "conflict">("loading");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setMessage("");
    readKit(owner, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setKit(result);
      setName(result?.brand_name ?? "");
      setColor(result?.primary_color ?? "#6d5dfc");
      setStatus("ready");
    }).catch(() => { if (!controller.signal.aborted) setStatus("failed"); });
    return () => { controller.abort(); pending.current?.abort(); };
  }, [owner, reload]);

  async function save() {
    if (pending.current || status !== "ready" || !name.trim()) return;
    const controller = new AbortController();
    pending.current = controller;
    setStatus("saving");
    setMessage("");
    const values = { brand_name: name.trim(), primary_color: color.toLowerCase() };
    const query = new URLSearchParams({ select });
    try {
      if (kit) {
        query.set("owner_id", "eq." + owner);
        query.set("revision", "eq." + kit.revision);
      } else {
        await ensureStudioWorkspace(owner, controller.signal);
        query.set("on_conflict", "owner_id");
      }
      const response = await studioFetch(path + "?" + query, {
        method: kit ? "PATCH" : "POST", signal: controller.signal,
        body: JSON.stringify(kit ? values : { owner_id: owner, ...values }),
        headers: { "Content-Type": "application/json", Prefer: kit ? "return=representation" : "resolution=ignore-duplicates,return=representation" },
      });
      if (!response.ok) throw new Error("Save could not be confirmed");
      const rows: Kit[] = await response.json();
      const saved = rows[0] ?? await readKit(owner, controller.signal);
      if (controller.signal.aborted) return;
      if (saved?.brand_name === values.brand_name && saved.primary_color.toLowerCase() === values.primary_color) {
        setKit(saved);
        setName(saved.brand_name);
        setStatus("ready");
        setMessage(ro ? "Brand Kit salvat." : "Brand Kit saved.");
      } else setStatus("conflict");
    } catch {
      if (!controller.signal.aborted) {
        setStatus("ready");
        setMessage(ro ? "Salvarea nu a putut fi confirmată. Poți reîncerca." : "Save could not be confirmed. You can try again.");
      }
    } finally { pending.current = null; }
  }

  if (status === "loading") return <p role="status">{ro ? "Se încarcă…" : "Loading…"}</p>;
  if (status === "failed") return <div role="alert">{ro ? "Brand Kit nu a putut fi citit." : "Brand Kit could not be loaded."} <button type="button" className={button} onClick={() => setReload(n => n + 1)}>{ro ? "Reîncearcă" : "Retry"}</button></div>;
  if (onApply) return kit ? <div className="space-y-2">
    <p className="break-words">{kit.brand_name} · {kit.primary_color} · v{kit.revision}</p>
    {kit.brand_name.length > nameLimit && <p>{ro ? `Atelierul acceptă primele ${nameLimit} caractere ale numelui.` : `The workshop accepts the first ${nameLimit} characters of the name.`}</p>}
    <button type="button" className={button} onClick={() => onApply(kit.brand_name.slice(0, nameLimit).replace(/[\uD800-\uDBFF]$/, ""), kit.primary_color)}>{ro ? "Aplică numele și culoarea" : "Apply name and colour"}</button>
  </div> : <p>{ro ? "Poți crea un Brand Kit în contul tău AVYRON." : "You can create a Brand Kit in your AVYRON account."}</p>;

  return <form className="space-y-3" onSubmit={event => {event.preventDefault(); void save();}}>
    <label className="block">{ro ? "Numele mărcii" : "Brand name"}<input className="block w-full rounded border bg-background p-2" maxLength={120} required value={name} disabled={status === "saving"} onChange={event => setName(event.target.value)} /></label>
    <label className="block">{ro ? "Culoare principală" : "Primary colour"} <input type="color" value={color} disabled={status === "saving"} onChange={event => setColor(event.target.value)} /> {color}</label>
    {status === "conflict" ? <div role="alert">{ro ? "Brand Kit s-a schimbat între timp. Poți copia valorile de mai sus înainte de reîncărcare." : "Brand Kit has changed. You can copy your entries before reloading."} <button type="button" className={button} onClick={() => setReload(n => n + 1)}>{ro ? "Încarcă versiunea salvată" : "Load saved version"}</button></div>
      : <button className={button} disabled={!name.trim() || status === "saving" || (kit?.brand_name === name.trim() && kit.primary_color.toLowerCase() === color.toLowerCase())}>{ro ? "Salvează Brand Kit" : "Save Brand Kit"}</button>}
    {message && <p role="status">{message}</p>}
  </form>;
}

export default function BrandKit(props: Props) {
  const [open, setOpen] = useState(false);
  return <div className="mt-3 space-y-3">
    <button type="button" className={button} aria-expanded={open} onClick={() => setOpen(!open)}>{props.onApply ? (props.ro ? "Preia din Brand Kit" : "Use Brand Kit") : "AVY Brand Kit"}</button>
    {open && <KitPanel {...props} />}
  </div>;
}
