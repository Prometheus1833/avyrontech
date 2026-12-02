import { useState } from "react";
import { cfAuth } from "@/lib/cfAuth";



export default function RegistrySetup({ro}:{ro:boolean}) {
  const [token,setToken] = useState("");
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  async function generate() {
    setBusy(true);
    setMessage("");
    try {
      const result = await cfAuth.request<{token:string}>("/api/produse/account/registry-token",{method:"POST"});
      setToken(result.token);
    } catch { setMessage(ro?"Autentifică-te pentru a genera un token.":"Sign in to generate a token."); }
    finally { setBusy(false); }
  }
  return <div className="my-3 space-y-2 text-sm">
    <p>{ro?"Adaugă configurația registrului în components.json. Setează AVYRON_REGISTRY_TOKEN în mediul terminalului sau al clientului MCP. Tokenul este valabil o oră.":"Add the registry configuration to components.json. Set AVYRON_REGISTRY_TOKEN in your terminal or MCP client environment. The token lasts one hour."}</p>
    <button className="rounded-lg border px-3 py-2" disabled={busy} onClick={generate}>{ro?"Generează token CLI/MCP":"Generate CLI/MCP token"}</button>
    {token && <div><label className="block">{ro?"Token privat · selectează și copiază":"Private token · select and copy"}<input type="password" readOnly autoComplete="off" value={token} onFocus={e=>e.currentTarget.select()} className="block w-full rounded border p-2"/></label><button className="mt-2 underline" onClick={async()=>{try{await navigator.clipboard.writeText(token);setMessage(ro?"Token copiat.":"Token copied.");}catch{setMessage(ro?"Selectează tokenul și copiază-l manual.":"Select the token and copy manually.");}}}>{ro?"Copiază tokenul":"Copy token"}</button></div>}
    {message && <p role="status">{message}</p>}
  </div>;
}
