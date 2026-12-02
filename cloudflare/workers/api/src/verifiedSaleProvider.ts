import { providerCapabilities } from "./billing";
import type { Env } from "./types";
export async function verifiedSaleProvider(
  env: Env,
  row: {
    preferred_payment_provider: string | null;
    invoice_provider: string | null;
    vat_basis_points: number | null;
  },
) {
  const provider =
    row.preferred_payment_provider === "revolut"
      ? "revolut_merchant"
      : "stripe";
  if (row.preferred_payment_provider === "netopia")
    return { ok: false, code: "unsupported_provider" } as const;
  const connection = await env.DB.prepare(
    "SELECT updated_at FROM financial_provider_connections WHERE provider=? AND status='connected' AND last_error_code IS NULL ORDER BY updated_at DESC LIMIT 1",
  )
    .bind(provider)
    .first<{
      updated_at: number;
    }>();
  const configured =
    providerCapabilities(env)[provider === "stripe" ? "stripe" : "revolut"]
      .enabled;
  if (
    !configured ||
    !connection ||
    Date.now() - connection.updated_at > 86400000
  )
    return {
      ok: false,
      code: "verified_provider_required",
      message:
        "Verifică accesul API în Financiar → Conturi și facturare (dovadă de maximum 24 h).",
    } as const;
  if (row.invoice_provider === "oblio") {
    const billing = providerCapabilities(env).oblio;
    if (
      !Number.isFinite(Number(env.OBLIO_VAT_PERCENTAGE)) ||
      Math.round(Number(env.OBLIO_VAT_PERCENTAGE) * 100) !==
        row.vat_basis_points
    )
      return {
        ok: false,
        code: "vat_configuration_mismatch",
        message:
          "Regimul TVA al articolului trebuie aliniat configurației Oblio confirmate.",
      } as const;
    const oblio = await env.DB.prepare(
      "SELECT 1 FROM financial_provider_connections WHERE provider='oblio' AND status='connected' AND last_error_code IS NULL AND updated_at>? LIMIT 1",
    )
      .bind(Date.now() - 86400000)
      .first();
    if (!billing.enabled || !oblio)
      return {
        ok: false,
        code: "verified_invoicing_required",
        message:
          "Verifică și autorizează facturarea Oblio sau selectează facturarea manuală.",
      } as const;
  }
  return { ok: true, provider, verifiedAt: connection.updated_at } as const;
}
