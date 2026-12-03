import { useId, useRef, useState } from "react";
import { WarrantyCertificate } from "./WarrantyCertificate";
import { SmartLink } from "./SmartLink";
import { useFreeExport } from "./freeExportContext";

import { isValidGtin } from "./productGtin";

const fields = [
  ["name", "Denumirea produsului", "Product name", "Cană din gresie ceramică", "Stoneware mug"],
  ["maker", "Producător", "Maker", "Atelier Nord", "North Studio"],
  ["reference", "Model", "Model", "C-24", "C-24"],
  ["sku", "Cod articol (SKU)", "Stock keeping unit (SKU)", "CANA-24", "MUG-24"],
  ["gtin", "EAN / GTIN", "EAN / GTIN", "04006381333931", "04006381333931"],
  ["batch", "Lot", "Batch", "L-024", "L-024"],
  ["importer", "Importator", "Importer", "Numele importatorului", "Importer name"],
  ["origin", "Proveniență", "Origin", "Brașov, România", "Brașov, Romania"],
  ["materials", "Materiale", "Materials", "Gresie ceramică glazurată", "Glazed stoneware"],
  ["care", "Instrucțiuni de îngrijire", "Care instructions", "Spălare manuală", "Hand wash"],
] as const;

export default function ProductPassport({ ro }: { ro: boolean }) {
  const exportFile = useFreeExport();
  const [values, setValues] = useState<Record<string, string>>({});
  const preview = useRef<HTMLElement>(null);
  const titleId = useId();
  const title = ro ? "Pașaport digital de produs" : "Digital product passport";
  const name = values.name?.trim();
  const gtin = values.gtin?.trim();
  const invalidGtin = Boolean(gtin && !isValidGtin(gtin));
  const canExport = Boolean(name) && !invalidGtin;
  const gtinErrorId = useId();
  function save() {
    if (!name || !canExport || !preview.current) return;
    const doc = document.implementation.createHTMLDocument(name);
    doc.documentElement.lang = ro ? "ro" : "en";
    const charset = doc.createElement("meta");
    charset.setAttribute("charset", "utf-8");
    doc.head.insertBefore(charset, doc.head.firstChild);
    const viewport = doc.createElement("meta");
    viewport.name = "viewport";
    viewport.content = "width=device-width, initial-scale=1";
    doc.head.appendChild(viewport);
    const style = doc.createElement("style");
    style.textContent = "body{max-width:44rem;margin:3rem auto;padding:0 1.25rem;font:1rem/1.5 system-ui;color:#132638;overflow-wrap:anywhere}dt{font-weight:bold;margin-top:1rem}dd{margin:0;white-space:pre-wrap}h2{font-size:2rem}article{border-top:4px solid #197880}";
    doc.head.appendChild(style);
    doc.body.appendChild(preview.current.cloneNode(true));
    exportFile((ro ? "pasaport-produs" : "product-passport") + ".html",
      new Blob(["<!doctype html>\n", doc.documentElement.outerHTML], { type: "text/html;charset=utf-8" }));
  }
  return <section id="passport-editor" aria-labelledby={titleId} className="scroll-mt-24 py-8">
    <h2 id={titleId} className="font-display text-3xl font-bold">{ro ? "Creează fișa produsului" : "Create a product sheet"}</h2>
    <p className="my-3 max-w-2xl text-muted-foreground">{ro
      ? "Completează detaliile pe care le cunoști. Descarcă fișa HTML pentru a o trimite clientului sau tipărește-o din browser. Datele rămân pe dispozitiv."
      : "Enter the details you know. Download the HTML sheet to send it to a customer or print it from your browser. Your data stays on this device."}</p>
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
      <form className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-7" onSubmit={event => {event.preventDefault(); save();}}>
        {fields.map(([id, labelRo, labelEn, exampleRo, exampleEn]) => {
          const props = {value: values[id] ?? "", placeholder: ro ? exampleRo : exampleEn,
            onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues({...values, [id]: event.target.value}),
            className:"rounded-lg border bg-background px-3 py-2 font-normal", required:id === "name"};
          return <label className="grid gap-1 font-medium" key={id}>{ro ? labelRo : labelEn}{id === "name" && (ro ? " (obligatoriu)" : " (required)")}
            {id === "care" ? <textarea {...props} rows={3} maxLength={2000}/> : <input {...props} maxLength={240} inputMode={id === "gtin" ? "numeric" : undefined}
              aria-invalid={id === "gtin" && invalidGtin || undefined}
              aria-describedby={id === "gtin" && invalidGtin ? gtinErrorId : undefined}/>}
            {id === "gtin" && invalidGtin && <span id={gtinErrorId} className="text-sm">{ro
              ? "Verifică lungimea (8, 12, 13 sau 14 cifre) și cifra de control."
              : "Check the length (8, 12, 13 or 14 digits) and the check digit."}</span>}</label>;
        })}
        <button disabled={!canExport} className="min-h-11 rounded-xl bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50">{ro ? "Descarcă pașaportul HTML" : "Download HTML passport"}</button>
        <button type="button" disabled={!canExport} className="min-h-11 rounded-xl border px-4 font-semibold disabled:opacity-50" onClick={()=>{
          const product = {"@context":"https://schema.org","@type":"Product",name,
            manufacturer:values.maker?.trim()?{"@type":"Organization",name:values.maker.trim()}:undefined,
            sku: values.sku?.trim() || undefined, gtin: gtin || undefined,
            model:values.reference?.trim() || undefined, material:values.materials?.trim() || undefined,
            additionalProperty:fields.filter(([id])=>["origin","care","batch","importer"].includes(id) && values[id]?.trim()).map(([id,labelRo,labelEn])=>({"@type":"PropertyValue",name:ro?labelRo:labelEn,value:values[id].trim()}))};
          exportFile("product-passport.jsonld",new Blob([JSON.stringify(product,null,2)],{type:"application/ld+json"}));
        }}>{ro?"Exportă datele produsului (JSON-LD)":"Export product data (JSON-LD)"}</button>
      </form>
      <article ref={preview} className="min-w-0 break-words rounded-2xl border border-cyan-800/30 bg-card p-6 shadow-sm sm:p-8">
        <p className="text-sm font-semibold text-muted-foreground">AVY Studio · {title}</p>
        <h2 className="mt-3 font-display text-3xl font-bold">{name || (ro ? "Numele produsului tău" : "Your product name")}</h2>
        <dl className="mt-4 divide-y">{fields.slice(1).filter(([id]) => values[id]?.trim()).map(([id, labelRo, labelEn]) =>
          <div className="py-3" key={id}><dt className="text-sm font-semibold text-muted-foreground">{ro ? labelRo : labelEn}</dt><dd className="mt-1 whitespace-pre-wrap">{values[id].trim()}</dd></div>)}</dl>
      </article>
    </div>
    <WarrantyCertificate ro={ro} />
    <SmartLink service="pasaport-produs" ro={ro} source={{title:name ?? "",content:fields.slice(1).filter(([id]) => id !== "gtin" || !invalidGtin).flatMap(([id,labelRo,labelEn])=>values[id]?.trim() ? [(ro?labelRo:labelEn)+" — "+values[id].trim()] : []).join("\n")}}/>
  </section>;
}
