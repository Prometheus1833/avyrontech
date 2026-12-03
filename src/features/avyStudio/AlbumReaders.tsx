import { useEffect, useRef, useState } from "react";
import { studioFetch } from "./studioFetch";
import { readWorkspaceFile, type WorkspaceFile } from "./workspaceFilesApi";
import { downloadStudioFile } from "./downloadStudioFile";
import { parseServiceDocument } from "./serviceDocuments";

const albumName = /^avy-document--(arhiva-familiei|carti-personalizate-copii|cadouri-digitale|pagini-comemorative)--.+\.json$/;
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
const endpoint = "/rest/v1/avy_studio_album_readers";
type Invitation = {
  owner_id: string; reader_id: string; file_id: string; original_name: string;
  expected_bytes: number; expires_at: string; slot: number;
};

export default function AlbumReaders({ owner, files, ro }: {owner:string; files:WorkspaceFile[]; ro:boolean}) {
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [ready, setReady] = useState(false);
  const [revision, refresh] = useState(0);
  const [selected, setSelected] = useState("");
  const [code, setCode] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const pending = useRef<AbortController|null>(null);
  const t = (romanian:string, english:string) => ro ? romanian : english;
  const control = "min-h-11 rounded-lg border px-3";
  const albums = files.filter(row => row.state === "ready" && albumName.test(row.original_name));
  const file = albums.find(row => row.request_id === selected);
  const readers = invitations.filter(row => row.owner_id === owner && row.file_id === selected);
  const received = invitations.filter(row => row.reader_id === owner);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    const controller = new AbortController();
    setReady(false);
    const query = new URLSearchParams({select:"owner_id,reader_id,file_id,original_name,expected_bytes,expires_at,slot", order:"expires_at.desc"});
    studioFetch(endpoint + "?" + query, {signal:controller.signal}).then(async response => {
      if (!response.ok) throw Error();
      const rows:Invitation[] = await response.json();
      if (!controller.signal.aborted) {setInvitations(rows); setReady(true);}
    }).catch(() => {if (!controller.signal.aborted) setMessage(ro ? "Accesul la albume nu a putut fi verificat." : "Album access could not be verified.");});
    return () => controller.abort();
  }, [owner,revision,ro]);

  async function run(action:(signal:AbortSignal)=>Promise<void>, success:string, reload=true) {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller; setBusy(true); setMessage("");
    try {
      await action(controller.signal);
      if (!controller.signal.aborted) setMessage(success);
    } catch { if (!controller.signal.aborted) setMessage(t("Operația nu a putut fi confirmată. Verifică lista și reîncearcă.", "The action could not be confirmed. Refresh the list and try again.")); }
    finally {
      if (!controller.signal.aborted) {setBusy(false); if (reload) refresh(n=>n+1);}
      pending.current=null;
    }
  }
  async function invite(signal:AbortSignal) {
    const reader = code.trim().toLowerCase();
    const slot = Array.from({length:8},(_,index)=>index+1).find(n => !readers.some(row=>row.slot === n));
    if (!file || !slot || !uuid.test(reader) || reader === owner) throw Error();
    const response = await studioFetch(endpoint,{method:"POST",signal,headers:{"Content-Type":"application/json"},
      body:JSON.stringify({file_id:file.request_id,reader_id:reader,slot,original_name:file.original_name,expected_bytes:file.expected_bytes})});
    if (!response.ok) throw Error();
    if (!signal.aborted) setCode("");
  }
  function revoke(row:Invitation) {
    void run(async signal => {
      const query = new URLSearchParams({owner_id:"eq."+row.owner_id, file_id:"eq."+row.file_id, reader_id:"eq."+row.reader_id});
      const response = await studioFetch(endpoint+"?"+query,{method:"DELETE",signal});
      if (!response.ok) throw Error();
    },t("Acces retras.", "Access removed."));
  }
  async function download(row:Invitation,signal:AbortSignal) {
    const service=albumName.exec(row.original_name)?.[1];
    if (service !== "arhiva-familiei" && service !== "carti-personalizate-copii" && service !== "cadouri-digitale" && service !== "pagini-comemorative") throw Error();
    const blob = await readWorkspaceFile(row.owner_id,{...row,request_id:row.file_id,state:"ready"},signal);
    const album=parseServiceDocument(await blob.text(),service);
    if (!signal.aborted) downloadStudioFile(service+".json",new Blob([JSON.stringify(album)],{type:"application/json"}));
  }
  return <section aria-label={t("Acces la albume", "Album access")} className="grid gap-3 border-t py-3">
    <label className="grid gap-1">{t("Codul tău pentru invitații", "Your invitation code")}
      <input className={control} readOnly value={owner} onFocus={event=>event.target.select()} />
    </label>
    {!!albums.length && <>
      <label className="grid gap-1">{t("Versiunea albumului", "Album version")}
        <select className={control} value={selected} onChange={event=>{setSelected(event.target.value); setCode(""); setMessage("");}}>
          <option value="">{t("Alege o versiune salvată", "Choose a saved version")}</option>
          {albums.map(row=><option key={row.request_id} value={row.request_id}>{row.original_name}</option>)}
        </select>
      </label>
      {file && <>
        <label className="grid gap-1">{t("Codul contului invitat", "Invited account code")}
          <input className={control} value={code} maxLength={36} autoComplete="off" onChange={event=>setCode(event.target.value)} />
        </label>
        <p className="text-sm">{t("Destinatarul va putea descărca această versiune timp de 7 zile. Poți retrage accesul oricând. Copiile deja descărcate rămân la destinatar.", "The recipient can download this version for seven days. You can revoke access at any time. Copies already downloaded stay with the recipient.")}</p>
        <button type="button" className={control} disabled={!ready || busy || !uuid.test(code.trim()) || code.trim().toLowerCase()===owner || readers.length>=8 || readers.some(r=>r.reader_id===code.trim().toLowerCase())}
          onClick={()=>void run(invite,t("Acces acordat acestei versiuni.", "Access granted to this version."))}>{t("Acordă acces la citire", "Grant read access")}</button>
        {readers.map(row=><div key={row.reader_id} className="flex flex-wrap items-center gap-2">
          <span className="break-all">{row.reader_id}</span><time dateTime={row.expires_at}>{new Date(row.expires_at).toLocaleDateString(ro?"ro-RO":"en-GB")}</time>
          <button type="button" className={control} disabled={busy} onClick={()=>revoke(row)}>{t("Retrage accesul", "Revoke access")}</button>
        </div>)}
      </>}
    </>}
    {received.length>0 && <div><h3 className="font-semibold">{t("Albume primite", "Albums shared with you")}</h3>
      {received.map(row=><div key={row.owner_id+row.file_id} className="my-2 flex flex-wrap items-center gap-2">
        <span className="break-all">{row.original_name}</span>
        <button type="button" className={control} disabled={busy} onClick={()=>void run(signal=>download(row,signal),t("Copia este pregătită.", "Your copy is ready."),false)}>{t("Descarcă albumul", "Download album")}</button>
        <button type="button" className={control} disabled={busy} onClick={()=>revoke(row)}>{t("Renunță la acces", "Leave this album")}</button>
      </div>)}</div>}
    <button type="button" className={control+" justify-self-start"} disabled={busy} onClick={()=>{setMessage(""); refresh(n=>n+1);}}>{t("Actualizează invitațiile", "Refresh invitations")}</button>
    {message && <p role="status">{message}</p>}
  </section>;
}
