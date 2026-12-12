import { isMenuFormat, menuFormats } from "@/shared/menuFormats";
import { blankStudioContact } from "@/shared/studioQuoteServices";
import { useRef, useState } from "react";

import { StudioContactForm, StudioReceipt } from "./StudioContactForm";
import {
  production,
  printOptions,
  isPrintEnquiryService,
  parsePrintRequest,
  printRequestSummary,
  type PrintRequest,
  type PrintService,
} from "@/shared/studioPrintRequest";
import type { ContactReceipt } from "@/lib/publicFormRequest";
import { cardGeometry } from "@/shared/cardTemplates";
import { minimumPrintRun } from "@/shared/studioPrintBriefs";

export default function ProductionEnquiry({
  item,
  en,
  cardFields, menuFormat,
}: {
  item: string;
  en: boolean;
  cardFields?: Record<string, string>;
  menuFormat?: string;
}) {
  return isPrintEnquiryService(item) ? (
    <PrintEnquiry key={item} item={item} en={en} cardFields={cardFields} menuFormat={menuFormat} />
  ) : null;
}

function PrintEnquiry({
  item,
  en,
  cardFields, menuFormat,
}: {
  item: PrintService;
  en: boolean;
  cardFields?: Record<string, string>;
  menuFormat?: string;
}) {
  const [quantity, setQuantity] = useState(String(minimumPrintRun(item) ?? 1));
  const [destination, setDestination] = useState("");
  const [preferences, setPreferences] = useState<Record<string, string>>({});
  const [details, setDetails] = useState("");
  const notes = production[item];
  const title = notes[en ? 1 : 0];
  const minimum = minimumPrintRun(item) ?? 1;
  const valid =
    /^\d+$/.test(quantity) &&
    Number.isSafeInteger(Number(quantity)) &&
    Number(quantity) >= minimum &&
    Number(quantity) <= 100000;
  const card =
    item === "carte-de-vizita" && cardFields ? cardGeometry(cardFields) : null;
  const display = item === "meniu-digital" ? (isMenuFormat(menuFormat) ? menuFormat : "sheet") : undefined;
  const menu = display && menuFormats[display];
  const format = menu ? menu[2] + " × " + menu[3] + " mm" : card ? card.w / 10 + " × " + card.h / 10 + " mm" : "";
  const cardNote =
    card &&
    (en
      ? "Your trim size is " +
        format +
        ". Allow 3 mm bleed on each edge and keep text 5 mm inside the trim. We will confirm stock, size and delivery in your quote."
      : "Formatul ales este " +
        format +
        ". Lasă 3 mm pentru tăiere pe fiecare latură și păstrează textul la 5 mm de marginea finită. Îți confirmăm cartonul, formatul și livrarea în ofertă.");
  const [reviewed, setReview] = useState<PrintRequest>();
  const review = reviewed?.format === format ? reviewed : undefined;
  const [contact, setContact] = useState(blankStudioContact);
  const [receipt, setReceipt] = useState<ContactReceipt>();
  const requestId = useRef("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const input = "mt-1 min-h-11 w-full rounded border bg-background p-2";
  return (
    <section
      data-studio-delivery="enquiry"
      className="my-5 max-w-2xl rounded-xl border bg-card p-5"
    >
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      <p className="my-2">{menu ? menu[en ? 1 : 0] + " · " + format : cardNote || notes[en ? 3 : 2]}</p>
      {minimumPrintRun(item) && (
        <p>
          {en ? "Enquiries from " : "Cereri de ofertă de la "}
          {minimum}
          {en ? " copies per design." : " de exemplare pe model."}
        </p>
      )}
      <p className="my-2 text-sm">
        {en
          ? "The quote confirms the print run and delivery window after proof approval."
          : "Oferta confirmă tirajul și termenul de livrare de la aprobarea probei."}
      </p>
      <details className="my-4 max-w-2xl rounded-xl border bg-card px-5">
        <summary className="cursor-pointer py-4 font-semibold">
          {en ? "Request a quote" : "Solicită o ofertă"}
        </summary>

        {receipt ? (
          <StudioReceipt receipt={receipt} ro={!en} />
        ) : review ? (
          <>
            <p className="my-3 whitespace-pre-line">
              {printRequestSummary(item, review, en)}
            </p>
            <StudioContactForm
              lang={en ? "en" : "ro"}
              product={"studio-print-" + item}
              summary={printRequestSummary(item, review, en)}
              config={review}
              contact={contact}
              setContact={setContact}
              requestId={requestId.current}
              headingRef={headingRef}
              onEdit={() => setReview(undefined)}
              onSaved={setReceipt}
            />
          </>
        ) : (
          <form
            className="my-4 grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const config = parsePrintRequest(item, {
                quantity: Number(quantity),
                destination,
                details,
                format,
                preferences: display ? {...preferences,display} : preferences,
              });
              if (!config) return;
              if (!requestId.current) requestId.current = crypto.randomUUID();
              setReview(config);
              requestAnimationFrame(() => headingRef.current?.focus());
            }}
          >
            <label>
              {en ? "Planned quantity" : "Tiraj estimat"}
              <input
                type="number"
                min={minimum}
                max={100000}
                step={1}
                inputMode="numeric"
                aria-invalid={!valid}
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                className={input}
              />
            </label>
            {!valid && (
              <p role="status">
                {en
                  ? "Enter a whole number between "
                  : "Introdu un număr întreg între "}
                {minimum}
                {en ? " and " : " și "}100000.
              </p>
            )}
            {printOptions[item].filter(field=>!display || field.key !== "display").map((field) => (
              <label key={field.key}>
                {field.label[en ? 1 : 0]}
                <select
                  className={input}
                  value={preferences[field.key] || ""}
                  onChange={(event) => {
                    const next = { ...preferences };
                    if (event.target.value)
                      next[field.key] = event.target.value;
                    else delete next[field.key];
                    setPreferences(next);
                  }}
                >
                  <option value="">
                    {en
                      ? "Recommend an option in the quote"
                      : "Cere o recomandare în ofertă"}
                  </option>
                  {Object.entries(field.values).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label[en ? 1 : 0]}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              {en ? "Town and postcode" : "Localitate și cod poștal"}
              <input
                required
                minLength={2}
                pattern={".*\\S.*\\S.*"}
                maxLength={120}
                value={destination}
                onChange={(event) => setDestination(event.target.value)}
                className={input}
              />
            </label>
            <label>
              {en
                ? "Material, dimensions and deadline"
                : "Material, dimensiuni și termen"}
              <textarea
                maxLength={600}
                rows={2}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                className={input}
              />
            </label>
            <button
              className="min-h-11 justify-self-start rounded-lg bg-primary px-4 font-semibold text-primary-foreground"
              disabled={!valid}
            >
              {en ? "Review print request" : "Verifică cererea de tipar"}
            </button>
          </form>
        )}
      </details>
    </section>
  );
}
