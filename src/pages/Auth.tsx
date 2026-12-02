import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { cfAuth } from "@/lib/cfAuth";
import { useLang } from "@/i18n/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import {
  loginSchema,
  forgotSchema,
  registerSchema,
  type LoginInput,
  type RegisterInput,
} from "@/lib/validators/auth";
import logo from "@/assets/avyron-logo.webp";
import Turnstile from "@/components/site/Turnstile";
import { TURNSTILE_SITE_KEY } from "@/config/turnstile";
import { isPlatformHostname, publicSiteHref } from "@/lib/appHost";
import PageBackLink from "@/components/site/PageBackLink";
import LangSwitch from "@/components/site/LangSwitch";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { authCopy, authValidationMessage } from "./authCopy";
import "./auth.css";

function AuthBackdrop() {
  return (
    <div className="auth-scene" aria-hidden="true">
      <div className="auth-scene-light" />
      <div className="auth-scene-floor" />
      <div className="auth-scene-camera">
        <div className="auth-scene-arch auth-scene-arch-far" />
        <div className="auth-scene-arch auth-scene-arch-middle" />
        <div className="auth-scene-arch auth-scene-arch-near" />
      </div>
    </div>
  );
}

const identifierKey = "avyron:login-identifier";
function storedIdentifier() {
  try { return localStorage.getItem(identifierKey) || ""; }
  catch { return ""; }
}

function persistIdentifier(value: string) {
  try {
    if (value) localStorage.setItem(identifierKey, value);
    else localStorage.removeItem(identifierKey);
  } catch { /* The form also works when browser storage is disabled. */ }
}

const Auth = ({ staffPage = false }: { staffPage?: boolean }) => {
  const { t, lang } = useLang();
  const copy = authCopy[lang];
  const { user, loading, isStaff, refreshProfile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const tab = !staffPage && !searchParams.has("verify") && searchParams.get("tab") === "register" ? "register" : "login";
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [verificationMessage, setVerificationMessage] = useState("");
  const [mfaChallenge, setMfaChallenge] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [initialIdentifier] = useState(storedIdentifier);
  const [rememberIdentifier, setRememberIdentifier] = useState(() => Boolean(initialIdentifier));
  // Staff use the dedicated /staff entry and normally need the session after
  // closing or restarting their computer. The visible checkbox remains opt-out.
  const [keepSignedIn, setKeepSignedIn] = useState(staffPage);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [turnstileEnabled, setTurnstileEnabled] = useState(false);
  const [loginIssue, setLoginIssue] = useState("");
  const [registerIssue, setRegisterIssue] = useState("");
  const [showResend, setShowResend] = useState(false);
  const [resendFeedback, setResendFeedback] = useState("");
  const verificationRequest = useRef<{ token: string; result: Promise<void> }>();
  const emailChangeToken = searchParams.get("email_change");
  const platformHost = isPlatformHostname();
  const heroPath = lang === "en" ? "/en#hero" : "/#hero";
  const homeHref = platformHost ? publicSiteHref(heroPath) : heroPath;

  const changeTab = (next: "login" | "register") => {
    if (next === tab || staffPage) return;
    setTurnstileToken("");
    const search = new URLSearchParams(location.search);
    if (next === "register") search.set("tab", "register");
    else search.delete("tab");
    navigate({ search: search.toString(), hash: location.hash }, { replace: true, state: location.state });
  };

  const requestedFrom = (location.state as { from?: string } | null)?.from;
  const from = requestedFrom?.startsWith("/") && !requestedFrom.startsWith("//") ? requestedFrom : null;
  const destination = useCallback((staff: boolean) => from || (staff ? "/profil?tab=overview" : "/profil"), [from]);

  useEffect(() => {
    let active = true;
    cfAuth.signupProtectionEnabled().then(enabled => { if (active) setTurnstileEnabled(enabled); }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    import("@/lib/seo").then(({ setPageMeta }) =>
      setPageMeta({
        title: `${staffPage ? copy.metaStaff : t.auth.login} — Avyron`,
        description: copy.metaDescription,
        path: staffPage ? "/admin" : "/auth",
        locale: lang === "en" ? "en_US" : "ro_RO",
        robots: "noindex, nofollow",
      })
    );
  }, [copy, lang, t.auth.login, staffPage]);

  useEffect(() => {
    if (!loading && user && !emailChangeToken && (!staffPage || isStaff)) navigate(destination(isStaff), { replace: true });
  }, [user, loading, isStaff, destination, navigate, emailChangeToken, staffPage]);

  useEffect(() => {
    if (!user || !emailChangeToken) return;
    let active = true;
    setSubmitting(true);
    cfAuth.confirmEmailChange(emailChangeToken)
      .then(() => {
        if (!active) return;
        setVerificationMessage(copy.emailChanged);
        toast.success(copy.emailUpdated);
        navigate("/auth", { replace: true });
      })
      .catch((error: Error) => active && setVerificationMessage(error.message))
      .finally(() => active && setSubmitting(false));
    return () => { active = false; };
  }, [user, emailChangeToken, navigate, copy]);

  useEffect(() => {
    const token = new URLSearchParams(location.search).get("verify");
    if (!token) return;
    let active = true;
    if (verificationRequest.current?.token !== token) {
      verificationRequest.current = { token, result: cfAuth.verifyEmail(token) };
    }
    verificationRequest.current.result
      .then(() => {
        if (!active) return;
        setVerificationMessage(copy.verified);
        navigate("/auth", { replace: true });
      })
      .catch(() => { if (active) setVerificationMessage(copy.invalidVerification); });
    return () => { active = false; };
  }, [location.search, navigate, copy]);

  const loginForm = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: initialIdentifier, password: "" },
  });

  const loginIdentifier = loginForm.watch("identifier");

  const registerForm = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: "", password: "", displayName: "", entityType: "individual", organizationName: "", taxId: "" },
  });
  const selectedEntityType = registerForm.watch("entityType");
  const formalEntity = selectedEntityType === "srl" || selectedEntityType === "pfa" || selectedEntityType === "ii";

  const onLogin = async (data: LoginInput) => {
    setLoginIssue("");
    setSubmitting(true);
    try {
      const result = await cfAuth.login(data.identifier, data.password, keepSignedIn, staffPage ? "staff" : "customer");
      if ("mfa_required" in result) {
        setMfaChallenge(result.challenge_token);
        setMfaCode("");
        return;
      }
      const staff = result.user.roles.includes("staff") || result.user.roles.includes("admin");
      if (staffPage && !staff) {
        await cfAuth.logout();
        setVerificationMessage(copy.clientStaffOnly);
        return;
      }
      persistIdentifier(rememberIdentifier ? data.identifier.trim() : "");
      await refreshProfile();
      if (result.mfa_enrollment_required) {
        toast.info(copy.mfaEnroll);
        if (!emailChangeToken) navigate("/profil?tab=settings", { replace: true });
        return;
      }
      toast.success(t.auth.welcomeBack);
      if (!emailChangeToken) navigate(destination(staff), { replace: true });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "";
      if (message === "verification_required" && !staffPage) {
        setLoginIssue(copy.verificationRequired);
        const candidate = forgotSchema.safeParse({ email: data.identifier });
        setVerificationEmail(candidate.success ? candidate.data.email : "");
        setResendFeedback("");
        setShowResend(true);
      } else {
        const problem = message === "login_portal_mismatch" ? (staffPage ? copy.clientStaffOnly : copy.useStaffLogin)
          : message === "invalid_credentials" ? copy.invalidCredentials
          : message === "rate_limited" ? copy.rateLimited
          : message === "account_disabled" ? copy.accountDisabled : copy.loginError;
        setLoginIssue(problem);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!mfaChallenge) return;
    setSubmitting(true);
    try {
      const result = await cfAuth.verifyMfaChallenge(mfaChallenge, mfaCode);
      const staff = result.user.roles.includes("staff") || result.user.roles.includes("admin");
      if (staffPage && !staff) {
        await cfAuth.logout();
        setVerificationMessage(copy.clientStaffOnly);
        setMfaChallenge(null);
        return;
      }
      persistIdentifier(rememberIdentifier ? loginIdentifier.trim() : "");
      await refreshProfile();
      toast.success(t.auth.welcomeBack);
      setMfaChallenge(null);
      if (!emailChangeToken) navigate(destination(staff), { replace: true });
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : copy.mfaError);
    } finally {
      setSubmitting(false);
    }
  };

  const onRegister = async (data: RegisterInput) => {
    setRegisterIssue("");
    if (turnstileEnabled && TURNSTILE_SITE_KEY && !turnstileToken) {
      setRegisterIssue(copy.captcha);
      return;
    }
    setSubmitting(true);
    try {
      const result = await cfAuth.signup({
        email: data.email,
        password: data.password,
        displayName: data.displayName,
        entityType: data.entityType,
        organizationName: data.entityType === "individual" ? "" : data.organizationName,
        taxId: ["srl", "pfa", "ii"].includes(data.entityType) ? data.taxId : "",
        language: lang,
        turnstileToken,
      });
      setVerificationEmail(data.email);
      setResendFeedback("");
      setShowResend(false);
      setLoginIssue("");
      registerForm.reset();
      setVerificationMessage(result.verification_email_sent ? copy.verifySent : copy.verifyUnsent);
      loginForm.setValue("identifier", data.email);
      changeTab("login");
      if (result.verification_email_sent) toast.success(copy.verifyToast);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "";
      setRegisterIssue(message === "email_taken" ? copy.emailTaken
        : message === "verification_delivery_unavailable" ? copy.verifyUnavailable
        : message === "organization_name_required" ? copy.organizationRequired
        : message === "invalid_tax_id" ? copy.taxInvalid
        : message === "rate_limited" ? copy.rateLimited
        : message === "captcha_failed" ? copy.captcha : copy.registerError);
      setTurnstileToken("");
      setTurnstileReset((value) => value + 1);
    } finally {
      setSubmitting(false);
    }
  };

  const resendVerification = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = forgotSchema.safeParse({ email: verificationEmail });
    if (!result.success) {
      setResendFeedback(copy.validEmail);
      return;
    }
    setResendFeedback("");
    setSubmitting(true);
    try {
      await cfAuth.resendVerification(result.data.email);
      setResendFeedback(copy.resendSuccess);
    } catch {
      setResendFeedback(copy.resendError);
    } finally { setSubmitting(false); }
  };

  return (
    <main className="auth-page dark min-h-screen text-slate-100" data-auth-mode={staffPage ? "staff" : tab}>
      <AuthBackdrop />
      <header className="auth-topbar">
        <div className="auth-topbar-actions">
          <PageBackLink to={homeHref} label={lang === "en" ? "Back" : "Înapoi"} className="auth-back-link" inverse />
          <a href={homeHref} className="auth-brand font-display" aria-label={copy.home}>
            <img src={logo} alt="" width={34} height={34} />
            <span>AVYRON</span>
          </a>
        </div>
        <div className="auth-topbar-actions"><span className="auth-topbar-caption"><ShieldCheck size={15} /> {staffPage ? copy.staffAccess : copy.account}</span><LangSwitch className="auth-lang-switch" /></div>
      </header>

      <section className="auth-stage" aria-label={staffPage ? copy.staffSection : copy.accountSection}>
        <div className="auth-panel">
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">{staffPage ? copy.staffWelcome : tab === "register" ? copy.start : copy.welcome}</h1>
            <p className="mt-1.5 text-sm text-slate-400">{staffPage ? copy.staffIntro : tab === "register" ? copy.registerIntro : copy.loginIntro}</p>
          </div>

          {verificationMessage && tab === "login" && (
            <div role="status" className="rounded-xl border border-brand/25 bg-brand/10 px-4 py-3 text-sm">
              {verificationMessage}

            </div>
          )}

          {staffPage && user && !isStaff && <div role="alert" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm">{copy.clientWarning} <Link to="/profil" className="font-semibold underline">{copy.clientOpen}</Link> {copy.or} <button type="button" onClick={() => void signOut()} className="font-semibold underline">{copy.signOut}</button>.</div>}

          <Tabs value={tab} onValueChange={(v) => changeTab(v as typeof tab)} className="w-full">
            {!staffPage && (
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login" disabled={submitting}>{t.auth.login}</TabsTrigger>
              <TabsTrigger value="register" disabled={submitting}>{t.auth.register}</TabsTrigger>
            </TabsList>
            )}

            <TabsContent value="login" className={staffPage ? "mt-0" : "mt-4"}>
              {mfaChallenge ? (
                <form onSubmit={onMfa} className="space-y-4">
                  <div className="rounded-xl border border-brand/20 bg-brand/5 p-4">
                    <KeyRound className="mb-2 size-5 text-brand" />
                    <h2 className="font-semibold">{copy.mfaTitle}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {copy.mfaIntro}
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="mfa-code">{copy.securityCode}</Label>
                    <Input
                      id="mfa-code"
                      value={mfaCode}
                      onChange={(event) => setMfaCode(event.target.value.toUpperCase())}
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      maxLength={14}
                      autoFocus
                    />
                  </div>
                  <Button type="submit" className="w-full rounded-full h-11" disabled={submitting || mfaCode.length < 6}>
                    {submitting ? "..." : copy.confirmAccess}
                  </Button>
                  <Button type="button" variant="ghost" className="w-full" onClick={() => setMfaChallenge(null)}>
                    {copy.backToLogin}
                  </Button>
                </form>
              ) : (
              <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-3">
                {loginIssue && <p role="alert" className="auth-feedback">{loginIssue}</p>}
                <div className="space-y-1.5">
                  <Label htmlFor="li-identifier">{staffPage ? copy.identifier : copy.customerIdentifier}</Label>
                  <Input id="li-identifier" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false}
                    aria-invalid={Boolean(loginForm.formState.errors.identifier)} aria-describedby={loginForm.formState.errors.identifier ? "li-identifier-error" : undefined} {...loginForm.register("identifier")} />
                  {loginForm.formState.errors.identifier && (
                    <p id="li-identifier-error" className="text-xs text-destructive">{staffPage ? authValidationMessage(loginForm.formState.errors.identifier.message, lang) : copy.customerIdentifierRequired}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-x-2">
                    <Label htmlFor="li-pass">{t.auth.password}</Label>
                    <Link to="/forgot-password" state={{ email: loginIdentifier }} className="text-xs text-brand hover:underline">
                      {t.auth.forgot}
                    </Link>
                  </div>
                  <PasswordInput id="li-pass" autoComplete="current-password" aria-invalid={Boolean(loginForm.formState.errors.password)} aria-describedby={loginForm.formState.errors.password ? "li-password-error" : undefined} {...loginForm.register("password")} />
                  {loginForm.formState.errors.password && (
                    <p id="li-password-error" className="text-xs text-destructive">{authValidationMessage(loginForm.formState.errors.password.message, lang)}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={rememberIdentifier} onChange={(event) => setRememberIdentifier(event.target.checked)} /> {copy.remember}</label>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={keepSignedIn} onChange={(event) => setKeepSignedIn(event.target.checked)} /> {copy.staySignedIn}</label>
                </div>
                {staffPage && <p className="text-xs text-muted-foreground">{copy.staffSessionDuration}</p>}
                <Button type="submit" className="w-full rounded-full h-11" disabled={submitting || (staffPage && Boolean(user && !isStaff))}>
                  {submitting ? "..." : t.auth.login}
                </Button>
              </form>
              )}
              {!staffPage && !mfaChallenge && (
                <div className="mt-3 border-t border-slate-700/70 pt-2">
                  <button type="button" className="auth-secondary-action" aria-expanded={showResend} aria-controls="auth-resend"
                    onClick={() => {
                      if (!showResend && !verificationEmail) {
                        const candidate = forgotSchema.safeParse({ email: loginForm.getValues("identifier") });
                        if (candidate.success) setVerificationEmail(candidate.data.email);
                      }
                      setShowResend(!showResend);
                    }}>{copy.missingVerification}</button>
                  <form id="auth-resend" hidden={!showResend} className="space-y-2 pt-2" onSubmit={(event) => void resendVerification(event)}>
                    <Label htmlFor="resend-email">{t.auth.email}</Label>
                    <Input id="resend-email" type="email" autoComplete="email" required maxLength={255} value={verificationEmail}
                      onChange={(event) => { setVerificationEmail(event.target.value); setResendFeedback(""); }} />
                    <Button type="submit" variant="outline" className="auth-secondary-submit" disabled={submitting}>{copy.resend}</Button>
                    {resendFeedback && <p role="status" className="text-sm text-slate-200">{resendFeedback}</p>}
                  </form>
                </div>
              )}
            </TabsContent>

            <TabsContent value="register" className="space-y-5 mt-6">
              <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-3">
                {registerIssue && <p role="alert" className="auth-feedback">{registerIssue}</p>}
                <div className="space-y-1.5">
                  <Label htmlFor="rg-entity">{copy.registerAs}</Label>
                  <Select
                    value={selectedEntityType}
                    onValueChange={(v) => registerForm.setValue("entityType", v as RegisterInput["entityType"], { shouldValidate: true })}
                  >
                    <SelectTrigger id="rg-entity"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="individual">{t.auth.entity.individual}</SelectItem>
                      <SelectItem value="srl">{t.auth.entity.srl}</SelectItem>
                      <SelectItem value="pfa">{t.auth.entity.pfa}</SelectItem>
                      <SelectItem value="ii">{t.auth.entity.ii}</SelectItem>
                      <SelectItem value="startup">{t.auth.entity.startup}</SelectItem>
                      <SelectItem value="public_institution">{t.auth.entity.public_institution}</SelectItem>
                      <SelectItem value="avyron_partner">{t.auth.entity.avyron_partner}</SelectItem>
                      <SelectItem value="other">{t.auth.entity.other}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rg-name">{selectedEntityType === "individual" ? copy.yourName : copy.contactName}</Label>
                  <Input id="rg-name" autoComplete="name" placeholder={selectedEntityType === "individual" ? copy.yourName : copy.contactPlaceholder} {...registerForm.register("displayName")} />
                  {registerForm.formState.errors.displayName && (
                    <p className="text-xs text-destructive">{authValidationMessage(registerForm.formState.errors.displayName.message, lang)}</p>
                  )}
                </div>
                {selectedEntityType !== "individual" && <div className="space-y-1.5">
                  <Label htmlFor="rg-organization">{copy.organizationLabels[selectedEntityType]}</Label>
                  <Input id="rg-organization" autoComplete="organization" maxLength={160} {...registerForm.register("organizationName")} />
                  {registerForm.formState.errors.organizationName && <p className="text-xs text-destructive">{authValidationMessage(registerForm.formState.errors.organizationName.message, lang)}</p>}
                </div>}
                {formalEntity && <div className="space-y-1.5">
                  <Label htmlFor="rg-tax-id">{copy.taxId}</Label>
                  <Input id="rg-tax-id" inputMode="text" autoComplete="off" maxLength={40} {...registerForm.register("taxId")} />
                  <p className="text-xs text-slate-400">{copy.taxHint}</p>
                  {registerForm.formState.errors.taxId && <p className="text-xs text-destructive">{authValidationMessage(registerForm.formState.errors.taxId.message, lang)}</p>}
                </div>}
                {selectedEntityType === "avyron_partner" && <p className="text-xs leading-relaxed text-slate-400">{copy.partnerHint}</p>}
                <div className="space-y-1.5">
                  <Label htmlFor="rg-email">{t.auth.email}</Label>
                  <Input id="rg-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} aria-invalid={Boolean(registerForm.formState.errors.email)} aria-describedby={registerForm.formState.errors.email ? "rg-email-error" : undefined} {...registerForm.register("email")} />
                  {registerForm.formState.errors.email && (
                    <p id="rg-email-error" className="text-xs text-destructive">{authValidationMessage(registerForm.formState.errors.email.message, lang)}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rg-pass">{t.auth.password}</Label>
                  <PasswordInput id="rg-pass" autoComplete="new-password" aria-invalid={Boolean(registerForm.formState.errors.password)} aria-describedby={registerForm.formState.errors.password ? "rg-password-hint rg-password-error" : "rg-password-hint"} {...registerForm.register("password")} />
                  <p id="rg-password-hint" className="text-xs text-muted-foreground">{copy.passwordHint}</p>
                  {registerForm.formState.errors.password && (
                    <p id="rg-password-error" className="text-xs text-destructive">{authValidationMessage(registerForm.formState.errors.password.message, lang)}</p>
                  )}
                </div>
                {turnstileEnabled && <Turnstile action="signup" onToken={setTurnstileToken} resetKey={turnstileReset} />}
                <Button type="submit" className="w-full rounded-full h-11" disabled={submitting}>
                  {submitting ? "..." : <>{t.auth.register}<ArrowRight className="ml-2 size-4" /></>}
                </Button>
                <p className="text-center text-xs text-muted-foreground">{copy.verificationHint}</p>
              </form>
            </TabsContent>
          </Tabs>
          {staffPage && <div className="text-center text-sm"><Link className="inline-flex min-h-8 items-center font-semibold text-brand hover:underline" to="/auth">{copy.clientLink}</Link></div>}
        </div>
      </section>
      <p className="auth-page-footnote">{staffPage ? copy.staffFootnote : copy.footnote}</p>
    </main>
  );
};

export default Auth;
