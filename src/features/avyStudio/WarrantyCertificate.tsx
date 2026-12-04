import { useState } from "react";
import { escapeMarkup } from "@/shared/digitalExportFiles";
import { useFreeExport } from "./freeExportContext";

const identificationFields = [
  ["product", "Produs și model", "Product and model"],
  ["serial", "Număr de serie (opțional)", "Serial number (optional)"],
  ["issuer", "Emitent", "Issuer"],
  ["holder", "Beneficiar", "Warranty holder"],
] as const;

const certificateFields = [
  ...identificationFields,
  ["purchase", "Data achiziției", "Purchase date"],
  ["duration", "Durata garanției", "Warranty duration"],
  ["terms", "Condițiile garanției", "Warranty terms"],
] as const;

const serviceFields = [
  ...identificationFields,
  ["requestDate", "Data solicitării", "Request date"],
  ["issue", "Problema observată", "Observed problem"],
] as const;

function WarrantyForm({ ro, service }: { ro: boolean; service: boolean }) {
  const exportFile = useFreeExport();
  const [values, setValues] = useState<Record<string, string>>({});
  const fields = service ? serviceFields : certificateFields;
  const title = service
    ? (ro ? "Solicitare de service" : "Service request")
    : (ro ? "Certificat de garanție" : "Warranty certificate");
  const filename = service
    ? (ro ? "solicitare-service.html" : "service-request.html")
    : (ro ? "certificat-garantie.html" : "warranty-certificate.html");
  const action = service
    ? (ro ? "Descarcă solicitarea HTML" : "Download HTML request")
    : (ro ? "Descarcă certificatul HTML" : "Download HTML certificate");
  const complete = fields.every(([id]) => id === "serial" || values[id]?.trim());
  const control = "min-h-11 rounded-lg border bg-background px-3 py-2 font-normal";

  function exportDocument() {
    if (!complete) return;
    const rows = fields.flatMap(([id, labelRo, labelEn]) => {
      const value = values[id]?.trim();
      if (!value) return [];
      const label = id === "serial" ? (ro ? "Număr de serie" : "Serial number") : (ro ? labelRo : labelEn);
      return ["<dt>" + label + "</dt><dd>" + escapeMarkup(value) + "</dd>"];
    });
    const html = `<!doctype html>
<html lang="${ro ? "ro" : "en"}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title><style>
body{max-width:45rem;margin:2rem auto;padding:0 1rem;font:1rem/1.5 system-ui;color:#172838}
dt{font-weight:bold;margin-top:1rem;break-after:avoid}
dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
</style></head><body><main><h1>${title}</h1><dl>${rows.join("")}</dl></main></body></html>`;
    exportFile(filename,
      new Blob([html], { type: "text/html;charset=utf-8" }));
  }

  return <details className="my-6 rounded-xl border bg-card p-5">
    <summary className="cursor-pointer font-semibold">{title}</summary>
    <p className="my-4">{service
      ? (ro ? "Descrie problema și descarcă solicitarea pentru a o trimite emitentului." : "Describe the problem and download the request to send it to the issuer.")
      : ro
      ? "Completează datele pentru exemplarul beneficiarului. Le poți descărca într-un document HTML imprimabil."
      : "Enter the details for the holder’s copy. Download them as a printable HTML document."}</p>
    <form className="grid gap-4" onSubmit={event => {
      event.preventDefault();
      exportDocument();
    }}>
      {fields.map(([id, labelRo, labelEn]) => {
        const props = {
          value: values[id] ?? "",
          required: id !== "serial",
          className: control,
          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            const value = event.currentTarget.value;
            setValues(current => ({ ...current, [id]: value }));
          },
        };
        return <label key={id} className="grid gap-1 font-medium">
          {ro ? labelRo : labelEn}
          {(id === "terms" || id === "issue") ? <textarea {...props} rows={4} maxLength={4000} /> :
            <input {...props} type={id === "purchase" || id === "requestDate" ? "date" : "text"} maxLength={240} />}
        </label>;
      })}
      <button type="submit" disabled={!complete} className="min-h-11 rounded-xl border px-4 font-semibold disabled:opacity-50">
        {action}
      </button>
    </form>
  </details>;
}

export function WarrantyCertificate({ ro }: { ro: boolean }) {
  return <>
    <WarrantyForm ro={ro} service={false} />
    <WarrantyForm ro={ro} service />
  </>;
}
