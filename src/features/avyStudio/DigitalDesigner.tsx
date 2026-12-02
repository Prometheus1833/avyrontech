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
  const separator = item === "studio-produse" ? "|" : " · ";
  const rows = (fields.lines ?? "").split(/\r?\n/).map(line => {
    const split = line.indexOf(separator);
    return split < 0 ? [line, ""] : [line.slice(0, split), line.slice(split + separator.length)];
  });
  const saveRows = (next: string[][]) => onChange({ ...fields, lines: next.map(row => row.join(separator)).join("\n") });
  const priceLabel = en ? "Price" : "Preț";
  const nameLabel = item === "meniu-digital" ? (en ? "Dish" : "Preparat") : (en ? "Product" : "Produs");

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
          if (id === "lines") return (
            <fieldset key={id} className="grid min-w-0 gap-3">
              <legend className="mb-2 font-semibold">{item === "meniu-digital" ? (en ? "Dishes and prices" : "Preparate și prețuri") : (en ? "Products and prices" : "Produse și prețuri")}</legend>
              <input type="hidden" name="lines" form={props.form} value={fields.lines || ""} />
              {rows.map(([name, price], index) => (
                <div key={index} className="grid min-w-0 gap-2 rounded-xl border p-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                  <label className="grid gap-1 text-sm">{nameLabel} {index + 1}
                    <input form={props.form} className={control} required maxLength={70} value={name}
                      onChange={event => saveRows(rows.map((row, i) => i === index ? [event.target.value.split(separator).join(" "), price] : row))} />
                  </label>
                  <label className="grid gap-1 text-sm">{priceLabel} {index + 1}
                    <input form={props.form} className={control} required maxLength={26} value={price} placeholder="24 RON"
                      onChange={event => saveRows(rows.map((row, i) => i === index ? [name, event.target.value.split(separator).join(" ")] : row))} />
                  </label>
                  {rows.length > 1 && <button type="button" className="min-h-11 justify-self-start underline" onClick={() => saveRows(rows.filter((_, i) => i !== index))}>
                    {en ? "Remove" : "Elimină"} {index + 1}
                  </button>}
                </div>
              ))}
              <button type="button" disabled={rows.length >= 40} className="min-h-11 justify-self-start rounded-lg border px-3 text-sm font-medium disabled:opacity-50"
                onClick={() => saveRows([...rows, ["", ""]])}>
                {item === "meniu-digital" ? (en ? "Add a dish" : "Adaugă un preparat") : (en ? "Add a product" : "Adaugă un produs")}
              </button>
            </fieldset>
          );
          return <label key={id} className="grid gap-1">{en ? english : ro}
            <input {...props} type={id === "date" ? "date" : id === "email" ? "email" : "text"} maxLength={100} onChange={e => onChange({...fields, [id]: e.target.value})}/>
          </label>;

        })}
      </div>
      <aside aria-label={en ? "Preview" : "Previzualizare"} className={"min-w-0 rounded-xl border p-5 [overflow-wrap:anywhere] " + previewStyle[item]}>
        <p className="text-sm opacity-80">{en ? "Preview" : "Previzualizare"}</p>
        <h3 className="mt-3 font-display text-2xl font-bold">{fields.name || studioExports[item][en ? "en" : "ro"]}</h3>
        {rows.some(([name]) => name.trim()) && <ul className="mt-4 divide-y">{rows.map(([name, price], index) => name.trim() && (
          <li key={index} className="flex flex-wrap justify-between gap-x-3 py-2"><span>{name}</span><strong>{price}</strong></li>
        ))}</ul>}
        {fields.date && <p className="mt-3"><time dateTime={fields.date}>{Number.isNaN(date.getTime()) ? fields.date : date.toLocaleDateString(en ? "en-GB" : "ro-RO", {dateStyle:"long", timeZone:"UTC"})}</time></p>}
        {[fields.location, fields.company, fields.email].filter(Boolean).map((value, i) => <p key={i} className="mt-1">{value}</p>)}
      </aside>
    </div>
  </section>;
}
