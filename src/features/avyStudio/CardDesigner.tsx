import { useMemo, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import BrandKit from "./BrandKit";
import { cardContactQr } from "@/shared/digitalExportFiles";
import { configuredCardDesign, cardGeometry, cardTextLines, cardOrnament, cardSizes, cardTemplates } from "@/shared/cardTemplates";
import { studioExports } from "@/shared/digitalExports";
import { exportGuides } from "./exportGuides";

export type CardFields = Record<string, string>;
export default function CardDesigner({ fields, onChange, lang, mode }: {
  fields: CardFields;
  onChange: (fields: CardFields) => void;
  lang: "ro" | "en";
  mode: "print" | "smart";
}) {
  const ro = lang === "ro";
  const { user, isStaff } = useAuth();
  const design = configuredCardDesign(fields);
  const example = exportGuides["carte-de-vizita"].example(!ro);
  const geometry = cardGeometry(fields);
  const { w, h, stacked, qrX, qrY, qrSize } = geometry;
  const [reverse, setReverse] = useState(false);
  const [scene, setScene] = useState(true);
  const proof = Object.fromEntries(Object.keys(example).map(key => [key, fields[key] || example[key]]));
  const { name, company, phone, email } = proof;
  const qr = useMemo(() => cardContactQr({ name, company, phone, email }), [name, company, phone, email]);
  const change = (key: string, value: string) => onChange({ ...fields, [key]: value });
  return (
    <section id="card-designer" aria-labelledby="card-design-heading" className="my-8 scroll-mt-24 rounded-2xl border bg-card p-4 sm:p-8">
      <h2 id="card-design-heading" className="font-display text-3xl font-bold">{mode === "smart" ? (ro ? "Configurează profilul Smart Card" : "Set up your smart card profile") : (ro ? "Configurează cartea de vizită" : "Design your business card")}</h2>
      <div className="mt-5 grid items-start gap-6 lg:grid-cols-2">
        <figure className="min-w-0">
          <div className="relative isolate overflow-hidden rounded-xl bg-muted p-5 sm:p-8">
            {scene && <img className="absolute inset-0 -z-10 h-full w-full object-cover brightness-50" src="/images/avy-studio/atelier.webp" loading="lazy" width={1200} height={630} alt=""/>}
            {mode === "smart" ? <div className="mx-auto max-w-xs rounded-[2rem] border-4 p-6 text-center shadow-xl [overflow-wrap:anywhere]" style={{ backgroundColor: design.background, color: design.ink, borderColor: design.accent, fontFamily: design.serif ? "Georgia, serif" : undefined }}>
              <p className="text-sm">{ro ? "Profil de contact" : "Contact profile"}</p>
              <p className="mt-4 text-2xl font-bold">{name}</p>
              <p>{company}</p>
              <svg role="img" aria-label={ro ? "Cod QR pentru contact" : "Contact QR code"} viewBox={`-4 -4 ${qr.modules + 8} ${qr.modules + 8}`} shapeRendering="crispEdges" className="mx-auto my-4 w-36 bg-white">
                <path d={qr.dots} fill="black" />
              </svg>
              <p className="text-sm">{email}</p>
              <p className="text-sm">{phone}</p>
            </div> : <svg role="img" aria-label={(ro ? "Simulare de tipar · " : "Print preview · ") + design[lang]} viewBox={`0 0 ${w} ${h}`} className={"mx-auto block w-full rounded-sm shadow-xl " + (stacked ? "max-w-64" : "")}>
              <rect width={w} height={h} fill={design.background}/>
              <svg width={w} height={h} viewBox="0 0 900 500" preserveAspectRatio="none">
                <path d={cardOrnament(design)} stroke={design.accent} strokeWidth="4" fill="none"/>
              </svg>
              {reverse ? <>
                <text x={w / 2} y={h / 2} textAnchor="middle" fill={design.ink} fontFamily={design.serif ? "Georgia,serif" : "sans-serif"} fontSize={54} textLength={proof.company.length * 38 > w - 96 ? w - 96 : undefined} lengthAdjust="spacingAndGlyphs">{proof.company}</text>
                <path d={`M${w*.4} ${h*.58}h${w*.2}`} stroke={design.accent} strokeWidth={5}/>
              </> : <><g fill={design.ink} fontFamily={design.serif ? "Georgia,serif" : "sans-serif"}>
                {cardTextLines(proof, geometry).map(line => <text key={line.field} x={44} y={line.y} fontSize={line.size} textLength={line.fit} lengthAdjust="spacingAndGlyphs">{line.value}</text>)}
              </g>
              <svg x={qrX} y={qrY} width={qrSize} height={qrSize} viewBox={`-4 -4 ${qr.modules + 8} ${qr.modules + 8}`} shapeRendering="crispEdges">
                <rect x="-4" y="-4" width={qr.modules + 8} height={qr.modules + 8} fill="white"/>
                <path d={qr.dots}/>
              </svg></>}
            </svg>}
          </div>
          {mode === "print" && <button type="button" className="mr-2 mt-2 min-h-11 rounded-lg border px-3 text-sm" aria-pressed={reverse} onClick={() => setReverse(!reverse)}>
            {ro ? "Verso" : "Reverse side"}
          </button>}
          <button type="button" className="mt-2 min-h-11 rounded-lg border px-3 text-sm" aria-pressed={scene} onClick={() => setScene(!scene)}>
            {ro ? "Fundal de atelier" : "Studio backdrop"}
          </button>
          <figcaption className="mt-2 text-sm text-muted-foreground">
            {mode === "print" && <>{w / 10} × {h / 10} mm{geometry.bleed > 0 ? (ro ? " · 3 mm pentru tăiere" : " · 3 mm bleed") : ""} · </>}
            {ro ? "Codul QR conține datele afișate în previzualizare. Câmpurile goale afișează date demonstrative." : "The QR code contains the data shown in the preview. Empty fields display sample data."}
          </figcaption>
        </figure>
        <div className="grid gap-3">
          <fieldset>
            <legend className="mb-2 font-medium">{ro ? "Șablon grafic" : "Card template"}</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {cardTemplates.map(item => <button type="button" key={item.id} aria-pressed={design.id === item.id}
                className="flex min-h-11 items-center gap-2 rounded-lg border px-2 py-1 text-start text-xs aria-pressed:border-primary aria-pressed:ring-1 aria-pressed:ring-primary"
                onClick={() => {
                  const next: CardFields = { ...fields, template: item.id };
                  delete next.accent;
                  onChange(next);
                }}>
                <span aria-hidden className="size-4 shrink-0 rounded-full border" style={{ backgroundColor: item.background, borderColor: item.accent }}/>
                {item[lang]}
              </button>)}
            </div>
          </fieldset>
          {mode === "print" && <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1">{ro ? "Dimensiune finită" : "Trim size"}
              <select className="min-h-11 rounded-lg border bg-background px-2" value={fields.size} onChange={event => change("size", event.target.value)}>
                {Object.entries(cardSizes).map(([id, [width, height]]) => <option key={id} value={id}>{width} × {height} mm</option>)}
              </select>
            </label>
            <label className="grid gap-1">{ro ? "Orientare" : "Orientation"}
              <select disabled={fields.size === "square"} className="min-h-11 rounded-lg border bg-background px-2" value={fields.orientation} onChange={event => change("orientation", event.target.value)}>
                <option value="landscape">{ro ? "Orizontală" : "Landscape"}</option><option value="portrait">{ro ? "Verticală" : "Portrait"}</option>
              </select>
            </label>
          </div>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={fields.bleed === "3"} onChange={event => change("bleed", event.target.checked ? "3" : "0")}/>
            {ro ? "Adaugă 3 mm pe fiecare latură pentru tăiere" : "Add 3 mm of bleed on each edge"}
          </label>
          </>}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1">{ro ? "Culoare de accent" : "Accent colour"}
              <input type="color" className="h-11 w-full rounded-lg border bg-background p-1" value={design.accent} onChange={event => change("accent", event.target.value)}/>
            </label>
            <label className="grid gap-1">{ro ? "Font" : "Typeface"}
              <select className="min-h-11 rounded-lg border bg-background px-2" value={fields.font ?? "auto"} onChange={event => change("font", event.target.value)}>
                <option value="auto">{ro ? "Din șablon" : "Template default"}</option><option value="serif">Georgia</option><option value="sans">Sans serif</option>
              </select>
            </label>
          </div>
          {user && !isStaff && import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY?.startsWith("sb_publishable_") &&
            <BrandKit key={user.id} owner={user.id} ro={ro} nameLimit={100} onApply={(company, accent) => onChange({ ...fields, company, accent })}/>}
          {studioExports["carte-de-vizita"].fields.map(([key, romanian, english]) =>
            <label key={key} className="grid gap-1 text-sm">{ro ? romanian : english}
              <input className="min-h-11 min-w-0 rounded-lg border bg-background px-3 text-base" value={fields[key] ?? ""}
                autoComplete={({ name: "name", company: "organization", email: "email", phone: "tel" })[key]}
                type={key === "email" ? "email" : key === "phone" ? "tel" : "text"} maxLength={key === "phone" ? 30 : 100}
                placeholder={example[key]} onChange={event => change(key, event.target.value)} />
            </label>)}
        </div>
      </div>
    </section>
  );
}
