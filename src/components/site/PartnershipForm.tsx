import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Check, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import Turnstile from "./Turnstile";
import { TURNSTILE_SITE_KEY } from "@/config/turnstile";
import { apiUrl } from "@/lib/apiBase";
import { isSavedContact, publicFormRequest, type ContactReceipt } from "@/lib/publicFormRequest";

const sectors = [
  ["Servicii B2B", "B2B services"], ["Juridic și notarial", "Legal and notarial"],
  ["Contabilitate și consultanță", "Accounting and consulting"], ["Development", "Development"],
  ["Marketing", "Marketing"], ["Alt domeniu", "Another field"],
];
const routes = [["Recomand un serviciu", "Refer a service"], ["Propun un proiect comun", "Propose a joint project"]];

export default function PartnershipForm({ lang }: { lang: "ro" | "en" }) {
  const ro = lang === "ro";
  const [paused,setPaused]=useState(false);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(apiUrl("/api/public/partner-intake"),{signal:controller.signal}).then(r=>r.ok?r.json():null).then(v=>{if(!controller.signal.aborted)setPaused(!!v && typeof v==='object' && 'accepting' in v && v.accepting===false)}).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  const l = ro ? 0 : 1;
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState(0);
  const [sector, setSector] = useState("");
  const [proposal, setProposal] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [reset, setReset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<ContactReceipt | null>(null);
  const sending = useRef(false);
  const requestId = useRef<string>();
  const trap = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => { if (moved.current) heading.current?.focus(); }, [step, receipt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current || paused || receipt) return;
    setError("");
    if (step === 1) {
      if (proposal.trim().length < 10) {
        setError(ro ? "Descrie ideea în cel puțin 10 caractere." : "Describe your idea in at least 10 characters.");
        return;
      }
      moved.current = true;
      setStep(2);
      return;
    }
    if (name.trim().length < 2) {
      setError(ro ? "Introdu numele tău." : "Enter your name.");
      return;
    }
    if (TURNSTILE_SITE_KEY && !token) {
      setError(ro ? "Finalizează verificarea de securitate înainte de trimitere." : "Complete the security check before sending.");
      return;
    }
    sending.current = true;
    setBusy(true);
    try {
      const body = new FormData();
      requestId.current ??= crypto.randomUUID();
      body.set("request_id", requestId.current);
      for (const [field, value] of Object.entries({
        name: name.trim(), email: email.trim(), business: sectors[Number(sector)][l],
        product: "avy-partner", description: routes[kind][l] + "\n\n" + proposal.trim(),
        lang, company_url: trap.current?.value ?? "", "cf-turnstile-response": token,
      })) body.set(field, value);
      const result = await publicFormRequest<ContactReceipt>(apiUrl("/api/contact/demo"), { method: "POST", body });
      if (isSavedContact(result.response, result.body)) {
        setReceipt(result.body);
      } else if (result.response.status === 409 && result.body.error === "partner_intake_paused") {
        setPaused(true);
      } else if (result.body.error === "captcha_failed") {
        setError(ro ? "Verificarea de securitate a expirat. Repetă verificarea și trimite din nou." : "The security check expired. Please verify again and resubmit.");
      } else if (result.response.status === 429) {
        setError(ro ? "Ai trimis mai multe cereri. Încearcă mai târziu." : "Several requests have been made. Try again later.");
      } else throw new Error("unconfirmed");
    } catch {
      setError(ro ? "Nu am putut confirma trimiterea. Poți reîncerca sau ne poți scrie la contact@avyron.ro." : "We could not confirm submission. Try again or email contact@avyron.ro.");
    } finally {
      sending.current = false;
      setBusy(false);
      setToken("");
      setReset(n => n + 1);
    }
  }

  return <section id="propunere" className="partner-form-section" aria-labelledby="partner-form-title">
    <div><p className="partner-kicker">Avy Partner</p>
      <h2 id="partner-form-title">{ro ? "Ce putem construi împreună?" : "What could we build together?"}</h2>
      {!paused && !receipt && <p>{ro ? "Descrie proiectul și rolul pe care vrei să îl preluăm. Lasă-ne doar datele tale de contact. Vom discuta pe e-mail despre pașii următori." : "Describe the project and the part you want us to handle. Share only your own contact details. We’ll discuss next steps by email."}</p>}
    </div>
    {receipt ? <div className="partner-receipt" role="status"><Check aria-hidden />
      <h3 ref={heading} tabIndex={-1}>{ro ? "Propunerea ta a fost înregistrată." : "Your proposal has been recorded."}</h3>
      <p>{receipt.delivered ? (ro ? "Notificarea a fost trimisă echipei prin e-mail." : "The team has been notified by email.") : (ro ? "Propunerea este salvată. Livrarea notificării prin e-mail nu a fost confirmată." : "Your proposal is saved. Email notification has not been confirmed.")}</p>
      <small>{ro ? "Referință" : "Reference"} · {receipt.leadId}</small>
    </div> : paused ? <p role="status">{ro ? "Primirea propunerilor este momentan suspendată." : "Applications are currently paused."}</p> : <form onSubmit={submit}>
      <h3 tabIndex={-1} ref={heading}><span>{step}/2</span> {step === 1 ? (ro ? "Ideea ta" : "Your idea") : (ro ? "Date de contact" : "Contact details")}</h3>
      {step === 1 ? <>
        <fieldset><legend>{ro ? "Cum vrei să colaborăm?" : "How would you like to collaborate?"}</legend>
          <div className="partner-choices">{routes.map((item, index) => <label key={item[0]}>
            <input type="radio" name="kind" checked={kind === index} onChange={() => setKind(index)} />{item[l]}
          </label>)}</div>
        </fieldset>
        <label>{ro ? "Domeniul tău" : "Your field"}<select required value={sector} onChange={e => setSector(e.target.value)}>
          <option value="">{ro ? "Alege domeniul" : "Choose a field"}</option>
          {sectors.map((item, index) => <option key={item[0]} value={index}>{item[l]}</option>)}
        </select></label>
        <label>{kind === 0 ? (ro ? "Ce serviciu recomanzi și pentru ce tip de afacere?" : "Which service would you recommend and for what type of business?") : (ro ? "Ce problemă ai vrea să rezolvăm pentru clienții tăi?" : "What problem could we solve for your clients?")}
          <textarea required minLength={10} maxLength={1500} rows={3} value={proposal} onChange={e => setProposal(e.target.value)} />
        </label>
      </> : <>
        <label>{ro ? "Nume" : "Name"}<input name="name" autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} /></label>
        <label>E-mail<input name="email" type="email" autoComplete="email" required pattern=".+@.+[.].+" maxLength={120} value={email} onChange={e => setEmail(e.target.value)} /></label>
        <input ref={trap} name="company_url" type="text" tabIndex={-1} hidden autoComplete="off" />
        <Turnstile lang={lang} onToken={setToken} resetKey={reset} action="contact-demo" size="compact" />
        <Link className="partner-privacy" to={ro ? "/gdpr" : "/en/privacy"}>{ro ? "Cum folosim datele tale" : "How we use your data"}</Link>
      </>}
      {error && <p role="alert">{error}</p>}
      <div className="partner-form-actions">
        {step === 2 && <button type="button" disabled={busy} onClick={() => { setError(""); setToken(""); setStep(1); }}>{ro ? "Înapoi" : "Back"}</button>}
        <button type="submit" disabled={busy} className="partner-action">{step === 1 ? (ro ? "Continuă" : "Continue") : busy ? (ro ? "Se trimite…" : "Sending…") : (ro ? "Trimite propunerea" : "Send proposal")}
          {step === 1 ? <ArrowRight size={17} aria-hidden /> : <Mail size={17} aria-hidden />}</button>
      </div>
    </form>}
  </section>;
}
