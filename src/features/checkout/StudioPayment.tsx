import { useState } from "react";
import { useLocation } from "react-router-dom";
import { safePaymentRedirect } from "@/lib/clientCommerce";
import { ron } from "./api";

export default function StudioPayment() {
  const { state } = useLocation();
  const offer = state?.studioPayment as
    | { name: string; sku?:string; assisted?:boolean; amount: number; formats: string[]; url: string }
    | undefined;
  const [error, setError] = useState("");
  if (
    !offer ||
    typeof offer.name !== "string" ||
    !Number.isSafeInteger(offer.amount) ||
    offer.amount <= 0 ||
    !Array.isArray(offer.formats)
  )
    return null;
  return (
    <section className="ck-panel mb-4">
      <small>COMANDĂ CONFIGURATĂ ÎN AVY STUDIO</small>
      <h2>{offer.name}</h2>
      {offer.sku && <p className="ck-catalog-meta"><code>{offer.sku}</code></p>}
      <ul className="ck-features" aria-label="Detaliile comenzii Studio">
        <li>{offer.assisted?"Realizare asistată de echipa AVYRON":"Export digital configurat în studio"}</li>
        <li>Formate de livrare: {offer.formats.join(", ").toUpperCase()}</li>
        <li>Achiziție cu plată unică</li><li>Confirmare prin e-mail</li><li>Procesare prin Stripe</li>
      </ul>
      <div className="ck-total">
        Total <strong>{ron(offer.amount)}</strong>
      </div>
      <p>
        Configurația și condițiile acceptate sunt incluse în această plată. Poți
        adăuga mai jos alte achiziții.
      </p>
      <button
        className="ck-primary"
        onClick={() => {
          try {
            window.location.assign(safePaymentRedirect(offer.url, "stripe"));
          } catch {
            setError("Revino în configurator pentru a actualiza plata.");
          }
        }}
      >
        Continuă plata Studio în Stripe
      </button>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
