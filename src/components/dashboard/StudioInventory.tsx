import { normalizeDashboardSearch } from "@/lib/dashboardSearch";
import { lazy, Suspense, useState } from "react";
import { categoryPaths, studioCategories, studioInDevelopment } from "@/features/avyStudio/registry";
import { studioDivisions } from "@/features/avyStudio/catalogCopy";
import { publicStudioFormats } from "@/features/avyStudio/exportGuides";
import { isStudioQuoteService } from "@/shared/studioQuoteServices";
import { isStudioExport } from "@/shared/digitalExports";
import { apiUrl } from "@/lib/apiBase";
import { publicSiteHref } from "@/lib/appHost";



const InternalEditor = lazy(() => import("./StudioInternalEditor"));

function OfferCheck({ sku }: { sku: string }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function check() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(apiUrl("/api/public/digital/offers/" + sku), { credentials: "omit", cache: "no-store" });
      if (!response.ok) throw Error();
      const { offer } = await response.json() as { offer?: { amount: number; revision: string } | null };
      if (offer === null) setMessage("Fără ofertă publică de plată");
      else if (offer && Number.isSafeInteger(offer.amount) && offer.amount > 0 && typeof offer.revision === "string")
        setMessage("Ofertă publică · " + new Intl.NumberFormat("ro-RO", { style: "currency", currency: "RON" }).format(offer.amount / 100));
      else throw Error();
    } catch {
      setMessage("Verificarea a eșuat. Poți reîncerca.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="flex flex-wrap items-center gap-x-3 text-xs">
    <button type="button" className="min-h-11 underline" disabled={busy} onClick={check}>{busy ? "Verific oferta…" : "Verifică oferta"}</button>
    <span role="status">{message}</span>
  </div>;
}

export default function StudioInventory() {
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState("all");
  const [search, setSearch] = useState("");
  const matches = studioCategories.filter(service => {
    const pending = studioInDevelopment.has(service.id);
    return (view === "all" || (view === "pending") === pending)
      && normalizeDashboardSearch(service.ro + " " + service.en + " " + service.id).includes(normalizeDashboardSearch(search.trim()));
  });
  return <section aria-label="Catalog AVY Studio" className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1 text-sm">Caută un serviciu
        <input type="search" className="min-h-11 rounded-lg border border-white/20 bg-slate-950 px-3" value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      <label className="grid gap-1 text-sm">Vizibilitate
        <select className="min-h-11 rounded-lg border border-white/20 bg-slate-950 px-3" value={view} onChange={event => setView(event.target.value)}>
          <option value="all">Toate serviciile ({studioCategories.length})</option>
          <option value="public">Publice ({studioCategories.length - studioInDevelopment.size})</option>
          <option value="pending">În dezvoltare ({studioInDevelopment.size})</option>
        </select>
      </label>
    </div>
    {!matches.length && <p role="status">Niciun serviciu găsit.</p>}
    {studioDivisions.ro.map(division => {
      const items = matches.filter(service => service.division === division.id);
      if (!items.length) return null;
      return <details key={division.id + view + search} open={Boolean(search.trim()) || undefined} className="rounded-xl border border-white/15 px-4">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">{division.name} ({items.length})</summary>
        <ul className="divide-y divide-white/10">{items.map(service => {
          const pending = studioInDevelopment.has(service.id);
          const quote = isStudioQuoteService(service.id);
          const formats = publicStudioFormats(service.id);
          const sku = service.id === "card-digital-urgenta" ? "carte-de-vizita" : quote ? "service-studio-assisted-" + service.id : isStudioExport(service.id) ? service.id : undefined;
          return <li key={service.id} className="grid gap-1 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong>{service.ro}</strong>
              <span className="text-xs text-slate-300">{pending ? "În dezvoltare" : "Pagină publică"}</span>
            </div>
            {pending && <div>
              <button type="button" className="min-h-11 underline" aria-expanded={open === service.id}
                onClick={() => setOpen(open === service.id ? null : service.id)}>
                {open === service.id ? "Închide configuratorul" : "Deschide configuratorul intern"}
              </button>
              {open === service.id && <Suspense fallback={<p role="status">Se deschide configuratorul…</p>}>
                <InternalEditor service={service.id} />
              </Suspense>}
            </div>}
            {!pending && <>
              <p className="text-slate-300">{quote ? "Configurare și cerere de ofertă" : service.id === "logo-profesional" ? "Ateliere Logo 2D și 3D" : service.id === "card-digital-urgenta" ? "Smart Card și contacte de urgență" : isStudioExport(service.id) ? "Configurare și livrare digitală" : "Editor cu export din cont"}
                {formats.length > 0 && " · " + formats.map(format => format.toUpperCase()).join(", ")}</p>
              <div className="flex flex-wrap items-center gap-x-4">
                <a className="inline-flex min-h-11 items-center underline" href={publicSiteHref(categoryPaths(service).ro)}>Deschide pagina<span className="sr-only"> {service.ro}</span></a>
                {sku && <OfferCheck sku={sku} />}
              </div>
            </>}
          </li>;
        })}</ul>
      </details>;
    })}
  </section>;
}
