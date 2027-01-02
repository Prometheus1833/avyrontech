import { useState, useRef, type FormEvent } from "react";
import Turnstile from "@/components/site/Turnstile";
import { apiUrl } from "@/lib/apiBase";
import {
  isSavedContact,
  publicFormRequest,
  type ContactReceipt,
} from "@/lib/publicFormRequest";
import type { AuditLanguage } from "@/shared/complianceAudit";

export default function AuditContact({
  url,
  id,
  lang,
}: {
  url: string;
  id: string;
  lang: AuditLanguage;
}) {
  const ro = lang === "ro",
    [step, setStep] = useState(1),
    [token, setToken] = useState(""),
    [reset, setReset] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [values, setValues] = useState({
    name: "",
    email: "",
    phone: "",
    intent: "audit",
    company_url: "",
  });
  const pending = useRef(false);
  const requestId = useRef("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (step === 1) {
      setStep(2);
      return;
    }
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const data = new FormData();
      for (const [key, value] of Object.entries(values)) data.set(key, value);
      const intent = {
        audit: "Audit de conformitate",
        rebuild: "Refacere website",
        new: "Website nou",
      }[values.intent];
      data.set("business", new URL(url).hostname);
      if(location.hostname==="webmetry.avyron.ro"){
        requestId.current ||= crypto.randomUUID();
        data.set("request_id",requestId.current);
        data.set("consent","yes");
      } else data.set("website", url);
      data.set("lang", lang);
      data.set("product", "compliance-audit");
      data.set("turnstileToken", token);
      data.set("description", (intent || "Audit") + " · " + url);
      if(!requestId.current)data.set(
        "config",
        JSON.stringify({ auditId: id, intent: values.intent, url }),
      );
      const { response, body } = await publicFormRequest<ContactReceipt>(
        apiUrl("/api/contact/demo"),
        { method: "POST", body: data },
      );
      if (!isSavedContact(response, body)) throw Error();
      setStep(3);
    } catch {
      setError(
        ro
          ? "Cererea nu a fost confirmată. Verifică datele și reîncearcă."
          : "Submission was not confirmed. Check your details and retry.",
      );
      setToken("");
      setReset((v) => v + 1);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="audit-panel">
      <h2>{ro ? "Discută rezultatele cu echipa" : "Discuss your results"}</h2>
      {step === 3 ? (
        <p role="status">
          {ro
            ? "Cererea a ajuns la echipa AVYRON."
            : "Your enquiry has reached the AVYRON team."}
        </p>
      ) : (
        <form onSubmit={submit}>
          <p>
            {ro ? "Website analizat" : "Audited website"} · {url}
          </p>
          <input
            className="audit-trap"
            aria-hidden="true"
            tabIndex={-1}
            autoComplete="off"
            value={values.company_url}
            onChange={(e) =>
              setValues({ ...values, company_url: e.target.value })
            }
          />
          {step === 1 ? (
            <div className="audit-fields">
              {(["name", "email", "phone"] as const).map((field, i) => (
                <label key={field}>
                  {
                    (ro
                      ? ["Nume", "E-mail", "Telefon"]
                      : ["Name", "Email", "Phone"])[i]
                  }
                  <input
                    required
                    maxLength={field === "phone" ? 30 : 80}
                    minLength={field === "phone" ? 6 : 2}
                    type={
                      field === "phone"
                        ? "tel"
                        : field === "email"
                          ? "email"
                          : "text"
                    }
                    autoComplete={field === "phone" ? "tel" : field}
                    value={values[field]}
                    onChange={(e) =>
                      setValues({ ...values, [field]: e.target.value })
                    }
                  />
                </label>
              ))}
            </div>
          ) : (
            <>
              <label>
                {ro
                  ? "Ce dorești să pregătim?"
                  : "What would you like to plan?"}
                <select
                  value={values.intent}
                  onChange={(e) =>
                    setValues({ ...values, intent: e.target.value })
                  }
                >
                  <option value="audit">
                    {ro ? "Audit de conformitate" : "Compliance review"}
                  </option>
                  <option value="rebuild">
                    {ro ? "Refacerea site-ului" : "Website redesign"}
                  </option>
                  <option value="new">
                    {ro ? "Un website nou" : "A new website"}
                  </option>
                </select>
              </label>
              {typeof window!=="undefined"&&location.hostname==="webmetry.avyron.ro"&&<label><input required type="checkbox"/> {ro?"Sunt de acord să trimit datele de contact și URL-ul către AVYRON.":"I agree to send my contact details and URL to AVYRON."}</label>}
              <Turnstile
                action="contact-demo"
                onToken={setToken}
                resetKey={reset}
                lang={lang}
              />
              <button
                className="audit-text"
                type="button"
                onClick={() => setStep(1)}
              >
                {ro ? "Editează contactul" : "Edit contact details"}
              </button>
            </>
          )}
          <button
            className="audit-primary"
            disabled={busy || (step === 2 && !token)}
          >
            {step === 1
              ? ro
                ? "Continuă"
                : "Continue"
              : ro
                ? "Trimite cererea"
                : "Send enquiry"}
          </button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </section>
  );
}
