import { blankStudioContact } from "@/shared/studioQuoteServices";
import BriefRows from "./BriefRows";
import WorkspaceVersions from "./WorkspaceVersions";
import { useAuth } from "@/hooks/useAuth";
import { parseQuoteDraft, type QuoteDraft } from "./quoteDraft";
import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { StudioContactForm, StudioReceipt } from "./StudioContactForm";
import GuestDigitalPurchase from "@/components/GuestDigitalPurchase";
import type { ContactReceipt } from "@/lib/publicFormRequest";
import { minimumPrintRun } from "@/shared/studioPrintBriefs";
import type { StudioQuoteService } from "@/shared/studioQuoteServices";
import type { Lang } from "@/i18n/translations";
import { quoteOptions } from "./quoteOptions";

export default function StudioQuote({ item, heading, lang }: { item: StudioQuoteService; heading: string; lang: Lang }) {
  const {user, isStaff} = useAuth();
  const [workspaceBusy, lockWorkspace] = useState(false);
  const ro = lang === "ro";
  const l = ro ? 0 : 1;
  const { action, fields } = quoteOptions[item];
  const minimum = item === "ambalaje-personalizate" || item === "materiale-publicitare" ? minimumPrintRun(item) : undefined;
  const [contact, setContact] = useState(blankStudioContact);
  const [values, setValues] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(String(minimum ?? 1));
  const [deadline, setDeadline] = useState("");
  const [town, setTown] = useState("");
  const [review, setReview] = useState(false);
  const reviewHeading = useRef<HTMLHeadingElement>(null);
  const [receipt, setReceipt] = useState<ContactReceipt>();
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


  const projectName = fields.filter(f => !f.options && !f.rows).map(f => values[f.key]?.trim()).find(Boolean);
  const draft: QuoteDraft = {version:1, service:item, title:(projectName || heading).slice(0,160), options:values, quantity, town, deadline};
  const pristine = !Object.values(values).some(Boolean) && !town && !deadline && quantity === String(minimum ?? 1);
  let validDraft = !pristine;
  if (validDraft) {
    try { parseQuoteDraft(JSON.stringify(draft), item); } catch { validDraft = false; }
  }

  return (
    <section id="studio-quote" aria-labelledby="studio-quote-title" className="my-8 scroll-mt-24 rounded-3xl border bg-card p-5 sm:p-8">
      <h2 id="studio-quote-title" className="font-display text-3xl font-bold">{action[l]}</h2>
      <p className="my-3 max-w-2xl text-sm text-muted-foreground">
        {ro ? "Trimite configurația pentru o ofertă. Primești prețul și termenul, apoi decizi dacă o accepți." : "Send your configuration for a quote. Review the price and lead time before accepting."}
      </p>
      {receipt ? (
        <StudioReceipt receipt={receipt} ro={ro} />
      ) : (
        <div className="mt-5 grid items-start gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          {!review ? (
            <form className="grid gap-4" onSubmit={event => {
              event.preventDefault();
              setReview(true);
              requestAnimationFrame(() => reviewHeading.current?.focus());
            }}>
              <fieldset disabled={workspaceBusy} className="grid min-w-0 gap-4">
              {fields.map(field => field.rows ? <BriefRows key={field.key} assessment={field.rows === "assessment"} ro={ro}
                value={values[field.key] || ""} onChange={value=>set(field.key,value)}/> : (
                <label key={field.key} className="grid gap-1 text-sm font-medium">{field.label[l]}
                  {field.options ? (
                    <select className={input} required value={values[field.key] ?? ""} onChange={event => set(field.key, event.target.value)}>
                      <option value="">{ro ? "Alege o opțiune" : "Choose an option"}</option>
                      {field.options.map((option, index) => <option key={option[0]} value={index}>{option[l]}</option>)}
                    </select>
                  ) : <input className={input} required={!field.optional} maxLength={160} pattern={".*\\S.*"}
                    value={values[field.key] ?? ""} onChange={event => set(field.key, event.target.value)} />}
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
              <button type="submit" className={primary + " justify-self-start"}>{ro ? "Vezi ce trimiți" : "Review your details"} <ArrowRight size={16} aria-hidden /></button>
              </fieldset>
            </form>
          ) : (
            <div>
            <StudioContactForm lang={lang} product={"studio-quote-" + item} summary={summary}
              config={{service:item, options:values, ...(minimum || item === "colantari-auto-design" ? {quantity:Number(quantity)} : {}), town:town.trim(), deadline}}
              contact={contact} setContact={setContact} onEdit={() => setReview(false)} onSaved={setReceipt} headingRef={reviewHeading} />
            <GuestDigitalPurchase item={"service-studio-assisted-" + item} lang={lang}
              localizedName={ro ? "Comandă personalizarea" : "Order customisation"} preparedBrief={summary} />
            </div>
          )}
          <aside aria-label={ro ? "Ce ai ales" : "Your choices"} className="min-w-0 rounded-2xl border border-primary/20 bg-primary/5 p-4">
            <h3 className="font-semibold">{ro ? "Ce ai ales" : "Your choices"}</h3>
            <dl className="mt-3 grid gap-2 text-sm [overflow-wrap:anywhere]">
              {detail.map(([label, value]) => <div key={label} className="border-t py-2"><dt className="text-muted-foreground">{label}</dt><dd className="whitespace-pre-line font-medium">{value}</dd></div>)}
            </dl>
          </aside>
        </div>
      )}
      {!review && user && !isStaff && import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY?.startsWith("sb_publishable_") &&
        <WorkspaceVersions key={item + user.id} owner={user.id} ro={ro} value={draft} prefix={"avy-quote--" + item + "--"}
          sectionId="quote-workspace" canSave={validDraft} canOpen={pristine} busy={workspaceBusy} lock={lockWorkspace}
          parse={text => parseQuoteDraft(text,item)} onOpen={saved => {
            setValues(saved.options); setTown(saved.town); setQuantity(saved.quantity); setDeadline(saved.deadline);
          }} />}
    </section>
  );
}
