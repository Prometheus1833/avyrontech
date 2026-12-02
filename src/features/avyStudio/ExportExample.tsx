import { exportPresets } from "./exportPresets";
import { useFreeExport } from "./freeExportContext";
import { useState } from "react";
import { ChevronDown, Download } from "lucide-react";
import { studioExports, type StudioExportKey } from "@/shared/digitalExports";
import { exportGuides } from "./exportGuides";

const exampleCopy = {
  "logo-profesional": ["Vezi un exemplu de logo vectorial", "See an example vector logo", "Descarcă logo-ul vectorial", "Download the vector logo"],
  "carte-de-vizita": ["Încearcă o carte de vizită cu cod QR", "Try a business card with a QR code", "Descarcă datele de contact", "Download the example contact"],
  "meniu-digital": ["Vezi cum arată un meniu pe telefon", "See how a menu looks on a phone", "Descarcă meniul pentru browser", "Download the browser menu"],
  "studio-produse": ["Răsfoiește un catalog de produse", "Browse an example product catalogue", "Descarcă pagina de catalog", "Download the catalogue page"],
  "identitate-documentara": ["Vezi o semnătură de e-mail gata de folosit", "See an email signature ready to use", "Descarcă semnătura pentru e-mail", "Download the email signature"],
  "evenimente-digitale": ["Încearcă o invitație în calendar", "Try an invitation in your calendar", "Descarcă invitația pentru calendar", "Download the calendar invitation"],
} satisfies Record<StudioExportKey, readonly [string, string, string, string]>;

const downloadNames: Partial<Record<StudioExportKey, Record<string, readonly [string, string]>>> = {
  "carte-de-vizita": {
    svg: ["Descarcă fața pentru tipar", "Download the front for print"],
    "back.svg": ["Descarcă versoul pentru tipar", "Download the back for print"],
    html: ["Descarcă profilul pentru browser", "Download the browser profile"],
  },
  "meniu-digital": { txt: ["Descarcă textul pentru mesaj", "Download the menu as text"] },
  "studio-produse": {
    csv: ["Descarcă lista pentru Excel", "Download the spreadsheet list"],
    json: ["Descarcă datele pentru import", "Download the data for import"],
  },
  "evenimente-digitale": { txt: ["Descarcă textul invitației", "Download the invitation text"] },
  "identitate-documentara": { txt: ["Descarcă semnătura ca text", "Download the signature as text"] },
};

export default function ExportExample({
  item,
  lang, cardOptions, cardMode,
}: {
  item: StudioExportKey;
  cardMode?: "print" | "smart";
  cardOptions?: Record<string, string>;
  lang: "ro" | "en";
}) {
  const exportFile = useFreeExport();
  const [failed, setFailed] = useState(false);
  const en = lang === "en";
  const copy = exampleCopy[item];
  const smart = item === "carte-de-vizita" && cardMode === "smart";
  const formats = smart ? ["vcf", "html"] : studioExports[item].formats;
  const presets = exportPresets(item, en);
  const [selected, setSelected] = useState(0);
  async function download(format: string) {
    setFailed(false);
    try {
      const { generateDigitalFile } = await import(
        "@/shared/digitalExportFiles"
      );
      const file = generateDigitalFile(
        item,
        format,
        { ...presets[selected].fields, ...(cardOptions && item === "carte-de-vizita" && cardOptions) },
        "avy-demo-" + item,
        Date.UTC(2026, 0, 1),
        lang,
      );
      exportFile(
        (en ? "sample-" : "exemplu-") + item + "." + format,
        new Blob([file.content], { type: file.type }),
      );
    } catch {
      setFailed(true);
    }
  }
  return (
    <details id="export-sample" className="group my-5 scroll-mt-24 rounded-2xl border border-primary/25 bg-card">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 font-semibold [&::-webkit-details-marker]:hidden">
        {smart ? (en ? "Try a card on your phone" : "Încearcă un card pe telefon") : copy[en ? 1 : 0]} <ChevronDown size={18} aria-hidden="true" className="shrink-0 group-open:rotate-180" />
      </summary>
      <div className="grid items-start gap-5 border-t p-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <img
          src={smart ? "/images/avy-studio/smart-card.webp" : "/images/avy-studio/examples/" + item + "-" + lang + ".jpg"}
          width="1200"
          height="630"
          alt={(en ? "Sample of " : "Exemplu de ") + studioExports[item][lang]}
          loading="lazy" decoding="async"
          className="aspect-[40/21] w-full rounded-lg object-cover"
        />
        <div>
          <p className="leading-relaxed">{smart ? (en ? "Use the example contact to try saving a name and number to your address book." : "Încearcă să adaugi numele și numărul din exemplu în agenda telefonului.") : exportGuides[item][lang]}</p>
          {presets.length > 1 && <label className="mt-4 grid max-w-sm gap-1">{en ? "Choose an example" : "Alege exemplul"}
            <select value={selected} onChange={event => setSelected(Number(event.target.value))} className="min-h-11 rounded-lg border bg-background px-3">
              {presets.map((preset, index) => <option key={index} value={index}>{preset.label}</option>)}
            </select>
          </label>}
          <div className="mt-5 flex flex-wrap gap-3">
            {formats.map((format) => (
              <button
                type="button"
                key={format}
                onClick={() => void download(format)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border bg-background px-4 font-medium hover:border-primary focus-visible:ring-2"
              >
                <Download size={16} aria-hidden="true" />
                {downloadNames[item]?.[format]?.[en ? 1 : 0] ?? copy[en ? 3 : 2]}
              </button>
            ))}
          </div>
          {failed && (
            <p role="alert">
              {en
                ? "Download failed. Please try again."
                : "Descărcarea a eșuat. Încearcă din nou."}
            </p>
          )}
        </div>
      </div>
    </details>
  );
}
