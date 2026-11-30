import { useEffect, useState } from "react";
import { cfAuth } from "@/lib/cfAuth";

const endpoint = "https://rwfnnjftbcykcapymvbu.supabase.co/rest/v1/avy_studio_client_documents";
const pageSize = 20;
type Summary = { id: string; title: string; revision: number };
type Document = Summary & { body: string };

async function read<T>(params: URLSearchParams, signal: AbortSignal): Promise<T[]> {
  const { access_token } = await cfAuth.request<{ access_token: string }>("/api/auth/studio-token", { method: "POST", signal });
  if (!access_token) throw new Error("Missing Studio identity");
  const response = await fetch(endpoint + "?" + params, {
    headers: {
      apikey: import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY,
      authorization: "Bearer " + access_token,
    },
    credentials: "omit", redirect: "error", cache: "no-store", signal,
  });
  if (!response.ok) throw new Error("Studio read unsuccessful");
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
export default function ClientDocumentReader({ owner, ro }: { owner: string; ro: boolean }) {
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
        const [item] = await read<Document>(params, controller.signal);
        if (!controller.signal.aborted) setDoc(item ?? null);
      } else {
        params.set("select", "id,title,revision");
        params.set("order", "created_at.desc,id.desc");
        params.set("offset", String(page * pageSize));
        params.set("limit", String(pageSize + 1));
        const items = await read<Summary>(params, controller.signal);
        if (!controller.signal.aborted) setRows(items);
      }
      if (!controller.signal.aborted) setState("ready");
    }
    void load().catch(() => { if (!controller.signal.aborted) setState("error"); });
    return () => controller.abort();
  }, [owner, selected, page, retry]);

  return <div className="mt-4 space-y-3">
    {selected && <button className={button} onClick={() => setSelected("")}>{ro ? "Înapoi la documente" : "Back to documents"}</button>}
    {state === "loading" && <p role="status">{ro ? "Se încarcă…" : "Loading…"}</p>}
    {state === "error" && <div role="alert">{ro ? "Documentele nu au putut fi încărcate." : "Documents could not be loaded."} <button className={button} onClick={() => setRetry(n => n + 1)}>{ro ? "Reîncearcă" : "Retry"}</button></div>}
    {state === "ready" && (selected ? doc ? <article className="space-y-3">
      <h3 className="break-words font-semibold">{doc.title}</h3>
      <p className="whitespace-pre-wrap break-words">{doc.body}</p>
      <button className={button} onClick={() => download(doc)}>{ro ? "Descarcă documentul (.txt)" : "Download document (.txt)"}</button>
    </article> : <p>{ro ? "Documentul nu mai este disponibil." : "This document is no longer available."}</p> : <>
      {!rows.length && <p>{ro ? "Nu există documente pe această pagină." : "There are no documents on this page."}</p>}
      <ul>{rows.slice(0, pageSize).map(item => <li key={item.id}><button className="min-h-11 break-words text-left underline" onClick={() => setSelected(item.id)}>{item.title}</button></li>)}</ul>
      {page > 0 && <button className={button} onClick={() => setPage(p => p - 1)}>{ro ? "Pagina anterioară" : "Previous page"}</button>}
      {rows.length > pageSize && <button className={button} onClick={() => setPage(p => p + 1)}>{ro ? "Pagina următoare" : "Next page"}</button>}
    </>)}
  </div>;
}
