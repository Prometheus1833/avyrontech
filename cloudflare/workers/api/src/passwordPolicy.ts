import { dictionary } from "@zxcvbn-ts/language-common";

// Compare locally. Never send a password, its hash or a prefix to a third party.
let common: Set<string> | undefined;
export function validNewPassword(value: unknown): value is string {
  if (typeof value !== "string" || value.length < 15 || value.length > 1024) return false;
  const key = value.normalize("NFKC").trim().toLowerCase();
  if (Array.from(key).length < 15 || new Set(key).size <= 1) return false;
  common ??= new Set(dictionary["passwords-common"].map(word => word.toLowerCase()));
  return !common.has(key);
}
