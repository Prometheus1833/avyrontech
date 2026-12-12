import { useRef, useState, type FormEvent, type RefObject } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import Turnstile from "@/components/site/Turnstile";
import { TURNSTILE_SITE_KEY } from "@/config/turnstile";
import { apiUrl } from "@/lib/apiBase";
import {
  isSavedContact,
  publicFormRequest,
  type ContactReceipt,
} from "@/lib/publicFormRequest";
import type { Lang } from "@/i18n/translations";

import { blankStudioContact } from "@/shared/studioQuoteServices";

type Props = {
  lang: Lang;
  product: string;
  summary: string;
  config: object;
  requestId?: string;
  contact: typeof blankStudioContact;
  setContact: React.Dispatch<React.SetStateAction<typeof blankStudioContact>>;
  onEdit?: () => void;
  onSaved: (receipt: ContactReceipt) => void;
  headingRef?: RefObject<HTMLHeadingElement>;
};

export function StudioContactForm({
  lang,
  product,
  summary,
  config,
  requestId,
  contact,
  setContact,
  onEdit,
  onSaved,
  headingRef,
}: Props) {
  const ro = lang === "ro";
  const logo = product === "studio-quote-logo-design";
  const logoId = useRef("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState("");
  const input =
    "min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-sm";
  const primary =
    "inline-flex min-h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    if (TURNSTILE_SITE_KEY && !token) {
      setError(
        ro
          ? "Confirmă verificarea anti-spam."
          : "Complete the anti-spam check.",
      );
      return;
    }
    const data = new FormData(event.currentTarget);
    data.set("lang", lang);
    data.set("product", product);
    if (logo) {
      logoId.current ||= crypto.randomUUID();
      data.set("request_id", logoId.current);
    } else {
      data.set("description", summary);
    }
    data.set("config", JSON.stringify(config));
    if (requestId) data.set("request_id", requestId);
    if (token) data.set("cf-turnstile-response", token);
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const { response, body } = await publicFormRequest<ContactReceipt>(
        apiUrl("/api/contact/demo"),
        { method: "POST", body: data },
      );
      if (isSavedContact(response, body)) {
        onSaved(body);
        return;
      }
      if (response.status === 429)
        setError(
          ro
            ? "Ai trimis recent o cerere. Încearcă mai târziu."
            : "You submitted a request recently. Try again later.",
        );
      else if (response.status === 403)
        setError(
          ro ? "Refă verificarea anti-spam." : "Repeat the anti-spam check.",
        );
      else
        setError(
          ro
            ? "Cererea nu a putut fi confirmată. Verifică datele și încearcă din nou."
            : "We could not confirm the request. Check your details and try again.",
        );
    } catch {
      setError(
        ro
          ? "Răspunsul nu a ajuns. Reîncearcă mai târziu dacă nu primești un răspuns."
          : "The response did not arrive. Try again later if you do not hear back.",
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
      setToken("");
      setResetKey((key) => key + 1);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3">
      {!logo && <h3 ref={headingRef} tabIndex={-1} className="text-lg font-semibold">
        {ro ? "Cum luăm legătura cu tine?" : "How can we reach you?"}
      </h3>}
      {(
        [
          ["name", ro ? "Nume" : "Name", "text", "name", 2, 80],
          [
            "business",
            logo ? (ro ? "Numele brandului" : "Brand name") : ro ? "Companie sau proiect" : "Company or project",
            "text",
            "organization",
            2,
            80,
          ],
          ["email", "E-mail", "email", "email", 3, 120],
          ["phone", ro ? "Telefon" : "Phone", "tel", "tel", 6, 30],
        ] as const
      ).filter(([name]) => !logo || name !== "phone").map(([name, label, type, autoComplete, minLength, maxLength]) => (
        <label key={name} className="grid gap-1 text-sm">
          {label}
          {requestId && (name === "business" || name === "phone")
            ? ro
              ? " (opțional)"
              : " (optional)"
            : ""}
          <input
            {...{ name, type, autoComplete, minLength, maxLength }}
            required={!requestId || (name !== "business" && name !== "phone")}
            value={contact[name]}
            className={input}
            onChange={(event) =>
              setContact((previous) => ({
                ...previous,
                [name]: event.target.value,
              }))
            }
          />
        </label>
      ))}
      {logo && <label className="grid gap-1 text-sm">
        {ro ? "Ce face brandul și unde vei folosi logo-ul?" : "What does your brand do and where will you use the logo?"}
        <textarea name="description" rows={3} minLength={10} maxLength={1000} required className={input}
          placeholder={ro ? "De exemplu, o cafenea de cartier. Logo-ul va apărea pe firmă, pahare și Instagram." : "For example, a neighbourhood café. We’ll use the logo on our sign, cups and Instagram."} />
      </label>}
      <input
        name="company_url"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />
      <p className="text-sm text-muted-foreground">
        {ro
          ? "Folosim datele pentru a răspunde la solicitare."
          : "We use these details to respond to your request."}{" "}
        <Link className="underline" to={ro ? "/gdpr" : "/en/privacy"}>
          {ro ? "Confidențialitate" : "Privacy"}
        </Link>
      </p>
      <Turnstile lang={lang} action="contact-demo" onToken={setToken} resetKey={resetKey} />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {onEdit && <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-4"
          disabled={busy}
          onClick={() => {
            onEdit();
          }}
        >
          <ArrowLeft size={16} aria-hidden />
          {ro ? "Editează" : "Edit"}
        </button>}
        <button className={primary} disabled={busy}>
          {busy
            ? ro
              ? "Se trimite…"
              : "Sending…"
            : ro
              ? "Cere oferta"
              : "Request a quote"}
        </button>
      </div>
    </form>
  );
}

export function StudioReceipt({
  receipt,
  ro,
}: {
  receipt: ContactReceipt;
  ro: boolean;
}) {
  return (
    <div
      role="status"
      className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-4"
    >
      <strong>
        {ro ? "Cererea a fost înregistrată." : "Your request was saved."}
      </strong>
      <p className="mt-1 break-all text-sm">
        {ro ? "Referință" : "Reference"} {receipt.leadId}
      </p>
      {receipt.delivered === false && (
        <p className="mt-1 text-sm">
          {ro
            ? "Notificarea echipei prin e-mail nu a fost confirmată."
            : "The email notification to our team could not be confirmed."}
        </p>
      )}
    </div>
  );
}
