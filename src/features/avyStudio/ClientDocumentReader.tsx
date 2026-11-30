import { useEffect, useRef, useState } from "react";
import { cfAuth } from "@/lib/cfAuth";

const endpoint = "https://rwfnnjftbcykcapymvbu.supabase.co/rest/v1/avy_studio_client_documents";
const pageSize = 20;
type Summary = { id: string; title: string; revision: number };
type Document = Summary & { body: string };

async function request<T>(params: URLSearchParams, signal: AbortSignal, method = "GET", data?: object, rpc?: "avy_studio_create_document" | "avy_studio_file_usage"): Promise<T[]> {
  const { access_token } = await cfAuth.request<{ access_token: string }>("/api/auth/studio-token", { method: "POST", signal });
  if (!access_token) throw new Error("Missing Studio identity");
  const url = rpc ? new URL("rpc/" + rpc, endpoint) : new URL(endpoint);
  url.search = params.toString();
  const response = await fetch(url.toString(), {
    method, body: data && JSON.stringify(data),
    headers: {
      ...(data && { "Content-Type": "application/json", Prefer: "return=representation" }),
      apikey: import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY,
      authorization: "Bearer " + access_token,
    },
    credentials: "omit", redirect: "error", cache: "no-store", signal,
  });
  if (!response.ok) throw new Error("Studio request unsuccessful");
  return response.json();
}

function download(doc: Document) {
  const file = new Blob([doc.title, "\n\n", doc.body], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = "studio-" + doc.id + "-v" + doc.revision + ".txt";
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const button = "min-h-11 rounded-lg border px-3 text-sm focus-visible:ring-2";
function Editor({ original, owner, ro, onSaved, onCancel }: {
  original: Document | null; owner: string; ro: boolean;
  onSaved: (doc: Document) => void; onCancel: () => void;
}) {
  const [title, setTitle] = useState(original?.title ?? "");
  const [body, setBody] = useState(original?.body ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [conflict, setConflict] = useState(false);
  const [newId, setNewId] = useState(() => crypto.randomUUID());
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const bytes = new TextEncoder().encode(body).length;
  const tooLarge = bytes > 32768 && body !== original?.body;
  const valid = title.trim().length > 0 && !tooLarge;

  async function save(copy: boolean) {
    if (!valid || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSaving(true);
    setMessage("");
    const editing = original && !copy;
    const id = editing ? original.id : newId;
    const query = new URLSearchParams({ select: "id,title,body,revision" });
    const target = new URLSearchParams(query);
    target.set("id", "eq." + id);
    target.set("owner_id", "eq." + owner);
    const values = { title: title.trim(), body };
    try {
      let result: Document | undefined;
      if (editing) {
        const version = new URLSearchParams(target);
        version.set("revision", "eq." + original.revision);
        [result] = await request<Document>(version, controller.signal, "PATCH", values);
      } else {
        // Keep one UUID across retries, including when a successful POST response was lost.
        [result] = await request<Document>(query, controller.signal, "POST", {
          p_owner: owner, p_id: id, p_title: values.title, p_body: body,
        }, "avy_studio_create_document");
      }
      if (!result && editing) [result] = await request<Document>(target, controller.signal);
      if (result?.id === id && result.title === values.title && result.body === body) {
        if (!controller.signal.aborted) onSaved(result);
      } else if (!controller.signal.aborted) {
        if (!editing) setNewId(crypto.randomUUID());
        setConflict(true);
        setMessage(ro ? "Documentul s-a schimbat sau nu mai este disponibil. Poți salva textul ca document separat." : "The document changed or is no longer available. You can save your text as a separate document.");
      }
    } catch {
      if (!controller.signal.aborted) setMessage(ro ? "Salvarea nu a putut fi confirmată. Textul este încă în editor." : "The save could not be confirmed. Your text is still in the editor.");
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return <form className="space-y-3" onSubmit={event => { event.preventDefault(); void save(conflict); }}>
    <label className="block">{ro ? "Titlu" : "Title"}<input required maxLength={200} disabled={saving} value={title} onChange={event => setTitle(event.target.value)} className="block w-full rounded border bg-background p-2" /></label>
    <label className="block">{ro ? "Textul documentului" : "Document text"}<textarea rows={9} disabled={saving} value={body} onChange={event => setBody(event.target.value)} className="block w-full rounded border bg-background p-2" /></label>
    <p className="text-sm">{ro ? "Text nou: maximum 32 KiB. La salvare se păstrează ultimele 3 versiuni anterioare." : "New text: up to 32 KiB. Saving retains the last 3 previous versions."}</p>
    {!tooLarge && bytes >= 26215 && <p role="status">{ro ? "Textul se apropie de limită." : "Text is approaching the size limit."} {Math.ceil(bytes / 1024)} KiB / 32 KiB</p>}
    {tooLarge && <p role="alert">{ro ? "Textul depășește limita de 32 KiB." : "Text exceeds the 32 KiB limit."}</p>}
    {message && <p role="alert">{message}</p>}
    <div className="flex flex-wrap gap-2"><button className={button} disabled={!valid || saving}>
      {saving ? (ro ? "Se salvează…" : "Saving…") : conflict ? (ro ? "Salvează o copie" : "Save a copy") : (ro ? "Salvează" : "Save")}
    </button><button type="button" className={button} disabled={saving} onClick={onCancel}>{ro ? "Anulează" : "Cancel"}</button></div>
  </form>;
}

type Usage = { used_bytes: number; limit_bytes: number; used_files: number; file_bytes: number };
function FileUsage({ ro }: { ro: boolean }) {
  const [usage, setUsage] = useState<Usage | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    request<Usage>(new URLSearchParams(), controller.signal, "POST", {}, "avy_studio_file_usage")
      .then(([value]) => { if (!controller.signal.aborted) setUsage(value ?? null); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  const format = (bytes: number) => new Intl.NumberFormat(ro ? "ro" : "en", {maximumFractionDigits: 2}).format(bytes / 1048576);
  const near = usage && (usage.used_files >= 8 || usage.used_bytes >= usage.limit_bytes * 0.8);
  return <aside aria-label={ro ? "Limite de stocare" : "Storage limits"} className="space-y-1 text-sm">
    <p>{ro ? "Fișiere private: cel mult 2 MiB pe fișier, 10 fișiere și 10 MiB pe cont. Rezervarea pentru încărcare expiră după 10 minute." : "Private files: up to 2 MiB per file, 10 files and 10 MiB per account. Upload reservations expire after 10 minutes."}</p>
    {usage && <p>{ro ? "Spațiu ocupat sau rezervat" : "Used or reserved"}: {format(usage.used_bytes)} / {format(usage.limit_bytes)} MiB · {usage.used_files} / 10 {ro ? "fișiere" : "files"} · {format(usage.file_bytes)} MiB/{ro ? "fișier" : "file"}</p>}
    {near && <p role="status">{ro ? "Ai utilizat cel puțin 80% din spațiu sau din numărul de fișiere." : "You have used at least 80% of your storage or file count."}</p>}
    {failed && <p>{ro ? "Consumul actual nu a putut fi verificat." : "Current usage could not be checked."}</p>}
  </aside>;
}

export default function ClientDocumentReader({ owner, ro }: { owner: string; ro: boolean }) {
  const [editing, setEditing] = useState(false);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState("");
  const [retry, setRetry] = useState(0);
  const [rows, setRows] = useState<Summary[]>([]);
  const [doc, setDoc] = useState<Document | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ owner_id: "eq." + owner });
    async function load() {
      setState("loading");
      setDoc(null);
      setRows([]);
      if (selected) {
        params.set("select", "id,title,revision,body");
        params.set("id", "eq." + selected);
        const [item] = await request<Document>(params, controller.signal);
        if (!controller.signal.aborted) setDoc(item ?? null);
      } else {
        params.set("select", "id,title,revision");
        params.set("order", "created_at.desc,id.desc");
        params.set("offset", String(page * pageSize));
        params.set("limit", String(pageSize + 1));
        const items = await request<Summary>(params, controller.signal);
        if (!controller.signal.aborted) setRows(items);
      }
      if (!controller.signal.aborted) setState("ready");
    }
    void load().catch(() => { if (!controller.signal.aborted) setState("error"); });
    return () => controller.abort();
  }, [owner, selected, page, retry]);

  if (editing) return <Editor original={selected ? doc : null} owner={owner} ro={ro} onCancel={() => setEditing(false)} onSaved={saved => {
    setEditing(false);
    setDoc(saved);
    setSelected(saved.id);
  }} />;
  return <div className="mt-4 space-y-3">
    {state === "ready" && !selected && <FileUsage ro={ro} />}
    {selected && <button className={button} onClick={() => setSelected("")}>{ro ? "Înapoi la documente" : "Back to documents"}</button>}
    {state === "loading" && <p role="status">{ro ? "Se încarcă…" : "Loading…"}</p>}
    {state === "error" && <div role="alert">{ro ? "Documentele nu au putut fi încărcate." : "Documents could not be loaded."} <button className={button} onClick={() => setRetry(n => n + 1)}>{ro ? "Reîncearcă" : "Retry"}</button></div>}
    {state === "ready" && (selected ? doc ? <article className="space-y-3">
      <h3 className="break-words font-semibold">{doc.title}</h3>
      <p className="whitespace-pre-wrap break-words">{doc.body}</p>
      <button className={button} onClick={() => setEditing(true)}>{ro ? "Editează" : "Edit"}</button>
      <button className={button} onClick={() => download(doc)}>{ro ? "Descarcă documentul (.txt)" : "Download document (.txt)"}</button>
    </article> : <p>{ro ? "Documentul nu mai este disponibil." : "This document is no longer available."}</p> : <>
      <button className={button} onClick={() => setEditing(true)}>{ro ? "Document nou" : "New document"}</button>
      {!rows.length && <p>{ro ? "Nu există documente pe această pagină." : "There are no documents on this page."}</p>}
      <ul>{rows.slice(0, pageSize).map(item => <li key={item.id}><button className="min-h-11 break-words text-left underline" onClick={() => setSelected(item.id)}>{item.title}</button></li>)}</ul>
      {page > 0 && <button className={button} onClick={() => setPage(p => p - 1)}>{ro ? "Pagina anterioară" : "Previous page"}</button>}
      {rows.length > pageSize && <button className={button} onClick={() => setPage(p => p + 1)}>{ro ? "Pagina următoare" : "Next page"}</button>}
    </>)}
  </div>;
}
