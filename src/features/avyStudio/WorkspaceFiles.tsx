import { isDesignService } from "./designDraft";
import { isStudioQuoteService } from "@/shared/studioQuoteServices";
import { categoryPaths, publicStudioCategories } from "./registry";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {publicSiteHref} from "@/lib/appHost";
import { deleteFile, downloadFile, listFiles, syncFile, uploadFile, type WorkspaceFile } from "./workspaceFilesApi";

const AlbumReaders = lazy(() => import("./AlbumReaders"));

function documentEditorLink(row:WorkspaceFile,ro:boolean) {
  if(row.state!=="ready" || !row.original_name.endsWith(".json")) return null;
  const lang = ro ? "ro" : "en";
  for (const service of publicStudioCategories) {
    const path = categoryPaths(service)[lang];
    if (isStudioQuoteService(service.id) && row.original_name.startsWith("avy-quote--" + service.id + "--"))
      return publicSiteHref(path + "#quote-workspace");
    if (isDesignService(service.id) && row.original_name.startsWith("avy-design--" + service.id + "--"))
      return publicSiteHref(path + "#design-workspace");
    if (service.stage === "document-editor" && !isStudioQuoteService(service.id) && row.original_name.startsWith("avy-document--" + service.id + "--"))
      return publicSiteHref(path + (service.id === "card-digital-urgenta" ? "?format=emergency" : "") + "#document-workspace");
  }
  return null;
}
const button = "min-h-11 rounded-lg border px-3 text-sm focus-visible:ring-2";
const labels = {
  ro: { reserved: "Încărcare neconfirmată", ready: "Disponibil", rejected: "Dimensiune neconfirmată", released: "Eliberat" },
  en: { reserved: "Upload unconfirmed", ready: "Available", rejected: "Size mismatch", released: "Released" },
};

export function WorkspaceFiles({ owner, ro, maxBytes, onChange }: {
  owner: string; ro: boolean; maxBytes?: number; onChange: () => void;
}) {
  const [rows, setRows] = useState<WorkspaceFile[] | null>(null);
  const [sharing, setSharing] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [selection, setSelection] = useState<{ file: File; id: string } | null>(null);
  const [confirmId, setConfirmId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoadError(false);
    listFiles(owner, controller.signal).then(result => {
      if (!controller.signal.aborted) setRows(result);
    }).catch(() => { if (!controller.signal.aborted) setLoadError(true); });
    return () => controller.abort();
  }, [owner, refresh]);

  async function run(action: (signal: AbortSignal) => Promise<void>, changesFiles = true) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setMessage("");
    try {
      await action(controller.signal);
    } catch {
      if (!controller.signal.aborted) setMessage(ro
        ? "Operația nu a putut fi confirmată. Verifică lista. Pentru încărcare, poți reîncerca folosind același fișier."
        : "The operation could not be confirmed. Check the list. For uploads, you can retry with the same file.");
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) {
        setBusy(false);
        if (changesFiles) { setRefresh(n => n + 1); onChange(); }
      }
    }
  }

  async function upload(signal: AbortSignal) {
    if (!selection || !maxBytes) return;
    const result = await uploadFile(owner, selection.id, selection.file, signal);
    if (signal.aborted) return;
    if (result.state === "reserved") throw new Error("Unconfirmed upload");
    setSelection(null);
    if (input.current) input.current.value = "";
    setMessage(result.state === "ready"
      ? (ro ? "Fișierul a fost salvat." : "File saved.")
      : (ro ? "Fișierul nu a fost acceptat. Verifică lista înaintea unei noi încercări." : "The file was not accepted. Check the list before trying again."));
  }

  return <section className="space-y-3 rounded-xl border p-3" aria-label={ro ? "Fișiere private" : "Private files"}>
    {maxBytes && maxBytes > 0 ? <div className="flex flex-wrap items-end gap-2">
      <label className="min-w-0">{ro ? "Alege un fișier" : "Choose a file"}
        <input ref={input} type="file" disabled={busy} className="block w-full max-w-full" onChange={event => {
          const file = event.target.files?.[0];
          setSelection(null);
          setMessage("");
          if (!file) return;
          if (!file.size || file.size > Math.min(2097152, maxBytes) || Array.from(file.name.trim()).length > 255 || !file.name.trim()) {
            setMessage(ro ? "Alege un fișier nevid, în limita afișată, cu un nume de cel mult 255 de caractere." : "Choose a non-empty file within the displayed limit, with a name of up to 255 characters.");
            event.target.value = "";
          } else setSelection({ file, id: crypto.randomUUID() });
        }} />
      </label>
      <button className={button} disabled={!selection || busy} onClick={() => void run(upload)}>{ro ? "Încarcă fișierul" : "Upload file"}</button>
    </div> : <p>{ro ? "Încărcarea este indisponibilă." : "Uploads are unavailable."}</p>}
    {busy && <p role="status">{ro ? "Se procesează…" : "Processing…"}</p>}
    {message && <p role="status">{message}</p>}
    {loadError ? <p role="alert">{ro ? "Lista fișierelor nu a putut fi actualizată." : "The file list could not be refreshed."}</p>
      : rows === null ? <p role="status">{ro ? "Se încarcă lista…" : "Loading files…"}</p>
      : rows.length === 0 && <p>{ro ? "Nu ai fișiere în Workspace." : "Your Workspace contains no files."}</p>}
    <ul className="space-y-2">{rows?.map(row => <li key={row.request_id} className="space-y-2 rounded-lg border p-2">
      <p className="break-all font-medium">{row.original_name}</p>
      <p>{labels[ro ? "ro" : "en"][row.state]} · {Math.ceil(row.expected_bytes / 1024)} KiB</p>
      <div className="flex flex-wrap gap-2">
        {documentEditorLink(row,ro) && <a className={button+" inline-flex items-center"} href={documentEditorLink(row,ro)!}>{ro?"Deschide editorul documentului":"Open document editor"}</a>}
        {row.state === "ready" && <button className={button} disabled={busy} onClick={() => void run(signal => downloadFile(owner, row, signal), false)}>{ro ? "Descarcă" : "Download"}</button>}
        {row.state === "reserved" && <button className={button} disabled={busy} onClick={() => void run(async signal => {
          const result = await syncFile(row.request_id, signal);
          if (!signal.aborted) setMessage(labels[ro ? "ro" : "en"][result.state]);
        })}>{ro ? "Verifică încărcarea" : "Check upload"}</button>}
        {(row.state === "ready" || row.state === "rejected") && (confirmId === row.request_id ? <>
          <span className="w-full">{ro ? "Ștergi definitiv acest fișier?" : "Permanently delete this file?"}</span>
          <button className={button} disabled={busy} onClick={() => setConfirmId("")}>{ro ? "Anulează" : "Cancel"}</button>
          <button className={button} disabled={busy} onClick={() => void run(async signal => {
            await deleteFile(owner, row.request_id, signal);
            if (!signal.aborted) { setConfirmId(""); setMessage(ro ? "Fișier șters." : "File deleted."); }
          })}>{ro ? "Șterge definitiv" : "Delete permanently"}</button>
        </> : <button className={button} disabled={busy} onClick={() => setConfirmId(row.request_id)}>{ro ? "Șterge" : "Delete"}</button>)}
      </div>
    </li>)}</ul>
    <button type="button" className={button} aria-expanded={sharing} onClick={()=>setSharing(!sharing)}>{ro ? "Invitații pentru albume" : "Album invitations"}</button>
    {sharing && <Suspense fallback={null}><AlbumReaders key={owner} owner={owner} files={rows ?? []} ro={ro}/></Suspense>}
    <button className={button} disabled={busy} onClick={() => { setRefresh(n => n + 1); onChange(); }}>{ro ? "Actualizează lista" : "Refresh list"}</button>
  </section>;
}
