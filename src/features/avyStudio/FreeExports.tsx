import {lazy,Suspense,useEffect,useRef,useState,type ReactNode} from "react";
import {useAuth} from "@/hooks/useAuth";
import {cfAuth} from "@/lib/cfAuth";
import {useLocation} from "react-router-dom";
import {useLang} from "@/i18n/LanguageContext";
import {FreeExportContext} from "./freeExportContext";
import {downloadStudioFile} from "./downloadStudioFile";

const ExportDialog = lazy(()=>import("./ExportDialog"));

export default function FreeExports({children}:{children:ReactNode}){
  const ro=useLang().lang==="ro";
  const {pathname}=useLocation();
  const {user}=useAuth();
  const [file,setFile]=useState<File|null>(null);
  const [message,setMessage]=useState("");
  const [checking,setChecking]=useState(false);
  const version=useRef(0);
  const previous=useRef(user?.id);
  const t=(a:string,b:string)=>ro?a:b;
  useEffect(()=>{
    if(previous.current && previous.current!==user?.id){version.current++;setFile(null);setMessage("");setChecking(false);}
    previous.current=user?.id;
  },[user?.id]);
  useEffect(()=>{
    version.current++;
    setFile(null);
    setChecking(false);
    setMessage("");
  },[pathname]);
  useEffect(()=>()=>{version.current++;},[]);
  const close=()=>{version.current++;setFile(null);setMessage("");setChecking(false);};
  async function deliver(mode:"download"|"share"){
    if(!file || checking)return;
    const run=version.current;
    if(!user){
      setChecking(true);
      try{
        const session=await cfAuth.me();
        if(version.current!==run)return;
        if(!session){setMessage(t("Autentifică-te, apoi revino în această filă.","Sign in, then return to this tab."));return;}
        if(mode==="share"){setMessage(t("Cont confirmat. Apasă din nou pentru distribuire.","Account confirmed. Tap again to share."));return;}
        downloadStudioFile(file.name,file);close();
      }catch{if(version.current===run)setMessage(t("Sesiunea nu a putut fi confirmată.","Your session could not be verified."));}
      finally{if(version.current===run)setChecking(false);}
      return;
    }
    if(mode==="download"){downloadStudioFile(file.name,file);close();return;}
    try {await navigator.share({files:[file]});if(version.current===run)close();}
    catch(error){if(version.current===run && !(error instanceof DOMException && error.name==="AbortError"))setMessage(t("Distribuirea nu este disponibilă. Poți descărca fișierul.","Sharing is unavailable. You can download the file."));}
  }
  const button="inline-flex min-h-11 items-center justify-center rounded-xl border px-4 font-semibold";
  return <FreeExportContext.Provider value={(name,blob)=>{version.current++;setChecking(false);setMessage("");setFile(new File([blob],name,{type:blob.type}));}}>
    {children}
    {file && <Suspense fallback={null}><ExportDialog onClose={close}
      title={user?t("Fișierul tău este gata","Your file is ready"):t("Export gratuit cu un cont AVYRON","Free export with an AVYRON account")}
      description={user?file.name:t("Creează un cont sau intră în cont într-o filă nouă. Fișierul pregătit te așteaptă aici.","Register or sign in in a new tab. Your prepared file will be waiting here.")}>
        {!user && <div className="flex flex-wrap gap-2"><a className={button} href="/auth?tab=register" target="_blank" rel="noopener">{t("Creează cont","Create account")}</a><a className={button} href="/auth" target="_blank" rel="noopener">{t("Intră în cont","Sign in")}</a></div>}
        <button type="button" className={button+" bg-primary text-primary-foreground"} disabled={checking} onClick={()=>void deliver("download")}>{checking?t("Se verifică sesiunea…","Checking session…"):user?t("Descarcă fișierul","Download file"):t("Am intrat în cont · descarcă","I signed in · download")}</button>
        {file && user && navigator.canShare?.({files:[file]}) && <button type="button" className={button} onClick={()=>void deliver("share")}>{t("Distribuie fișierul","Share file")}</button>}
        {message && <p role="status">{message}</p>}
    </ExportDialog></Suspense>}
  </FreeExportContext.Provider>;
}
