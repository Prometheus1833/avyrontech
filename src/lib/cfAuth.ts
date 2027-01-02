// Cloudflare auth client — same-origin business API; one canonical auth host for site/account.
// Access token (JWT 15min) e ținut in-memory + refresh via cookie `sid`.
import { apiUrl, authenticatedApiUrl, authUrl } from "./apiBase";


export type Role = "user" | "staff" | "admin";
export type PlatformRole = "platform_owner" | "superadmin";

export type CfUser = {
  id: string;
  email: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  email_verified: 0 | 1;
  must_change_password: 0 | 1;
  created_at: number;
};

export type CfProfile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  address: string | null;
  entity_type: "individual" | "srl" | "pfa" | "ii" | "startup" | "public_institution" | "avyron_partner" | "other" | null;
  company_name: string | null;
  cui: string | null;
  social_facebook: string | null;
  social_instagram: string | null;
  social_tiktok: string | null;
  website: string | null;
  language: "ro" | "en";
  theme: "light" | "dark" | "system";
  pseudonym: string | null;
  staff_role: "dev" | "designer" | "marketing" | "support" | null;
};

type Listener = () => void;
type ApiErrorBody = { error?: { message?: string; code?: string } };
type SessionResponse = {
  access_token: string;
  expires_in: number;
  user: { id: string; roles: Role[] };
  mfa_enrollment_required?: boolean;
  must_change_password?: boolean;
};
export type MfaChallengeResponse = { mfa_required: true; challenge_token: string; expires_in: number };

/** Privileged accounts without a confirmed second factor must enroll before team areas open. */
const MFA_ENROLL_KEY = "avyron:mfa-enroll-needed";
export const MFA_ENROLL_EVENT = "avyron:mfa-enroll";
export function markMfaEnrollmentNeeded(needed: boolean) {
  try {
    if (needed) sessionStorage.setItem(MFA_ENROLL_KEY, "1");
    else sessionStorage.removeItem(MFA_ENROLL_KEY);
  } catch { /* storage unavailable */ }
  if (typeof window !== "undefined") window.dispatchEvent(new Event(MFA_ENROLL_EVENT));
}
export function isMfaEnrollmentNeeded() {
  try { return sessionStorage.getItem(MFA_ENROLL_KEY) === "1"; } catch { return false; }
}
export type AuthSession = {
  id: string;
  device_name: string | null;
  created_at: number;
  last_seen_at: number;
  expires_at: number;
  mfa_verified_at: number | null;
  current: boolean;
};
export type MfaFactor = {
  id: string;
  kind: "totp" | "webauthn";
  label: string;
  status: "pending" | "active";
  verified_at: number | null;
  last_used_at: number | null;
  created_at: number;
};

class CfAuth {
  private accessToken: string | null = null;
  private expiresAt = 0;
  private refreshInFlight: Promise<boolean> | null = null;
  private sessionVersion = 0;
  private sessionAbsentUntil = 0;
  private listeners = new Set<Listener>();

  onChange(l: Listener) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  private emit() { this.listeners.forEach((l) => l()); }

  getToken() {
    return this.accessToken && Date.now() < this.expiresAt ? this.accessToken : null;
  }

  async raw(path: string, init: RequestInit = {}): Promise<Response> {
    const destination = authenticatedApiUrl(path);
    const token = await this.ensureToken();
    const headers = new Headers(init.headers);
    if (token) headers.set("authorization", `Bearer ${token}`);
    const send = () => fetch(destination, { ...init, headers, credentials: "include", redirect: "error" });
    return this.retryUnauthorized(send, token, headers);
  }

  private setSession(access: string, expiresIn: number) {
    ++this.sessionVersion;
    this.sessionAbsentUntil = 0;
    this.refreshInFlight = null;
    this.storeSession(access, expiresIn);
  }

  private storeSession(access: string, expiresIn: number) {
    this.accessToken = access;
    this.expiresAt = Date.now() + (expiresIn - 30) * 1000;
    this.emit();
  }

  // Discard this tab's credentials without invalidating the host-only cookie.
  forgetSession() {
    this.clearSession();
    this.sessionAbsentUntil = 0;
  }

  private clearSession() {
    // Only notify listeners when an actual session existed. Without this
    // guard, a 401 for an anonymous visitor triggers emit() -> reload ->
    // 401 -> emit() ... in an endless request loop.
    const hadSession = this.accessToken !== null || this.expiresAt !== 0;
    ++this.sessionVersion;
    this.refreshInFlight = null;
    this.accessToken = null;
    this.expiresAt = 0;
    if (hadSession) this.emit();
  }

  async request<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
    return (await this.requestResponse(path, init)).json() as Promise<T>;
  }

  async requestResponse(path: string, init: RequestInit = {}): Promise<Response> {
    if(typeof window!=="undefined"&&new URLSearchParams(window.location.search).has("servicePreview")&&!["GET","HEAD","OPTIONS"].includes((init.method||"GET").toUpperCase()))throw new Error("Previzualizare: acțiunile care modifică datele sunt dezactivate.");
    const destination = authenticatedApiUrl(path);
    const token = await this.ensureToken();
    const headers = new Headers(init.headers);
    if (token) headers.set("authorization", `Bearer ${token}`);
    if (init.body && !headers.has("content-type") && !(init.body instanceof FormData) && !(init.body instanceof Blob)) {
      headers.set("content-type", "application/json");
    }
    const send = () => fetch(destination, { ...init, headers, credentials: "include", redirect: "error" });
    const res = await this.retryUnauthorized(send, token, headers);
    if (!res.ok) throw await this.errorFrom(res);
    return res;
  }

  private async errorFrom(res: Response): Promise<Error> {
    let msg = `HTTP ${res.status}`;
    try {
      const j = await res.json() as ApiErrorBody;
      if (j?.error?.code === "mfa_required") markMfaEnrollmentNeeded(true);
      msg = j?.error?.message || j?.error?.code || msg;
    } catch {
      // Keep the HTTP status fallback when the body is not JSON.
    }
    return Object.assign(new Error(msg), { status: res.status });
  }

  private async ensureToken(): Promise<string | null> {
    if (this.getToken()) return this.accessToken;
    return (await this.refresh()) ? this.accessToken : null;
  }

  private async retryUnauthorized(send: () => Promise<Response>, token: string | null, headers: Headers) {
    const version = this.sessionVersion;
    const response = await send();
    if (response.status !== 401 || !token || version !== this.sessionVersion) return response;
    const current = this.getToken();
    const refreshed = current && current !== token ? current : (await this.refresh() ? this.getToken() : null);
    if (version !== this.sessionVersion) return response;
    if (!refreshed) {
      this.clearSession();
      return response;
    }
    headers.set("authorization", `Bearer ${refreshed}`);
    return send();
  }

  refresh(): Promise<boolean> {
    if (this.refreshInFlight) return this.refreshInFlight;
    if (this.sessionAbsentUntil > Date.now()) return Promise.resolve(false);
    const version = this.sessionVersion;
    const pending = this.fetchSession(version).finally(() => {
      if (this.refreshInFlight === pending) this.refreshInFlight = null;
    });
    this.refreshInFlight = pending;
    return pending;
  }

  private async fetchSession(version: number): Promise<boolean> {
    try {
      const res = await fetch(authUrl("/api/auth/refresh"), { method: "POST", credentials: "include" });
      if (version !== this.sessionVersion) return false;
      if (res.status === 204) {
        this.sessionAbsentUntil = Date.now() + 30_000;
        return false;
      }
      if (!res.ok) return false;
      const j = await res.json() as SessionResponse;
      if (version !== this.sessionVersion) return false;
      this.storeSession(j.access_token, j.expires_in);
      return true;
    } catch {
      return false;
    }
  }

  async signup(input: { email: string; password: string; displayName?: string; entityType?: string; organizationName?: string; taxId?: string; language?: "ro" | "en"; turnstileToken?: string }) {
    const res = await fetch(authUrl("/api/auth/signup"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify(input),
    });
    const j = await res.json() as { ok?: true; verification_required?: boolean; verification_email_sent?: boolean } & ApiErrorBody;
    if (!res.ok) throw new Error(j?.error?.code || j?.error?.message || "signup_failed");
    return j;
  }

  async verifyEmail(token: string) {
    const res = await fetch(authUrl("/api/auth/verify-email"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    });
    if (!res.ok) throw await this.errorFrom(res);
  }

  async resendVerification(email: string) {
    const response = await fetch(authUrl("/api/auth/resend-verification"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (!response.ok) throw await this.errorFrom(response);
  }

  async signupProtectionEnabled(): Promise<boolean> {
    const res = await fetch(authUrl("/api/auth/providers"), { credentials: "include" });
    if (!res.ok) throw new Error("provider_status_unavailable");
    const body = await res.json() as { data: Array<{ provider: string; enabled: boolean }> };
    return body.data.some((provider) => provider.provider === "turnstile" && provider.enabled);
  }

  async login(identifier: string, password: string, remember = false, portal?: "staff" | "customer") {
    const res = await fetch(authUrl("/api/auth/login"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ identifier, password, remember, portal }),
    });
    const j = await res.json() as (SessionResponse | MfaChallengeResponse) & ApiErrorBody;
    if (!res.ok) throw new Error(j?.error?.code || j?.error?.message || "login_failed");
    if ("access_token" in j) {
      this.setSession(j.access_token, j.expires_in);
      markMfaEnrollmentNeeded(Boolean(j.mfa_enrollment_required));
    }
    return j;
  }

  async verifyMfaChallenge(challengeToken: string, code: string) {
    const res = await fetch(authUrl("/api/auth/mfa/challenge"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ challengeToken, code }),
    });
    const j = await res.json() as SessionResponse & ApiErrorBody;
    if (!res.ok) throw new Error(j?.error?.message || j?.error?.code || "mfa_failed");
    this.setSession(j.access_token, j.expires_in);
    return j;
  }

  async logout() {
    await fetch(authUrl("/api/auth/logout"), { method: "POST", credentials: "include" }).catch(() => {});
    this.clearSession();
    try {
      localStorage.removeItem("avyron_cart_v2");
      localStorage.removeItem("avyron_cart_owner_v1");
      localStorage.removeItem("avyron-produse-v1");
    } catch { /* Storage may be unavailable in private mode. */ }
    if (typeof window !== "undefined") window.dispatchEvent(new Event("avyron:logout"));
  }

  async me(): Promise<{ user: CfUser; profile: CfProfile; roles: Role[]; superadmin?: boolean; platformRole?: PlatformRole | null; capabilities?: string[]; hasCollaborations?:boolean; isAgencyPartner?:boolean } | null> {
    try {
      const result = await this.request<{ user: CfUser; profile: CfProfile; roles: Role[]; superadmin?: boolean; platformRole?: PlatformRole | null; capabilities?: string[]; hasCollaborations?:boolean; isAgencyPartner?:boolean }>("/api/auth/me");
      if (result.user.avatar_url?.startsWith("/")) result.user.avatar_url = apiUrl(result.user.avatar_url);
      if (result.profile.avatar_url?.startsWith("/")) result.profile.avatar_url = apiUrl(result.profile.avatar_url);
      return result;
    } catch {
      return null;
    }
  }

  async forgot(email: string) {
    const res = await fetch(authUrl("/api/auth/forgot"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email }),
    });
    if (!res.ok) throw await this.errorFrom(res);
  }

  async reset(token: string, password: string) {
    const res = await fetch(authUrl("/api/auth/reset"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const j = await res.json() as { ok?: true } & ApiErrorBody;
    if (!res.ok) throw new Error(j?.error?.message || j?.error?.code || "reset_failed");
    return j;
  }

  async updateProfile(patch: Partial<CfProfile>): Promise<CfProfile> {
    const j = await this.request<{ profile: CfProfile }>("/api/profile", {
      method: "PUT",
      body: JSON.stringify(patch),
    });
    return j.profile;
  }

  async changePassword(currentPassword: string, newPassword: string) {
    const { proof } = await this.request<{ proof: string }>(authUrl("/api/auth/change-password/verify"), {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    return this.request<{ ok: true }>(authUrl("/api/auth/change-password"), {
      method: "POST",
      body: JSON.stringify({ proof, newPassword }),
    });
  }

  async logoutAll(currentPassword: string) {
    await this.request("/api/auth/logout-all", { method: "POST", body: JSON.stringify({ currentPassword }) });
    this.clearSession();
  }

  async listSessions(): Promise<AuthSession[]> {
    const result = await this.request<{ data: AuthSession[] }>("/api/auth/sessions");
    return result.data;
  }

  async revokeSession(id: string) {
    return this.request<{ ok: true }>(`/api/auth/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
  }

  async mfaStatus(): Promise<{ data: MfaFactor[]; session_verified: boolean; auth_enabled?: boolean }> {
    return this.request("/api/auth/mfa");
  }

  async enrollTotp(currentPassword: string) {
    return this.request<{ factorId: string; secret: string; otpauthUri: string }>("/api/auth/mfa/totp/enroll", {
      method: "POST",
      body: JSON.stringify({ currentPassword }),
    });
  }

  async verifyTotpEnrollment(factorId: string, code: string) {
    const result = await this.request<{ ok: true; access_token: string; expires_in: number; recoveryCodes: string[] }>(
      "/api/auth/mfa/totp/verify",
      { method: "POST", body: JSON.stringify({ factorId, code }) },
    );
    this.setSession(result.access_token, result.expires_in);
    markMfaEnrollmentNeeded(false);
    return result;
  }

  async disableMfa(factorId: string, currentPassword: string, code: string) {
    const result = await this.request<{ ok: true }>(`/api/auth/mfa/${encodeURIComponent(factorId)}`, {
      method: "DELETE",
      body: JSON.stringify({ currentPassword, code }),
    });
    this.clearSession();
    return result;
  }

  async requestEmailChange(currentPassword: string, newEmail: string) {
    return this.request<{ ok: true; confirmation_email_sent: boolean }>("/api/auth/change-email/request", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newEmail }),
    });
  }

  async confirmEmailChange(token: string) {
    const result = await this.request<{ ok: true; reauthentication_required: boolean }>("/api/auth/change-email/confirm", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    this.clearSession();
    return result;
  }

  async uploadAvatar(file: File): Promise<string> {
    const j = await this.request<{ avatar_url: string }>("/api/profile/avatar", {
      method: "POST",
      headers: { "content-type": file.type || "image/jpeg" },
      body: file,
    });
    return apiUrl(j.avatar_url);
  }
}

export const cfAuth = new CfAuth();
