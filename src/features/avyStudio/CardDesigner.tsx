import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { useAuth } from "@/hooks/useAuth";
import CardBackground from "./CardBackground";
import BrandKit from "./BrandKit";
import { cardContactQr } from "@/shared/digitalExportFiles";
import { configuredCardDesign, validCardLink, cardGeometry, cardTextLines, cardOrnament, cardSizes, cardTemplates } from "@/shared/cardTemplates";
import { studioExports } from "@/shared/digitalExports";


export type CardFields = Record<string, string>;
export default function CardDesigner({ fields, onChange, lang, mode }: {
  fields: CardFields;
  onChange: Dispatch<SetStateAction<CardFields>>;
  lang: "ro" | "en";
  mode: "print" | "smart";
}) {
  const ro = lang === "ro";
  const { user, isStaff } = useAuth();
  const design = configuredCardDesign(fields);
  const geometry = cardGeometry(fields);
  const { w, h, stacked, qrX, qrY, qrSize } = geometry;
  const [reverse, setReverse] = useState(false);
  const [scene, setScene] = useState(true);
  const { name = "", company = "", phone = "", email = "" } = fields;
  const print = mode === "print";
  const qrEnabled = !print || fields.qrMode !== "off";
  const url = print ? fields.qrUrl || "" : "";
  const invalidUrl = Boolean(url && !validCardLink(url));
  const qr = useMemo(() => qrEnabled && !invalidUrl && (url || (name.trim() && (phone.trim() || email.trim())))
    ? cardContactQr({ name, company, phone, email, qrMode: "on", qrUrl: url }) : null,
    [qrEnabled, invalidUrl, url, name, company, phone, email]);
  const change = (key: string, value: string) => onChange({ ...fields, [key]: value });
  return (
    <section id="card-designer" aria-labelledby="card-design-heading" className="my-5 scroll-mt-24 rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id="card-design-heading" className="font-display text-3xl font-bold">{mode === "smart" ? (ro ? "Configurează profilul Smart Card" : "Set up your smart card profile") : (ro ? "Configurează cartea de vizită" : "Design your business card")}</h2>
      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-6">
        <div className="grid min-w-0 gap-3">
        <figure id="card-preview" tabIndex={-1} className="min-w-0 scroll-mt-24">
          <div className="relative isolate overflow-hidden rounded-xl bg-muted p-4 sm:p-6">
            {scene && <img className="absolute inset-0 -z-10 h-full w-full object-cover brightness-50" src="/images/avy-studio/atelier.webp" loading="lazy" width={1200} height={630} alt=""/>}
            {mode === "smart" ? <div className="mx-auto max-w-xs rounded-[2rem] border-4 p-6 text-center shadow-xl [overflow-wrap:anywhere]" style={{ backgroundColor: design.background, color: design.ink, borderColor: design.accent, fontFamily: design.serif ? "Georgia, serif" : undefined }}>
              <p className="text-sm">{ro ? "Profil de contact" : "Contact profile"}</p>
              <p className="mt-4 text-2xl font-bold">{name}</p>
              <p>{company}</p>
              {qr && <svg role="img" aria-label={ro ? "Cod QR pentru contact" : "Contact QR code"} viewBox={`-4 -4 ${qr.modules + 8} ${qr.modules + 8}`} shapeRendering="crispEdges" className="mx-auto my-4 w-36 bg-white">
                <path d={qr.dots} fill="black" />
              </svg>}
              <p className="text-sm">{email}</p>
              <p className="text-sm">{phone}</p>
            </div> : <svg role="img" aria-label={(ro ? "Simulare de tipar · " : "Print preview · ") + design[lang]} viewBox={`0 0 ${w} ${h}`} className={"mx-auto block w-full rounded-sm shadow-xl " + (stacked ? "max-w-64" : "")}>
              <rect width={w} height={h} fill={design.background}/>
              {fields.artwork && <image href={fields.artwork} width={w} height={h} preserveAspectRatio="xMidYMid slice" opacity=".42" />}
              <svg width={w} height={h} viewBox="0 0 900 500" preserveAspectRatio="none">
                <path d={cardOrnament(design)} stroke={design.accent} strokeWidth="4" fill="none"/>
              </svg>
              {reverse ? <>
                <text x={w / 2} y={h / 2} textAnchor="middle" fill={design.ink} fontFamily={design.serif ? "Georgia,serif" : "sans-serif"} fontSize={54} textLength={company.length * 38 > w - 96 ? w - 96 : undefined} lengthAdjust="spacingAndGlyphs">{company || (ro ? "Compania ta" : "Your company")}</text>
                <path d={`M${w*.4} ${h*.58}h${w*.2}`} stroke={design.accent} strokeWidth={5}/>
              </> : <><g fill={design.ink} fontFamily={design.serif ? "Georgia,serif" : "sans-serif"}>
                {cardTextLines({ ...fields, name: name || (ro ? "Numele tău" : "Your name"), company: company || (ro ? "Compania ta" : "Your company") }, geometry).map(line => <text key={line.field} x={44} y={line.y} fontSize={line.size} textLength={line.fit} lengthAdjust="spacingAndGlyphs">{line.value}</text>)}
              </g>
              {qr && <svg x={qrX} y={qrY} width={qrSize} height={qrSize} viewBox={`-4 -4 ${qr.modules + 8} ${qr.modules + 8}`} shapeRendering="crispEdges">
                <rect x="-4" y="-4" width={qr.modules + 8} height={qr.modules + 8} fill="white"/>
                <path d={qr.dots}/>
              </svg>}</>}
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
            {print ? (reverse ? (ro ? "Verso" : "Reverse") : (ro ? "Față" : "Front")) : ro ? "Adaugă numele și un telefon sau e-mail pentru codul QR. Îl poți scana ca să verifici contactul." : "Add your name and a phone number or email to create the QR code. Scan it to check the contact."}
          </figcaption>
        </figure>
          <fieldset className="grid min-w-0 gap-2 rounded-xl border p-3 sm:grid-cols-2">
            <legend className="px-1 font-semibold">{ro ? "Date de contact" : "Contact details"}</legend>
          {studioExports["carte-de-vizita"].fields.map(([key, romanian, english]) =>
            <label key={key} className="grid gap-1 text-sm">{ro ? romanian : english}
              <input className="min-h-11 min-w-0 rounded-lg border bg-background px-3 text-base" value={fields[key] ?? ""}
                autoComplete={({ name: "name", company: "organization", email: "email", phone: "tel" })[key]}
                type={key === "email" ? "email" : key === "phone" ? "tel" : "text"} maxLength={key === "phone" ? 30 : 100}
                onChange={event => change(key, event.target.value)} />
            </label>)}
          </fieldset>

        </div>
        <div className="grid min-w-0 gap-3">
          <fieldset className="grid min-w-0 gap-3 rounded-xl border bg-gradient-to-br from-muted/40 to-card p-3">
            <legend className="px-1 font-semibold">{ro ? "Design și format" : "Design and format"}</legend>
          <label className="grid gap-1 font-medium">{ro ? "Șablon grafic" : "Card template"}
            <select className="min-h-11 min-w-0 rounded-lg border bg-background px-3 text-base" value={design.id} onChange={event => {
              const next: CardFields = { ...fields, template: event.target.value };
              delete next.accent;
              onChange(next);
            }}>
              {cardTemplates.map(item => <option key={item.id} value={item.id}>{item[lang]}</option>)}
            </select>
          </label>
          {print && <CardBackground ro={ro} applied={Boolean(fields.artwork)} onApply={artwork => onChange(current => ({ ...current, artwork }))} />}
          {mode === "print" && <>
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1">{ro ? "Dimensiune finită" : "Trim size"}
              <select className="min-h-11 min-w-0 rounded-lg border bg-background px-2 text-base" value={fields.size} onChange={event => change("size", event.target.value)}>
                {Object.entries(cardSizes).map(([id, [width, height]]) => <option key={id} value={id}>{width} × {height} mm</option>)}
              </select>
            </label>
            <label className="grid gap-1">{ro ? "Orientare" : "Orientation"}
              <select disabled={fields.size === "square"} className="min-h-11 min-w-0 rounded-lg border bg-background px-2 text-base" value={fields.orientation} onChange={event => change("orientation", event.target.value)}>
                <option value="landscape">{ro ? "Orizontală" : "Landscape"}</option><option value="portrait">{ro ? "Verticală" : "Portrait"}</option>
              </select>
            </label>
          </div>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={fields.bleed === "3"} onChange={event => change("bleed", event.target.checked ? "3" : "0")}/>
            {ro ? "Adaugă 3 mm pe fiecare latură pentru tăiere" : "Add 3 mm of bleed on each edge"}
          </label>
          </>}
          <div className="grid grid-cols-2 gap-2">
            <label className="grid gap-1">{ro ? "Culoare de accent" : "Accent colour"}
              <input type="color" className="h-11 w-full rounded-lg border bg-background p-1" value={design.accent} onChange={event => change("accent", event.target.value)}/>
            </label>
            <label className="grid gap-1">{ro ? "Font" : "Typeface"}
              <select className="min-h-11 min-w-0 rounded-lg border bg-background px-2 text-base" value={fields.font ?? "auto"} onChange={event => change("font", event.target.value)}>
                <option value="auto">{ro ? "Din șablon" : "Template default"}</option><option value="serif">Georgia</option><option value="sans">Sans serif</option>
              </select>
            </label>
          </div>
          </fieldset>
          {print && <fieldset className="min-w-0 rounded-xl border px-3">
            <legend className="sr-only">{ro ? "Cod QR" : "QR code"}</legend>
            <label className="flex min-h-11 items-center gap-2 font-medium">
              <input type="checkbox" checked={qrEnabled} onChange={event => onChange({ ...fields, qrMode: event.target.checked ? "on" : "off", qrUrl: "" })} />
              {ro ? "Adaugă un cod QR" : "Add a QR code"}
            </label>
            {qrEnabled && <label className="mb-3 grid gap-1 text-sm">{ro ? "Link către site sau profil social" : "Website or social profile URL"}
              <input type="url" inputMode="url" autoCapitalize="none" spellCheck={false} maxLength={512} value={url} placeholder="https://" className="min-h-11 min-w-0 rounded-lg border bg-background px-3 text-base"
                aria-invalid={invalidUrl} aria-describedby="card-qr-help" onChange={event => onChange({ ...fields, qrUrl: event.target.value.trim(), qrMode: "on" })} />
              <span id="card-qr-help" className="text-muted-foreground">{invalidUrl ? (ro ? "Introdu o adresă completă, cu https:// sau http://." : "Enter a full URL starting with https:// or http://.") : (ro ? "Lasă câmpul liber pentru ca scanarea să salveze datele de contact." : "Leave blank to share your contact details when scanned.")}</span>
            </label>}
          </fieldset>}
          {print && <a className="inline-flex min-h-11 items-center justify-center rounded-lg border font-semibold lg:hidden" href="#card-preview">
            {ro ? "Verifică previzualizarea" : "Check the preview"}
          </a>}
          {user && !isStaff && import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY?.startsWith("sb_publishable_") &&
            <BrandKit key={user.id} owner={user.id} ro={ro} nameLimit={100} onApply={(company, accent) => onChange({ ...fields, company, accent })}/>}

        </div>
      </div>
    </section>
  );
}
