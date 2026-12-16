import { useNavigate } from "react-router-dom";
import { exportPresets } from "@/features/avyStudio/exportPresets";
import { completeMenuComposition } from "@/shared/menuComposition";
import { designOptionKeys } from "@/shared/studioDesignOptions";
import { validCardLink, validCardContact } from "@/shared/cardTemplates";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiUrl } from "@/lib/apiBase";
import { isStudioExport, studioExports } from "@/shared/digitalExports";
type Offer = {
  sku?: string;
  revision:string;
  assisted: boolean;
  whatsapp: boolean;
  name: string;
  amount: number;
  formats: string[];
  terms: string;
};
export default function GuestDigitalPurchase({
  item,
  lang, localizedName, preparedBrief, cardFields, externalEditor,
}: {
  item: string;
  localizedName?: string;
  externalEditor?: boolean;
  cardFields?: Record<string, string>;
  preparedBrief?: string;
  lang: "en" | "ro";
}) {
  const navigate=useNavigate();
  const en = lang === "en",
    generator = isStudioExport(item) ? studioExports[item] : null;
  const [offer, setOffer] = useState<Offer | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [sendWhatsApp, setSendWhatsApp] = useState(false);
  const attempt = useRef({ key: "", fingerprint: "" });
  useEffect(() => {
    const abort = new AbortController();
    setOffer(null);
    setError("");
    fetch(apiUrl("/api/public/digital/offers/" + encodeURIComponent(item)), {
      signal: abort.signal,
      credentials: "omit",
    })
      .then((r) =>
        r.ok ? (r.json() as Promise<{ offer: Offer | null }>) : null,
      )
      .then((v) => {
        if (!abort.signal.aborted) setOffer(v?.offer ?? null);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [item]);
  if (!offer) return null;
  const price = new Intl.NumberFormat(en ? "en-IE" : "ro-RO", {
    style: "currency",
    currency: "RON",
  }).format(offer.amount / 100);
  async function purchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!offer || busy) return;
    const data = new FormData(event.currentTarget),
      fields = Object.fromEntries(
        ((generator?.fields ?? []) as readonly (readonly string[])[]).map(
          ([id]) => [id, String(data.get(id) ?? "").trim()],
        ),
      );
    for (const key of designOptionKeys(item)) {
      const value = data.get(key);
      if (typeof value === "string" && value) fields[key] = value;
    }
    if (cardFields && item === "carte-de-vizita") {
      for (const [id] of studioExports["carte-de-vizita"].fields) fields[id] = (cardFields[id] ?? "").trim();
      for (const id of ["template", "size", "orientation", "bleed", "accent", "font", "qrMode", "qrUrl", "artwork"]) {
        if (cardFields[id]) fields[id] = cardFields[id];
      }
      if (fields.qrUrl && !validCardLink(fields.qrUrl)) {
        setError(en ? "Enter a complete website or social profile URL for the QR code." : "Completează linkul QR cu adresa integrală a site-ului sau profilului.");
        return;
      }
      if (!validCardContact(fields)) {
        setError(en ? "Complete your name, company, email and phone in the card designer." : "Completează numele, compania, e-mailul și telefonul în configuratorul cărții de vizită.");
        return;
      }
    }
    if (item === "meniu-digital" && !completeMenuComposition(fields)) {
      setError(en ? "Enter a name and a price for every item on every menu page." : "Completează denumirea și prețul fiecărei poziții, pe toate paginile meniului.");
      return;
    }
    if (offer.assisted) fields.brief = String(data.get("brief") ?? "").trim();
    const whatsapp =
      offer.whatsapp && sendWhatsApp
        ? { phone: String(data.get("whatsapp") ?? "").trim(), consent: true }
        : undefined;
    const fingerprint = JSON.stringify([
      whatsapp,
      item,
      offer.amount,offer.revision,
      lang,
      fields,
    ]);
    if (fingerprint !== attempt.current.fingerprint)
      attempt.current = { key: crypto.randomUUID(), fingerprint };
    setBusy(true);
    setError("");
    try {
      const response = await fetch(apiUrl("/api/public/digital/checkout"), {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: attempt.current.key,
          item,
          fields,
          amount: offer.amount,
          lang,
          terms: true,revision:offer.revision,
          whatsapp,
        }),
      });
      const body = (await response.json()) as { url?: string; error?: string };
      if (
        !response.ok ||
        typeof body.url !== "string" ||
        new URL(body.url).origin !== "https://checkout.stripe.com"
      ) {
        if (body.error === "start_again")
          attempt.current.key = crypto.randomUUID();
        throw Error(body.error);
      }
      navigate("/checkout",{state:{studioPayment:{sku:offer.sku,assisted:offer.assisted,name:localizedName || offer.name,amount:offer.amount,formats:offer.formats,url:body.url}}});
      setBusy(false);
    } catch (e) {
      setError(
        e instanceof Error && e.message === "fields"
          ? en
            ? "Check the fields and their formats."
            : "Verifică datele și formatele introduse."
          : en
            ? "Checkout could not start. Refresh the offer and try again."
            : "Plata nu a putut fi inițiată. Actualizează oferta și reîncearcă.",
      );
      setBusy(false);
    }
  }
  return (
    <form id={"purchase-" + item}
      onSubmit={purchase}
      className="my-4 grid max-w-xl gap-3 rounded-xl border border-brand/30 bg-background p-4 text-foreground"
    >
      <h3 className="font-semibold">
        {localizedName ?? (generator ? generator[lang] : offer.name)}
      </h3>
      <p className="text-sm">
        {offer.assisted
          ? en
            ? "Pay without an account. Our team prepares the files from your brief and emails you when they are ready."
            : "Plătești fără cont. Echipa pregătește fișierele conform brief-ului și îți trimite e-mail când sunt gata."
          : en
            ? "You can order without an account. Once payment is confirmed, use the private link in your email to download the files."
            : "Poți comanda și fără cont. După confirmarea plății, deschide linkul privat primit prin e-mail ca să descarci fișierele."}{" "}
        <strong>{offer.formats.join(" · ").toUpperCase()}</strong>
      </p>
      {offer.assisted && (preparedBrief && preparedBrief.length <= 2000 ? (
        <input type="hidden" name="brief" value={preparedBrief} />
      ) : (
        <label className="grid gap-1">
          {en ? "Your brief" : "Brief-ul tău"}
          <textarea
            required
            name="brief"
            maxLength={2000}
            rows={3}
            className="rounded border bg-background p-2"
          />
        </label>
      ))}
      {!externalEditor && !cardFields && isStudioExport(item) && <label className="grid gap-1 text-sm">
        {en ? "Start with an example" : "Pornește de la un exemplu"}
        <select className="min-h-11 rounded border bg-background px-3" defaultValue="" onChange={event => {
          const select = event.currentTarget;
          const preset = exportPresets(item, en)[Number(select.value)];
          for (const [key, value] of Object.entries(preset.fields)) {
            const field = select.form?.elements.namedItem(key);
            if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.value = value;
          }
          select.value = "";
        }}>
          <option value="" disabled>{en ? "Choose a starting point" : "Alege un punct de pornire"}</option>
          {exportPresets(item, en).map((preset, index) => <option key={index} value={index}>{preset.label}</option>)}
        </select>
      </label>}
      {!externalEditor && !cardFields && generator?.fields.map(([id, ro, english]) => (
        <label key={id} className="grid gap-1 text-sm">
          {en ? english : ro}
          {id === "lines" ? (
            <textarea
              required
              name={id}
              maxLength={4000}
              rows={4}
              className="rounded border bg-background p-2"
            />
          ) : (
            <input
              type={
                id === "color"
                  ? "color"
                  : id === "date"
                    ? "date"
                    : id === "email"
                      ? "email"
                      : id === "phone"
                        ? "tel"
                        : "text"
              }
              required
              name={id}
              maxLength={100}
              className="rounded border bg-background p-2"
            />
          )}
        </label>
      ))}
      {offer.whatsapp && (
        <div>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={sendWhatsApp}
              onChange={(e) => setSendWhatsApp(e.target.checked)}
            />
            {en
              ? "Also send order updates and the private download link to my WhatsApp number."
              : "Doresc să primesc actualizările comenzii și linkul privat de descărcare și la numărul meu WhatsApp."}
          </label>
          {sendWhatsApp && (
            <label className="grid gap-1">
              {en
                ? "WhatsApp number with country code"
                : "Număr WhatsApp cu prefix internațional"}
              <input
                name="whatsapp"
                required
                type="tel"
                placeholder="+407…"
                pattern="\+[1-9][0-9]{7,14}"
                className="rounded border bg-background p-2"
              />
            </label>
          )}
        </div>
      )}
      {offer.terms && (
        <details>
          <summary>{en ? "Product licence" : "Licența produsului"}</summary>
          <p className="whitespace-pre-wrap text-sm">{offer.terms}</p>
        </details>
      )}
      <label className="flex items-start gap-2 text-sm">
        <input required type="checkbox" className="mt-1" />
        <span>
          {en
            ? "I have reviewed the order and request digital delivery after payment."
            : "Am verificat comanda și solicit livrarea digitală după plată."}
        </span>
      </label>
      <button
        disabled={busy}
        className="rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground"
      >
        {busy
          ? en
            ? "Opening checkout…"
            : "Se deschide plata…"
          : (en ? "Pay by card · " : "Plătește cu cardul · ") + price}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
