import { studioExports } from "@/shared/digitalExports";
import { exportPresets } from "./exportPresets";

const titles = {
  "meniu-digital": ["Compune meniul", "Compose your menu"],
  "studio-produse": ["Construiește catalogul", "Build your catalogue"],
  "evenimente-digitale": ["Pregătește invitația", "Prepare your invitation"],
  "identitate-documentara": ["Creează semnătura de e-mail", "Create your email signature"],
} as const;

const previewStyle = {
  "meniu-digital": "border-amber-900/25 bg-amber-50 text-stone-900 [&_h3]:font-serif [&_li]:border-amber-900/20",
  "studio-produse": "border-slate-300 bg-slate-50 text-slate-900 [&_li]:border-slate-300",
  "evenimente-digitale": "border-violet-300 bg-violet-50 text-violet-950 [&_time]:font-semibold",
  "identitate-documentara": "border-cyan-800/30 border-l-4 bg-cyan-50 text-slate-900",
} as const;

export default function DigitalDesigner({ item, en, fields, onChange }: {
  item: keyof typeof titles;
  en: boolean;
  fields: Record<string, string>;
  onChange: (value: Record<string, string>) => void;
}) {
  const presets = exportPresets(item, en);
  const selectedPreset = presets.findIndex(preset => Object.entries(preset.fields).every(([key, value]) => fields[key] === value));
  const title = titles[item][en ? 1 : 0];
  const date = new Date((fields.date || "") + "T00:00:00Z");
  const control = "min-h-11 w-full rounded-lg border bg-background px-3 py-2";
  const lines = (fields.lines || "").split(/\r?\n/).filter(line => line.trim());
  return <section id="digital-designer" aria-labelledby="digital-design-title" className="my-8 scroll-mt-24 rounded-2xl border bg-card p-5 sm:p-8">
    <h2 id="digital-design-title" className="font-display text-3xl font-bold">{title}</h2>
    <div className="mt-5 grid items-start gap-6 md:grid-cols-2">
      <div className="grid min-w-0 gap-4">
        <label className="grid gap-1">{en ? "Start from a template" : "Pornește de la un șablon"}
          <select className={control} value={selectedPreset < 0 ? "" : selectedPreset} onChange={event => onChange({...presets[Number(event.target.value)].fields})}>
            <option value="" disabled>{Object.values(fields).some(Boolean) ? (en ? "Custom project" : "Proiect personalizat") : (en ? "Choose a template" : "Alege un șablon")}</option>
            {presets.map((preset, i) => <option key={i} value={i}>{preset.label}</option>)}
          </select>
        </label>
        {studioExports[item].fields.map(([id, ro, english]) => {
          const props = { name: id, form: "purchase-" + item, required: true, className: control, value: fields[id] || "" };
          return <label key={id} className="grid gap-1">{en ? english : ro}
            {id === "lines" ? <textarea {...props} rows={5} maxLength={4000} onChange={e => onChange({...fields, [id]: e.target.value})}/>
              : <input {...props} type={id === "date" ? "date" : id === "email" ? "email" : "text"} maxLength={100} onChange={e => onChange({...fields, [id]: e.target.value})}/>}
          </label>;
        })}
      </div>
      <aside aria-label={en ? "Preview" : "Previzualizare"} className={"min-w-0 rounded-xl border p-5 [overflow-wrap:anywhere] " + previewStyle[item]}>
        <p className="text-sm opacity-80">{en ? "Preview" : "Previzualizare"}</p>
        <h3 className="mt-3 font-display text-2xl font-bold">{fields.name || studioExports[item][en ? "en" : "ro"]}</h3>
        {lines.length > 0 && <ul className="mt-4 divide-y">{lines.map((line, i) => {
          const split = item === "studio-produse" ? line.indexOf("|") : -1;
          return <li key={i} className="flex flex-wrap justify-between gap-x-3 py-2">{split < 0 ? line : <><span>{line.slice(0, split)}</span><strong>{line.slice(split + 1)}</strong></>}</li>;
        })}</ul>}
        {fields.date && <p className="mt-3"><time dateTime={fields.date}>{Number.isNaN(date.getTime()) ? fields.date : date.toLocaleDateString(en ? "en-GB" : "ro-RO", {dateStyle:"long", timeZone:"UTC"})}</time></p>}
        {[fields.location, fields.company, fields.email].filter(Boolean).map((value, i) => <p key={i} className="mt-1">{value}</p>)}
      </aside>
    </div>
  </section>;
}
