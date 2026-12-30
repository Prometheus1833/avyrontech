import type { Env } from "./types";

export const featureEnabled = (value: string | undefined, fallback = false) => {
  if (value === undefined || value === "") return fallback;
  return value.trim().toLowerCase() === "true";
};

export const mfaAuthEnabled = (env: Env) => featureEnabled(env.MFA_AUTH_ENABLED, false);
export const turnstileAuthEnabled = (env: Env) => featureEnabled(env.TURNSTILE_AUTH_ENABLED, false);

/** Persistent cookies survive browser restarts; privileged sessions expire sooner. */
export const sessionLifetimeSeconds = (roles: readonly string[], remember: boolean, privileged = false): number => {
  if (!remember) return 12 * 60 * 60;
  return privileged || roles.includes("admin") || roles.includes("staff")
    ? 7 * 24 * 60 * 60
    : 30 * 24 * 60 * 60;
};

export const forcedPasswordAllowedPath = (path: string) => [
  "/api/auth/me",
  "/api/auth/change-password",
  "/api/auth/change-password/verify",
  "/api/auth/logout",
  "/api/auth/refresh",
].includes(path);

export const normalizeUsername = (value: unknown): string | null => {
  const username = String(value || "").trim().toLowerCase();
  return /^[a-z0-9](?:[a-z0-9._-]{1,30}[a-z0-9])?$/.test(username) ? username : null;
};

// Accept the same separators for typed identifiers and existing profile values.
// Only fixed character codes enter SQL. All user data is bound separately.
const phoneSeparators = " ().-\t\n\r\u00a0\u202f";
const compactPhoneSql = [...phoneSeparators].reduce(
  (sql, char) => `replace(${sql},char(${char.charCodeAt(0)}),'')`, "phone",
);

export const normalizeLoginPhone = (value: unknown): string | null => {
  const raw = String(value ?? "").trim();
  if (raw.length > 40) return null;
  let digits = [...raw].filter(char => !phoneSeparators.includes(char)).join("");
  if (/^0[1-9]\d{8}$/.test(digits)) digits = "40" + digits.slice(1);
  else digits = digits.replace(/^(?:\+|00)/, "");
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
};

/** Match only complete numbers. Never load the directory or its password hashes into the Worker. */
export function loginPhoneMatch(phone: string) {
  const numbers = [phone, "+" + phone, "00" + phone];
  if (/^40[1-9]\d{8}$/.test(phone)) numbers.push("0" + phone.slice(2));
  return {
    sql: `phone IS NOT NULL AND ${compactPhoneSql} IN (${numbers.map(() => "?").join(",")})`,
    numbers,
  };
}
