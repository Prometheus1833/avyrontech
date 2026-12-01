import { exportPresets } from "./exportPresets";
import { useFreeExport } from "./freeExportContext";
import { useState } from "react";
import { Download } from "lucide-react";
import { studioExports, type StudioExportKey } from "@/shared/digitalExports";
import { exportGuides } from "./exportGuides";

export default function ExportExample({
  item,
  lang, cardOptions,
}: {
  item: StudioExportKey;
  cardOptions?: Record<string, string>;
  lang: "ro" | "en";
}) {
  const exportFile = useFreeExport();
  const [failed, setFailed] = useState(false);
  const en = lang === "en";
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
    <section id="export-sample" className="scroll-mt-24 mt-7 max-w-2xl rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:p-8">
      <img
        src={"/images/avy-studio/examples/" + item + "-" + lang + ".jpg"}
        width="1200"
        height="630"
        alt={(en ? "Sample of " : "Exemplu de ") + studioExports[item][lang]}
        className="mb-5 aspect-[40/21] w-full rounded-lg object-cover"
      />
      <h2 className="font-display text-2xl font-bold">
        {en ? "Try a sample" : "Încearcă un exemplu"}
      </h2>
      <p className="mt-3 leading-relaxed">{exportGuides[item][lang]}</p>
      {presets.length > 1 && <label className="mt-4 grid max-w-sm gap-1">{en ? "Sample project" : "Proiect demonstrativ"}
        <select value={selected} onChange={event => setSelected(Number(event.target.value))} className="min-h-11 rounded-lg border bg-background px-3">
          {presets.map((preset, index) => <option key={index} value={index}>{preset.label}</option>)}
        </select>
      </label>}
      <div className="mt-5 flex flex-wrap gap-3">
        {studioExports[item].formats.map((format) => (
          <button
            type="button"
            key={format}
            onClick={() => void download(format)}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border bg-background px-4 font-medium hover:border-primary focus-visible:ring-2"
          >
            <Download size={16} aria-hidden="true" />
            {format === "back.svg" ? (en ? "Print reverse (SVG)" : "Verso pentru tipar (SVG)") : (en ? "Sample " : "Exemplu ") + format.toUpperCase()}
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
    </section>
  );
}
