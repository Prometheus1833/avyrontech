import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { z } from "zod";
import { Gift, Paperclip, X, Loader2, CheckCircle2, RotateCcw } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useLang } from "@/i18n/LanguageContext";
import { apiUrl } from "@/lib/apiBase";
import Turnstile from "@/components/site/Turnstile";
import { TURNSTILE_SITE_KEY } from "@/config/turnstile";
import { isSavedContact, publicFormRequest } from "@/lib/publicFormRequest";
import { trackFunnel } from "@/lib/siteAnalytics";
import { briefPrompt } from "@/shared/briefTopics";
import { getServiceEnquiry } from "@/shared/serviceEnquiries";

const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ACCEPT = "image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv";

type Summary = {
  leadId: string;
  submittedAt: string;
  name: string;
  business: string;
  phone: string;
  email: string;
  website?: string;
  description?: string;
  files: { name: string; size: number }[];
};

const CTA = () => {
  const { t, lang } = useLang();
  const location = useLocation();
  const request = new URLSearchParams(location.search).get("request");
  const isAuditRequest = request === "audit";
  const enquiry = getServiceEnquiry(request);
  const schema = z.object({
    name: z.string().trim().min(2, t.cta.errNameShort).max(80),
    business: z.string().trim().min(2, t.cta.errBusiness).max(80),
    description: z.string().trim().max(2000).optional(),
    website: z.string().trim().max(200).optional(),
    phone: z.string().trim().max(30).refine((phone) => phone.length >= 6 || (Boolean(enquiry) && !phone), t.cta.errPhone),
    email: z.string().trim().email(t.cta.errEmail).max(120),
  });

  const brief = new URLSearchParams(location.search).get("brief");
  const emptyData = {
    name: "",
    business: "",
    description: isAuditRequest
      ? lang === "ro"
        ? "Doresc un audit pentru website-ul sau produsul meu digital."
        : "I would like an audit for my website or digital product."
      : lang === "en" && !request ? briefPrompt(brief) : "",
    website: "",
    phone: "",
    email: "",
  };
  const [data, setData] = useState(emptyData);
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [token, setToken] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [captchaReady, setCaptchaReady] = useState(false);
  const [formError, setFormError] = useState("");
  const inFlight = useRef(false);
  const showError = (message: string) => { setFormError(message); toast.error(message); };
  const fileInput = useRef<HTMLInputElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const incoming = Array.from(list);
    const valid = incoming.filter((f) => {
      if (f.size > MAX_FILE_BYTES) {
        toast.error(`${f.name}: max 10MB`);
        return false;
      }
      return true;
    });
    setFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES));
    if (fileInput.current) fileInput.current.value = "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (inFlight.current) return;
    setFormError("");
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      showError(parsed.error.issues[0].message);
      return;
    }
    if (TURNSTILE_SITE_KEY && !token) {
      showError(t.cta.captchaRequired);
      return;
    }
    inFlight.current = true;
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(parsed.data).forEach(([k, v]) => fd.append(k, v ?? ""));
      fd.append("lang", lang);
      if (enquiry) fd.append("product", enquiry.product);
      fd.append("company_url", honeypot.current?.value ?? "");
      if (token) fd.append("cf-turnstile-response", token);
      files.forEach((f) => fd.append("files", f, f.name));

      const { response: res, body } = await publicFormRequest<{
        summary?: Summary;
        error?: string;
        leadId?: string;
        saved?: boolean;
        delivered?: boolean;
      }>(apiUrl("/api/contact/demo"), { method: "POST", body: fd }, files.length ? 180_000 : 20_000);

      if (res.status === 429) {
        showError(t.cta.rateLimited);
        return;
      }
      if (res.status === 403) {
        showError(t.cta.captchaFailed);
        setToken("");
        setResetKey((k) => k + 1);
        return;
      }
      if (!isSavedContact(res, body)) throw new Error("unconfirmed_submission");
      trackFunnel("generate_lead", enquiry?.key ?? "site", { method: "contact_form", language: lang });

      const receipt = body.summary ?? {
        leadId: body.leadId ?? "—",
        submittedAt: new Date().toISOString(),
        name: parsed.data.name,
        business: parsed.data.business,
        phone: parsed.data.phone,
        email: parsed.data.email,
        website: parsed.data.website,
        description: parsed.data.description,
        files: files.map((f) => ({ name: f.name, size: f.size })),
      };
      if (body.saved && body.delivered === false) toast.warning(t.cta.savedWarning);
      else toast.success(t.cta.success);
      setSummary(receipt);
      setData(emptyData);
      setFiles([]);
      setToken("");
      setResetKey((k) => k + 1);
    } catch {
      showError(t.cta.sendError);
      setToken("");
      setResetKey((k) => k + 1);
    } finally {
      setLoading(false);
      inFlight.current = false;
    }
  };

  const set = (k: keyof typeof data) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setData((d) => ({ ...d, [k]: e.target.value }));


  return (
    <section id="cta" className="py-8 md:py-10">
      <div className="mx-auto max-w-4xl px-4">
        <div className="rounded-[1.5rem] overflow-hidden grid md:grid-cols-[.8fr_1.2fr] shadow-soft border border-border/60">
          <div data-testid="cta-visual-panel" className="cta-panel-bg p-5 sm:p-6 md:p-7 text-background relative overflow-hidden">
            <div className="relative">
              {!enquiry && <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1 text-xs font-medium">
                <Gift className="size-3.5" aria-hidden="true" focusable="false" /> {t.cta.badge}
              </div>}
              <h2 className="mt-3 font-display text-xl sm:text-2xl font-bold leading-tight">
                {enquiry?.[lang].title ?? t.cta.title}
              </h2>
              <p className="mt-2 text-sm text-background/90">{enquiry?.[lang].detail ?? t.cta.desc}</p>
              {!enquiry && <ul className="mt-3 space-y-1 text-xs text-background/85">
                {t.cta.bullets.map((b) => <li key={b}>{b}</li>)}
              </ul>}
            </div>
          </div>
          {summary ? (
            <div className="bg-card p-5 sm:p-6 md:p-8" role="status" aria-live="polite">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="size-6 text-brand shrink-0" aria-hidden="true" focusable="false" />
                <div>
                  <h3 className="font-display text-lg font-semibold">{t.cta.successTitle}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {enquiry
                      ? lang === "ro" ? "Am înregistrat solicitarea. Îți răspundem la adresa de e-mail din formular." : "We saved your enquiry. We'll reply to the email address you provided."
                      : t.cta.successDesc}
                  </p>
                </div>
              </div>

              <p className="mt-5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t.cta.summaryTitle}
              </p>
              <dl className="mt-2 divide-y divide-border/60 rounded-xl border border-border/60 text-sm">
                {[
                  [t.cta.name, summary.name],
                  [t.cta.business, summary.business],
                  [t.cta.phone, summary.phone || "—"],
                  [t.cta.email, summary.email],
                  [t.cta.website, summary.website || "—"],
                  [t.cta.description, summary.description || "—"],
                ].map(([label, value]) => (
                  <div key={label} className="grid grid-cols-3 gap-2 px-3 py-2">
                    <dt className="text-xs text-muted-foreground col-span-1">{label}</dt>
                    <dd className="col-span-2 break-words">{value}</dd>
                  </div>
                ))}
                <div className="grid grid-cols-3 gap-2 px-3 py-2">
                  <dt className="text-xs text-muted-foreground col-span-1">{t.cta.files}</dt>
                  <dd className="col-span-2 break-words">
                    {summary.files.length
                      ? summary.files.map((f) => `${f.name} (${(f.size / 1024 / 1024).toFixed(1)}MB)`).join(", ")
                      : t.cta.summaryNoFiles}
                  </dd>
                </div>
              </dl>

              <p className="mt-3 text-[11px] text-muted-foreground">
                {t.cta.summaryRef}: <span className="font-mono">{summary.leadId.slice(0, 8)}</span> ·{" "}
                {new Date(summary.submittedAt).toLocaleString(lang === "ro" ? "ro-RO" : "en-GB")}
              </p>

              <Button
                type="button"
                variant="outline"
                onClick={() => setSummary(null)}
                className="mt-5 h-10 rounded-full w-full gap-2"
              >
                <RotateCcw className="size-4" aria-hidden="true" focusable="false" /> {t.cta.sendAnother}
              </Button>
            </div>
          ) : (
          <form
            onSubmit={submit}
            aria-busy={loading}
            aria-describedby={formError ? "demo-form-error" : undefined}
            onFocusCapture={() => setCaptchaReady(true)}
            onPointerDownCapture={() => setCaptchaReady(true)}
            className="bg-card p-5 sm:p-6 space-y-3"
          >
            {formError && <p id="demo-form-error" role="alert" className="text-sm text-red-700 dark:text-red-300">{formError}</p>}

            <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <Label htmlFor="name" className="text-xs">{t.cta.name}</Label>
              <Input id="name" name="name" autoComplete="name" required minLength={2} maxLength={80} value={data.name} onChange={set("name")} className="mt-1 h-10 rounded-xl" placeholder={t.cta.namePh} />
            </div>
            <div>
              <Label htmlFor="business" className="text-xs">{t.cta.business}</Label>
              <Input id="business" name="organization" autoComplete="organization" required minLength={2} maxLength={80} value={data.business} onChange={set("business")} className="mt-1 h-10 rounded-xl" placeholder={t.cta.businessPh} />
            </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <Label htmlFor="phone" className="text-xs">{t.cta.phone}{enquiry && (lang === "ro" ? " (opțional)" : " (optional)")}</Label>
                <Input id="phone" name="tel" type="tel" autoComplete="tel" required={!enquiry} minLength={6} maxLength={30} value={data.phone} onChange={set("phone")} className="mt-1 h-10 rounded-xl" placeholder={t.cta.phonePh} />
              </div>
              <div>
                <Label htmlFor="email" className="text-xs">{t.cta.email}</Label>
                <Input id="email" name="email" type="email" autoComplete="email" required maxLength={120} value={data.email} onChange={set("email")} className="mt-1 h-10 rounded-xl" placeholder={t.cta.emailPh} />
              </div>
            </div>

            <details key={enquiry?.key ?? "demo"} open={enquiry ? true : undefined} className="rounded-xl border border-border/60 px-3 py-2 text-sm">
              <summary className="cursor-pointer font-medium text-muted-foreground">{lang === "ro" ? "Detalii suplimentare (opțional)" : "Additional details (optional)"}</summary>
              <div className="space-y-3 pt-3">
            <div>
              <Label htmlFor="description" className="text-xs">{t.cta.description}</Label>
              <Textarea
                id="description"
                name="description"
                value={data.description}
                onChange={set("description")}
                maxLength={2000}
                rows={2}
                className="mt-1 rounded-xl resize-none text-sm"
                placeholder={t.cta.descriptionPh}
              />
            </div>

            <div>
              <Label htmlFor="files" className="text-xs">{t.cta.files}</Label>
              <input
                ref={fileInput}
                id="files"
                type="file"
                multiple
                accept={ACCEPT}
                className="sr-only"
                onChange={(e) => addFiles(e.target.files)}
              />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={files.length >= MAX_FILES}
                className="mt-1 h-9 rounded-lg border border-dashed border-border bg-background/40 text-xs text-muted-foreground hover:border-brand hover:text-foreground transition-colors inline-flex items-center justify-center gap-1.5 px-3 disabled:opacity-50"
              >
                <Paperclip className="size-3.5" aria-hidden="true" focusable="false" /> {t.cta.filesAdd}
              </button>
              <p className="mt-1 text-[11px] text-muted-foreground">{t.cta.filesHint}</p>
              {files.length > 0 && (
                <ul className="mt-1.5 space-y-1">
                  {files.map((f, i) => (
                    <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-lg bg-secondary/60 px-2 py-1 text-xs">
                      <span className="truncate flex-1">{f.name}</span>
                      <span className="text-muted-foreground shrink-0">{(f.size / 1024 / 1024).toFixed(1)}MB</span>
                      <button
                        type="button"
                        aria-label="Elimină fișierul"
                        onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <Label htmlFor="website" className="text-xs">{t.cta.website}</Label>
              <Input id="website" name="url" inputMode="url" autoComplete="url" maxLength={200} value={data.website} onChange={set("website")} className="mt-1 h-10 rounded-xl" placeholder={t.cta.websitePh} />
            </div>
              </div>
            </details>

            {/* honeypot — invizibil pentru utilizatori, completat doar de boți */}
            <input
              ref={honeypot}
              type="text"
              name="company_url"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              className="hidden"
/>

            {captchaReady ? (
              <Turnstile onToken={setToken} resetKey={resetKey} action="contact-demo" />
            ) : (
              <div className="h-2" aria-hidden />
            )}

            <Button type="submit" disabled={loading} aria-busy={loading} className="w-full h-11 rounded-full bg-foreground text-background hover:bg-foreground/90 font-semibold">
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" focusable="false" /> {t.cta.sending}
                </span>
              ) : (
                enquiry ? (lang === "ro" ? "Trimite solicitarea" : "Send enquiry") : t.cta.submit
              )}
            </Button>
          </form>
          )}

        </div>
      </div>
    </section>
  );
};

export default CTA;
