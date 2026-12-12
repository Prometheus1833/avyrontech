import MenuSetup from "./MenuSetup";
import MenuPreview from "./MenuPreview";
import { isPrintStyle, offsetLabel, printStyles } from "@/shared/studioDesignOptions";
import { studioExports } from "@/shared/digitalExports";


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
  const title = titles[item][en ? 1 : 0];
  const date = new Date((fields.date || "") + "T00:00:00Z");
  const control = "min-h-11 w-full rounded-lg border bg-background px-3 py-2";
  const separator = item === "studio-produse" ? "|" : " · ";
  const rows = (fields.lines ?? "").split(/\r?\n/).map(line => {
    const split = line.lastIndexOf(separator);
    return split < 0 ? [line, ""] : [line.slice(0, split), line.slice(split + separator.length)];
  });
  const saveRows = (next: string[][]) => onChange({ ...fields, lines: next.map(row => row.join(separator)).join("\n") });
  const priceLabel = en ? "Price" : "Preț";
  const nameLabel = item === "meniu-digital" ? (en ? "Item" : "Poziție") : (en ? "Product" : "Produs");

  const style = isPrintStyle(fields.layout) ? printStyles[fields.layout] : undefined;
  const form = "purchase-" + item;
  return <section id="digital-designer" aria-labelledby="digital-design-title" className="my-8 scroll-mt-24 rounded-2xl border bg-card p-5 sm:p-8">
    <h2 id="digital-design-title" className="font-display text-3xl font-bold">{title}</h2>
    <div className="mt-5 grid items-start gap-4 lg:grid-cols-2">
      <div className="grid min-w-0 gap-4">
        {item === "meniu-digital" && <MenuSetup {...{en,fields,onChange}} />}
        {(item === "meniu-digital" || item === "studio-produse") && <label className="grid gap-1">
          {en ? "Page design" : "Stilul paginii"}
          <select form={form} name="layout" value={fields.layout || ""} className={control} onChange={event => onChange({...fields, layout:event.target.value})}>
            <option value="">{en ? "Classic" : "Clasic"}</option>
            {Object.entries(printStyles).map(([id, choice]) => <option key={id} value={id}>{en ? choice.en : choice.ro}</option>)}
          </select>
        </label>}
        {studioExports[item].fields.map(([id, ro, english]) => {
          const props = { name: id, form: "purchase-" + item, required: true, className: control, value: fields[id] || "" };
          if (id === "lines") return (
            <fieldset key={id} className="grid min-w-0 gap-3">
              <legend className="mb-2 font-semibold">{item === "meniu-digital" ? (en ? "Items and prices" : "Poziții și prețuri") : (en ? "Products and prices" : "Produse și prețuri")}</legend>
              <input type="hidden" name="lines" form={props.form} value={fields.lines || ""} />
              {rows.map(([name, price], index) => (
                <div key={index} className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(5rem,.5fr)] gap-2 border-b pb-2">
                  <label className="grid gap-1 text-sm">{nameLabel} {index + 1}
                    <input form={props.form} className={control} required pattern={".*\\S.*"} maxLength={70} value={name}
                      onChange={event => saveRows(rows.map((row, i) => i === index ? [event.target.value.split(separator).join(" "), price] : row))} />
                  </label>
                  <label className="grid gap-1 text-sm">{priceLabel} {index + 1}
                    <input form={props.form} className={control} required pattern={".*\\S.*"} maxLength={26} value={price}
                      onChange={event => saveRows(rows.map((row, i) => i === index ? [name, event.target.value.split(separator).join(" ")] : row))} />
                  </label>
                  {rows.length > 1 && <div className="flex flex-wrap gap-3 text-sm col-span-2">
                    {index > 0 && <button type="button" className="min-h-11 underline" onClick={() => {
                      const next = [...rows];
                      [next[index - 1], next[index]] = [next[index], next[index - 1]];
                      saveRows(next);
                    }}>{en ? "Move up" : "Mută mai sus"} · {nameLabel} {index + 1}</button>}
                    <button type="button" className="min-h-11 underline" onClick={() => saveRows(rows.filter((_, i) => i !== index))}>
                      {en ? "Remove" : "Elimină"} {index + 1}
                    </button>
                  </div>}
                </div>
              ))}
              <button type="button" disabled={rows.length >= 40} className="min-h-11 justify-self-start rounded-lg border px-3 text-sm font-medium disabled:opacity-50"
                onClick={() => saveRows([...rows, ["", ""]])}>
                {item === "meniu-digital" ? (en ? "Add an item" : "Adaugă o poziție") : (en ? "Add a product" : "Adaugă un produs")}
              </button>
            </fieldset>
          );
          return <label key={id} className="grid gap-1">{item === "meniu-digital" && id === "name" ? (en ? "Menu title" : "Titlul meniului") : en ? english : ro}
            <input {...props} type={id === "date" ? "date" : id === "email" ? "email" : "text"} maxLength={100} onChange={e => onChange({...fields, [id]: e.target.value})}/>
          </label>;

        })}
        {item === "evenimente-digitale" && <fieldset className="grid min-w-0 gap-3">
          <legend className="font-semibold">{en ? "Event schedule" : "Programul evenimentului"}</legend>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={Boolean(fields.minutes)} onChange={event => {
            const next = {...fields};
            if (event.target.checked) {
              next.startTime = "";
              const target = new Date((fields.date || new Date().toISOString().slice(0, 10)) + "T12:00:00");
              next.utcOffset = String(-target.getTimezoneOffset() || 0);
              next.minutes = "60";
            } else {
              delete next.startTime; delete next.utcOffset; delete next.minutes;
            }
            onChange(next);
          }} />{en ? "Set a start time" : "Stabilește o oră de început"}</label>
          {fields.minutes && <>
            <label className="grid gap-1">{en ? "Local start time" : "Ora locală de început"}
              <input type="time" required form={form} name="startTime" className={control} value={fields.startTime || ""} onChange={event => onChange({...fields, startTime:event.target.value})} />
            </label>
            <label className="grid gap-1">{en ? "UTC offset at the venue on that date" : "Fus orar la locul evenimentului, în ziua aleasă"}
              <select form={form} name="utcOffset" className={control} value={fields.utcOffset} onChange={event => onChange({...fields, utcOffset:event.target.value})}>
                {Array.from({ length:105 }, (_, index) => (index - 48) * 15).map(offset => <option key={offset} value={offset}>{offsetLabel(offset)}</option>)}
              </select>
            </label>
            <label className="grid gap-1">{en ? "Duration" : "Durata"}
              <select form={form} name="minutes" className={control} value={fields.minutes} onChange={event => onChange({...fields, minutes:event.target.value})}>
                {[15,30,45,60,90,120,180,240,480].map(minutes => <option key={minutes} value={minutes}>{minutes} min</option>)}
              </select>
            </label>
          </>}
        </fieldset>}
        {item === "meniu-digital" && <a className="inline-flex min-h-11 items-center justify-center rounded-lg border font-semibold lg:hidden" href="#menu-preview">{en?"View in 3D":"Vezi în 3D"}</a>}
      </div>
      {item === "meniu-digital" ? <MenuPreview fields={fields} en={en}/> : <aside style={style && {backgroundColor:style.paper, color:style.ink, fontFamily:style.font, borderColor:style.accent}} aria-label={en ? "Preview" : "Previzualizare"} className={"min-w-0 rounded-xl border p-5 [overflow-wrap:anywhere] " + previewStyle[item]}>
        <p className="text-sm opacity-80">{en ? "Preview" : "Previzualizare"}</p>
        <h3 style={style && {fontFamily:"inherit", color:style.accent}} className="mt-3 font-display text-2xl font-bold">{fields.name || studioExports[item][en ? "en" : "ro"]}</h3>
        {rows.some(([name]) => name.trim()) && <ul className="mt-4 divide-y">{rows.map(([name, price], index) => name.trim() && (
          <li key={index} className="flex flex-wrap justify-between gap-x-3 py-2"><span>{name}</span><strong>{price}</strong></li>
        ))}</ul>}
        {fields.date && <p className="mt-3"><time dateTime={fields.date}>{Number.isNaN(date.getTime()) ? fields.date : date.toLocaleDateString(en ? "en-GB" : "ro-RO", {dateStyle:"long", timeZone:"UTC"})}</time></p>}
        {fields.startTime && <p>{fields.startTime} {offsetLabel(Number(fields.utcOffset))} · {fields.minutes} min</p>}
        {[fields.location, fields.company, fields.email].filter(Boolean).map((value, i) => <p key={i} className="mt-1">{value}</p>)}
      </aside>}
    </div>
  </section>;
}
