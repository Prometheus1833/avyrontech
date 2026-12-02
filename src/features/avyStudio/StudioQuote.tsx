import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import GuestDigitalPurchase from "@/components/GuestDigitalPurchase";
import Turnstile from "@/components/site/Turnstile";
import { TURNSTILE_SITE_KEY } from "@/config/turnstile";
import { apiUrl } from "@/lib/apiBase";
import { isSavedContact, publicFormRequest, type ContactReceipt } from "@/lib/publicFormRequest";
import { minimumPrintRun } from "@/shared/studioPrintBriefs";
import type { StudioQuoteService } from "@/shared/studioQuoteServices";
import type { Lang } from "@/i18n/translations";
import { quoteOptions } from "./quoteOptions";

export default function StudioQuote({ item, heading, lang }: { item: StudioQuoteService; heading: string; lang: Lang }) {
  const ro = lang === "ro";
  const l = ro ? 0 : 1;
  const { action, fields } = quoteOptions[item];
  const minimum = item === "ambalaje-personalizate" || item === "materiale-publicitare" ? minimumPrintRun(item) : undefined;
  const [contact, setContact] = useState({ name: "", business: "", email: "", phone: "" });
  const [values, setValues] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(String(minimum ?? 1));
  const [deadline, setDeadline] = useState("");
  const [town, setTown] = useState("");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [receipt, setReceipt] = useState<ContactReceipt>();
  const [error, setError] = useState("");
  const set = (key: string, value: string) => setValues(prev => ({ ...prev, [key]: value }));
  const detail = fields.flatMap(field => {
    const value = values[field.key]?.trim();
    if (!value) return [];
    return [[field.label[l], field.options?.[Number(value)]?.[l] ?? value]];
  });
  if (minimum) detail.push([ro ? "Tiraj estimat" : "Planned run", quantity]);
  if (item === "colantari-auto-design") detail.push([ro ? "Număr de vehicule" : "Number of vehicles", quantity]);
  if (town.trim()) detail.push([ro ? "Localitate și cod poștal" : "Town and postcode", town.trim()]);
  if (deadline) detail.push([ro ? "Data dorită" : "Preferred date", deadline]);
  const summary = [heading, ...detail.map(([key, value]) => key + " · " + value)].join("\n");
  const input = "min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-sm";
  const primary = "inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    if (TURNSTILE_SITE_KEY && !token) {
      setError(ro ? "Confirmă verificarea anti-spam." : "Complete the anti-spam check.");
      return;
    }
    const data = new FormData(event.currentTarget);
    data.set("lang", lang);
    data.set("product", "studio-quote-" + item);
    data.set("description", summary);
    data.set("config", JSON.stringify({ service: item, options: values, ...(minimum || item === "colantari-auto-design" ? { quantity: Number(quantity) } : {}), town: town.trim(), deadline }));
    if (token) data.set("cf-turnstile-response", token);
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const { response, body } = await publicFormRequest<ContactReceipt>(apiUrl("/api/contact/demo"), { method: "POST", body: data });
      if (isSavedContact(response, body)) {
        setReceipt(body);
        return;
      }
      if (response.status === 429) setError(ro ? "Ai trimis recent o cerere. Încearcă mai târziu." : "You submitted a request recently. Try again later.");
      else if (response.status === 403) setError(ro ? "Refă verificarea anti-spam." : "Repeat the anti-spam check.");
      else setError(ro ? "Cererea nu a putut fi confirmată. Verifică datele și încearcă din nou." : "We could not confirm the request. Check your details and try again.");
    } catch {
      setError(ro ? "Răspunsul nu a ajuns. Reîncearcă mai târziu dacă nu primești un răspuns." : "The response did not arrive. Try again later if you do not hear back.");
    } finally {
      inFlight.current = false;
      setBusy(false);
      setToken("");
      setResetKey(key => key + 1);
    }
  }

  return (
    <section id="studio-quote" aria-labelledby="studio-quote-title" className="my-8 scroll-mt-24 rounded-3xl border bg-card p-5 sm:p-8">
      <h2 id="studio-quote-title" className="font-display text-3xl font-bold">{action[l]}</h2>
      <p className="my-3 max-w-2xl text-sm text-muted-foreground">
        {ro ? "Trimite configurația pentru o ofertă. Primești prețul și termenul, apoi decizi dacă o accepți." : "Send your configuration for a quote. Review the price and lead time before accepting."}
      </p>
      {receipt ? (
        <div role="status" className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <strong>{ro ? "Cererea a fost înregistrată." : "Your request was saved."}</strong>
          <p className="mt-1 break-all text-sm">{ro ? "Referință" : "Reference"} {receipt.leadId}</p>
          {receipt.delivered === false && <p className="mt-1 text-sm">{ro ? "Notificarea echipei prin e-mail nu a fost confirmată." : "The email notification to our team could not be confirmed."}</p>}
        </div>
      ) : (
        <div className="mt-5 grid items-start gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          {!review ? (
            <form className="grid gap-4" onSubmit={event => {
              event.preventDefault();
              setReview(true);
              requestAnimationFrame(() => reviewHeading.current?.focus());
            }}>
              {fields.map(field => (
                <label key={field.key} className="grid gap-1 text-sm font-medium">{field.label[l]}
                  {field.options ? (
                    <select className={input} required value={values[field.key] ?? ""} onChange={event => set(field.key, event.target.value)}>
                      <option value="">{ro ? "Alege o opțiune" : "Choose an option"}</option>
                      {field.options.map((option, index) => <option key={option[0]} value={index}>{option[l]}</option>)}
                    </select>
                  ) : <input className={input} required={!field.optional} maxLength={160} pattern={".*\\S.*"}
                    placeholder={field.placeholder?.[l]} value={values[field.key] ?? ""} onChange={event => set(field.key, event.target.value)} />}
                </label>
              ))}
              {(minimum || item === "colantari-auto-design") && <label className="grid gap-1 text-sm font-medium">
                {minimum ? (ro ? "Tiraj estimat" : "Planned run") : (ro ? "Număr de vehicule" : "Number of vehicles")}
                <input className={input} required type="number" min={minimum ?? 1} max={minimum ? 100000 : 1000} step={1} value={quantity} onChange={event => setQuantity(event.target.value)} />
                {minimum && <small className="text-muted-foreground">{ro ? "De la " : "From "}{minimum}{ro ? " de exemplare pe model." : " copies per design."}</small>}
              </label>}
              {minimum && <label className="grid gap-1 text-sm font-medium">{ro ? "Localitate și cod poștal" : "Town and postcode"}
                <input className={input} maxLength={100} value={town} onChange={event => setTown(event.target.value)} /></label>}
              <label className="grid gap-1 text-sm font-medium">{ro ? "Data dorită (opțional)" : "Preferred date (optional)"}
                <input className={input} type="date" value={deadline} onChange={event => setDeadline(event.target.value)} />
              </label>
              <button type="submit" className={primary + " justify-self-start"}>{ro ? "Verifică solicitarea" : "Review request"} <ArrowRight size={16} aria-hidden /></button>
            </form>
          ) : (
            <div>
            <form onSubmit={submit} className="grid gap-3">
              <h3 ref={reviewHeading} tabIndex={-1} className="text-lg font-semibold">{ro ? "Unde îți răspundem?" : "Where should we reply?"}</h3>
              {([
                ["name", ro ? "Nume" : "Name", "text", "name", 2, 80],
                ["business", ro ? "Companie sau proiect" : "Company or project", "text", "organization", 2, 80],
                ["email", "E-mail", "email", "email", 3, 120],
                ["phone", ro ? "Telefon" : "Phone", "tel", "tel", 6, 30],
              ] as const).map(([name, label, type, autoComplete, minLength, maxLength]) => (
                <label key={name} className="grid gap-1 text-sm">{label}
                  <input {...{ name, type, autoComplete, minLength, maxLength }} required value={contact[name]} className={input}
                    onChange={event => setContact(previous => ({ ...previous, [name]: event.target.value }))} />
                </label>
              ))}
              <input name="company_url" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
              <p className="text-sm text-muted-foreground">{ro ? "Folosim datele pentru a răspunde la solicitare." : "We use these details to respond to your request."}{" "}
                <Link className="underline" to={ro ? "/gdpr" : "/en/privacy"}>{ro ? "Confidențialitate" : "Privacy"}</Link>
              </p>
              <Turnstile action="contact-demo" onToken={setToken} resetKey={resetKey} />
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <div className="flex flex-wrap gap-3">
                <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-4" disabled={busy} onClick={() => { setReview(false); setToken(""); setError(""); }}>
                  <ArrowLeft size={16} aria-hidden />{ro ? "Editează" : "Edit"}
                </button>
                <button className={primary} disabled={busy}>{busy ? (ro ? "Se trimite…" : "Sending…") : (ro ? "Trimite cererea de ofertă" : "Send quote request")}</button>
              </div>
            </form>
            <GuestDigitalPurchase item={"service-studio-assisted-" + item} lang={lang}
              localizedName={ro ? "Comandă personalizarea" : "Order customisation"} preparedBrief={summary} />
            </div>
          )}
          <aside aria-label={ro ? "Rezumatul configurației" : "Configuration summary"} className="min-w-0 rounded-2xl border border-primary/20 bg-primary/5 p-4">
            <h3 className="font-semibold">{ro ? "Rezumatul configurației" : "Configuration summary"}</h3>
            <dl className="mt-3 grid gap-2 text-sm [overflow-wrap:anywhere]">
              {detail.map(([label, value]) => <div key={label} className="border-t py-2"><dt className="text-muted-foreground">{label}</dt><dd className="font-medium">{value}</dd></div>)}
            </dl>
          </aside>
        </div>
      )}
    </section>
  );
}
