import { useEffect, useRef, useState } from "react";
import { studioFetch } from "./studioFetch";
import { WorkspaceFiles } from "./WorkspaceFiles";

const endpoint = "/rest/v1/avy_studio_client_documents";
const pageSize = 20;
type Summary = { id: string; title: string; revision: number };
type Document = Summary & { body: string };

async function request<T>(params: URLSearchParams, signal: AbortSignal, method = "GET", data?: object, resource?: "rpc/avy_studio_create_document" | "rpc/avy_studio_file_usage" | "rpc/avy_studio_restore_document_revision" | "avy_studio_document_history"): Promise<T[]> {
  const path = resource ? "/rest/v1/" + resource : endpoint;
  const response = await studioFetch(path + (params.size ? "?" + params : ""), {
    method, body: data && JSON.stringify(data),
    headers: {
      ...(data && { "Content-Type": "application/json" }),
      ...(method !== "GET" && { Prefer: "return=representation" }),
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
        }, "rpc/avy_studio_create_document");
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

function DeleteDocument({ doc, owner, ro, onBack, onDeleted }: {
  doc: Document; owner: string; ro: boolean; onBack: () => void; onDeleted: () => void;
}) {
  const [status, setStatus] = useState<"ready" | "pending" | "changed" | "unconfirmed">("ready");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function remove() {
    if (pending.current || status !== "ready") return;
    const controller = new AbortController();
    pending.current = controller;
    setStatus("pending");
    try {
      const params = new URLSearchParams({
        select: "id", id: "eq." + doc.id, owner_id: "eq." + owner, revision: "eq." + doc.revision,
      });
      const rows = await request<{ id: string }>(params, controller.signal, "DELETE");
      if (controller.signal.aborted) return;
      if (rows.length === 1 && rows[0].id === doc.id) onDeleted();
      else setStatus("changed");
    } catch {
      if (!controller.signal.aborted) setStatus("unconfirmed");
    } finally {
      pending.current = null;
    }
  }

  return <section className="space-y-3">
    <h3 className="break-words font-semibold">{ro ? "Ștergi documentul" : "Delete document"} „{doc.title}”?</h3>
    <p>{ro ? "Ștergerea elimină definitiv documentul și versiunile lui anterioare." : "Deleting permanently removes this document and its previous versions."}</p>
    {status === "pending" && <p role="status">{ro ? "Se șterge…" : "Deleting…"}</p>}
    {status === "changed" && <p role="alert">{ro ? "Versiunea deschisă s-a schimbat sau documentul nu mai este disponibil." : "The open version has changed or the document is no longer available."}</p>}
    {status === "unconfirmed" && <p role="alert">{ro ? "Ștergerea nu a putut fi confirmată. Redeschide documentul pentru a verifica." : "Deletion could not be confirmed. Reopen the document to check."}</p>}
    <div className="flex flex-wrap gap-2">
      <button className={button} disabled={status === "pending"} onClick={onBack}>
        {status === "ready" ? (ro ? "Anulează" : "Cancel") : (ro ? "Redeschide documentul" : "Reopen document")}
      </button>
      {status === "ready" && <button className={button} onClick={() => void remove()}>{ro ? "Șterge definitiv" : "Delete permanently"}</button>}
    </div>
  </section>;
}

type ArchivedRevision = Pick<Document, "title" | "body" | "revision">;

function RevisionHistory({ doc, ro, onBack, onRestored }: {
  doc: Document; ro: boolean; onBack: () => void; onRestored: (result: Document) => void;
}) {
  const [versions, setVersions] = useState<ArchivedRevision[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      document_id: "eq." + doc.id, select: "title,body,revision", order: "revision.desc", limit: "3",
    });
    request<ArchivedRevision>(params, controller.signal, "GET", undefined, "avy_studio_document_history")
      .then(rows => { if (!controller.signal.aborted) setVersions(rows); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => { controller.abort(); pending.current?.abort(); };
  }, [doc.id]);

  async function restore(version: ArchivedRevision) {
    if (pending.current || failed) return;
    const controller = new AbortController();
    pending.current = controller;
    setSaving(true);
    try {
      const [saved] = await request<Document>(new URLSearchParams({ select: "id,title,body,revision" }),
        controller.signal, "POST", {
          p_document_id: doc.id, p_source_revision: version.revision, p_expected_revision: doc.revision,
        }, "rpc/avy_studio_restore_document_revision");
      if (controller.signal.aborted) return;
      if (saved?.id === doc.id && saved.revision > doc.revision && saved.title === version.title && saved.body === version.body) {
        onRestored(saved);
      } else {
        setFailed(true);
      }
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return <section className="space-y-3">
    <h3 className="break-words font-semibold">{ro ? "Istoric versiuni" : "Version history"} · {doc.title}</h3>
    <p>{ro ? "Versiunea deschisă" : "Open version"}: {doc.revision}</p>
    {failed ? <p role="alert">{ro ? "Istoricul sau restaurarea nu au putut fi confirmate. Redeschide documentul pentru a vedea versiunea curentă." : "The history or restore could not be confirmed. Reopen the document to see the current version."}</p>
      : versions === null ? <p role="status">{ro ? "Se încarcă…" : "Loading…"}</p>
      : versions.length === 0 && <p>{ro ? "Nu există versiuni anterioare." : "There are no previous versions."}</p>}
    {versions?.map(version => {
      const oversized = version.body !== doc.body && new TextEncoder().encode(version.body).length > 32768;
      return <details key={version.revision} className="rounded-lg border p-3">
        <summary className="cursor-pointer break-words py-2">{ro ? "Versiunea" : "Version"} {version.revision} · {version.title}</summary>
        <p className="my-2 whitespace-pre-wrap break-words">{version.body}</p>
        <button className={button} onClick={() => download({ ...version, id: doc.id })}>{ro ? "Descarcă versiunea (.txt)" : "Download version (.txt)"}</button>
        {oversized ? <p className="text-sm">{ro ? "Această versiune depășește limita de restaurare de 32 KiB." : "This version exceeds the 32 KiB restore limit."}</p> :
          <button className={button} disabled={saving || failed} onClick={() => void restore(version)}>
            {ro ? "Restaurează ca versiune nouă" : "Restore as a new version"}
          </button>}
      </details>;
    })}
    {saving && <p role="status">{ro ? "Se restaurează…" : "Restoring…"}</p>}
    <button className={button} disabled={saving} onClick={onBack}>{ro ? "Redeschide documentul" : "Reopen document"}</button>
  </section>;
}

type Usage = { used_bytes: number; limit_bytes: number; used_files: number; file_bytes: number };
function FileUsage({ ro, owner }: { ro: boolean; owner: string }) {
  const [filesOpen, setFilesOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    request<Usage>(new URLSearchParams(), controller.signal, "POST", {}, "rpc/avy_studio_file_usage")
      .then(([value]) => { if (!controller.signal.aborted) setUsage(value ?? null); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [refresh]);
  const format = (bytes: number) => new Intl.NumberFormat(ro ? "ro" : "en", {maximumFractionDigits: 2}).format(bytes / 1048576);
  const near = usage && (usage.used_files >= 8 || usage.used_bytes >= usage.limit_bytes * 0.8);
  return <aside aria-label={ro ? "Limite de stocare" : "Storage limits"} className="space-y-1 text-sm">
    <p>{ro ? "Fișiere private: cel mult 2 MiB pe fișier, 10 fișiere și 10 MiB pe cont. Rezervarea pentru încărcare expiră după 10 minute." : "Private files: up to 2 MiB per file, 10 files and 10 MiB per account. Upload reservations expire after 10 minutes."}</p>
    {usage && <p>{ro ? "Spațiu ocupat sau rezervat" : "Used or reserved"}: {format(usage.used_bytes)} / {format(usage.limit_bytes)} MiB · {usage.used_files} / 10 {ro ? "fișiere" : "files"} · {format(usage.file_bytes)} MiB/{ro ? "fișier" : "file"}</p>}
    {near && <p role="status">{ro ? "Ai utilizat cel puțin 80% din spațiu sau din numărul de fișiere." : "You have used at least 80% of your storage or file count."}</p>}
    {failed && <p>{ro ? "Consumul actual nu a putut fi verificat." : "Current usage could not be checked."}</p>}
    <button className={button} aria-expanded={filesOpen} onClick={() => setFilesOpen(!filesOpen)}>{ro ? "Fișiere Workspace" : "Workspace files"}</button>
    {filesOpen && <WorkspaceFiles owner={owner} ro={ro} maxBytes={usage?.file_bytes} onChange={() => setRefresh(n => n + 1)} />}
  </aside>;
}

export default function ClientDocumentReader({ owner, ro }: { owner: string; ro: boolean }) {
  const [deleting, setDeleting] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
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

  if (deleting && doc) return <DeleteDocument doc={doc} owner={owner} ro={ro} onBack={() => {
    setDeleting(false);
    setRetry(n => n + 1);
  }} onDeleted={() => {
    setDeleting(false);
    setSelected("");
    setPage(0);
  }} />;
  if (historyOpen && doc) return <RevisionHistory doc={doc} ro={ro} onBack={() => {
    setHistoryOpen(false);
    setRetry(n => n + 1);
  }} onRestored={saved => {
    setDoc(saved);
    setHistoryOpen(false);
  }} />;
  if (editing) return <Editor original={selected ? doc : null} owner={owner} ro={ro} onCancel={() => setEditing(false)} onSaved={saved => {
    setEditing(false);
    setDoc(saved);
    setSelected(saved.id);
  }} />;
  return <div className="mt-4 space-y-3">
    {state === "ready" && !selected && <FileUsage ro={ro} owner={owner} />}
    {selected && <button className={button} onClick={() => setSelected("")}>{ro ? "Înapoi la documente" : "Back to documents"}</button>}
    {state === "loading" && <p role="status">{ro ? "Se încarcă…" : "Loading…"}</p>}
    {state === "error" && <div role="alert">{ro ? "Documentele nu au putut fi încărcate." : "Documents could not be loaded."} <button className={button} onClick={() => setRetry(n => n + 1)}>{ro ? "Reîncearcă" : "Retry"}</button></div>}
    {state === "ready" && (selected ? doc ? <article className="space-y-3">
      <h3 className="break-words font-semibold">{doc.title}</h3>
      <p className="whitespace-pre-wrap break-words">{doc.body}</p>
      <button className={button} onClick={() => setEditing(true)}>{ro ? "Editează" : "Edit"}</button>
      {doc.revision > 1 && <button className={button} onClick={() => setHistoryOpen(true)}>{ro ? "Istoric versiuni" : "Version history"}</button>}
      <button className={button} onClick={() => download(doc)}>{ro ? "Descarcă documentul (.txt)" : "Download document (.txt)"}</button>
      <button className={button} onClick={() => setDeleting(true)}>{ro ? "Șterge documentul" : "Delete document"}</button>
    </article> : <p>{ro ? "Documentul nu mai este disponibil." : "This document is no longer available."}</p> : <>
      <button className={button} onClick={() => setEditing(true)}>{ro ? "Document nou" : "New document"}</button>
      {!rows.length && <p>{ro ? "Nu există documente pe această pagină." : "There are no documents on this page."}</p>}
      <ul>{rows.slice(0, pageSize).map(item => <li key={item.id}><button className="min-h-11 break-words text-left underline" onClick={() => setSelected(item.id)}>{item.title}</button></li>)}</ul>
      {page > 0 && <button className={button} onClick={() => setPage(p => p - 1)}>{ro ? "Pagina anterioară" : "Previous page"}</button>}
      {rows.length > pageSize && <button className={button} onClick={() => setPage(p => p + 1)}>{ro ? "Pagina următoare" : "Next page"}</button>}
    </>)}
  </div>;
}
