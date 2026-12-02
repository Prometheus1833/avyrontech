import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Brush, Fingerprint, Images, BriefcaseBusiness, ChevronDown } from "lucide-react";
import { categoryPaths, publicStudioCategories, type StudioDivision } from "./registry";
import { studioDivisions } from "./catalogCopy";
import { rememberStudioOrigin } from "./catalogNavigation";

const appearance = {
  brand: { icon: Brush, image: "business-card", featured: ["logo-profesional", "carte-de-vizita", "meniu-digital"], accent: "bg-violet-950" },
  passport: { icon: Fingerprint, image: "scenes/pasaport-locuinta", featured: ["card-digital-urgenta", "pasaport-locuinta", "identificare-animale"], accent: "bg-cyan-950" },
  memories: { icon: Images, image: "scenes/evenimente-digitale", featured: ["evenimente-digitale", "cadouri-digitale", "pagini-comemorative"], accent: "bg-rose-950" },
  business: { icon: BriefcaseBusiness, image: "scenes/carduri-fidelitate", featured: ["carduri-fidelitate", "manager-fluxuri", "teste-profesionale"], accent: "bg-emerald-950" },
} satisfies Record<StudioDivision, { icon: typeof Brush; image: string; featured: readonly string[]; accent: string }>;

type Service = (typeof publicStudioCategories)[number];

export default function StudioCatalogue({ lang, locationKey, initialOpen }: {
  lang: "ro" | "en";
  locationKey: string;
  initialOpen?: StudioDivision[];
}) {
  const ro = lang === "ro";
  const [expanded, setExpanded] = useState<StudioDivision[]>(initialOpen ?? []);

  const serviceLink = (service: Service) => {
    const id = "studio-card-" + service.id;
    return (
      <li key={service.id}>
        <Link id={id} to={categoryPaths(service)[lang]} state={{ studioOrigin: true }}
          onClick={event => {
            if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
              rememberStudioOrigin(locationKey, { expanded, focus: id });
          }}
          className="group flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-medium hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          {service[lang]}
          <ArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-muted-foreground group-hover:text-primary" />
        </Link>
      </li>
    );
  };

  return (
    <section aria-labelledby="studio-categories" className="mt-8">
      <h2 id="studio-categories" className="scroll-mt-24 font-display text-3xl font-bold">
        {ro ? "Toate serviciile" : "All services"}
      </h2>
      <div className="mt-4 grid items-start gap-4 sm:grid-cols-2">
        {studioDivisions[lang].map(division => {
          const { icon: Icon, image, featured, accent } = appearance[division.id];
          const services = publicStudioCategories.filter(service => service.division === division.id);
          const primary = featured.flatMap(id => services.filter(service => service.id === id));
          const additional = services.filter(service => !primary.includes(service));
          const open = expanded.includes(division.id);
          const panel = "studio-more-" + division.id;
          const title = "studio-division-" + division.id;
          return (
            <article key={division.id} aria-labelledby={title} className="overflow-hidden rounded-2xl border bg-card">
              <header className={`relative isolate flex min-h-28 items-end gap-3 overflow-hidden p-4 text-white ${accent}`}>
                <img src={`/images/avy-studio/${image}.webp`} width={720} height={480} loading="lazy" decoding="async" alt=""
                  className="absolute inset-y-0 right-0 -z-20 h-full w-[66%] object-cover" />
                <div className={`absolute inset-0 -z-10 ${accent} [mask-image:linear-gradient(to_right,black_30%,transparent)]`} />
                <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 to-transparent" />
                <Icon size={20} aria-hidden="true" className="mb-1 shrink-0" />
                <h3 id={title} className="font-display text-xl font-bold">{division.name}</h3>
              </header>
              <div className="p-2">
                <ul role="list">{primary.map(serviceLink)}</ul>
                <div id={panel} hidden={!open}>
                  <ul role="list">{additional.map(serviceLink)}</ul>
                </div>
                {additional.length > 0 && (
                  <button type="button" aria-expanded={open} aria-controls={panel}
                    aria-label={(open ? (ro ? "Restrânge" : "Show fewer services in") : (ro ? "Mai multe servicii în" : "More services in")) + " " + division.name}
                    onClick={() => setExpanded(current => current.includes(division.id)
                      ? current.filter(id => id !== division.id)
                      : [...current, division.id])}
                    className="flex min-h-11 w-full items-center justify-between gap-3 border-t px-3 text-left text-sm font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                    {open ? (ro ? "Restrânge lista" : "Show fewer services") : (ro ? "Vezi și celelalte servicii" : "View more services")}
                    <ChevronDown size={18} aria-hidden="true" className={open ? "rotate-180" : undefined} />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
