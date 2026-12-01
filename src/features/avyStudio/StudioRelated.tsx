import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { SERVICE_ROUTES } from "@/data/serviceRoutes";
import {
  categoryPaths, STUDIO_PATH,
  publicStudioCategories,
  type StudioDivision,
} from "./registry";
import type { Lang } from "@/i18n/translations";

const established = {
  website: ["Site de prezentare", "Presentation website"],
  logo3d: ["Design de logo 3D", "3D logo design"],
  onlineStore: ["Magazin online", "Online store"],
  professionalBlog: ["Blog profesional", "Professional blog"],
  automationAi: ["Automatizări și AI", "Automation and AI"],
} as const;
const connections = {
  brand: {
    studio: ["carte-de-vizita", "logo-profesional"],
    service: "website",
  },
  passport: {
    studio: ["ambalaje-personalizate", "pasaport-lucrare"],
    service: "onlineStore",
  },
  memories: {
    studio: ["evenimente-digitale", "cadouri-digitale"],
    service: "professionalBlog",
  },
  business: {
    studio: ["carduri-fidelitate", "manager-fluxuri"],
    service: "automationAi",
  },
} as const;

const serviceConnections = {
  "carte-de-vizita": { studio: ["logo-profesional"], service: "website" },
  "ambalaje-personalizate": { studio: ["studio-produse", "logo-profesional"], service: "onlineStore" },
  "materiale-publicitare": { studio: ["evenimente-digitale", "carte-de-vizita"], service: "website" },
  "meniu-digital": { studio: ["carduri-fidelitate", "carte-de-vizita"], service: "website" },
  "colantari-auto-design": { studio: ["logo-profesional", "materiale-publicitare"], service: "logo3d" },
  "studio-produse": { studio: ["ambalaje-personalizate", "logo-profesional"], service: "onlineStore" },
  "evenimente-digitale": { studio: ["materiale-publicitare", "cadouri-digitale"], service: "website" },
  "cadouri-digitale": { studio: ["evenimente-digitale"], service: "website" },
  "pasaport-locuinta": { studio: ["pasaport-lucrare"], service: "automationAi" },
  "pasaport-lucrare": { studio: ["pasaport-locuinta", "manager-fluxuri"], service: "automationAi" },
  "identificare-animale": { studio: ["card-digital-urgenta"], service: "website" },
  "card-digital-urgenta": { studio: ["carte-de-vizita"], service: "website" },
  "pagini-comemorative": { studio: ["cadouri-digitale"], service: "website" },
  "carduri-fidelitate": { studio: ["meniu-digital", "carte-de-vizita"], service: "onlineStore" },
  "manager-fluxuri": { studio: ["pasaport-lucrare"], service: "automationAi" },
  "teste-profesionale": { studio: ["manager-fluxuri"], service: "automationAi" },
} satisfies Record<string, {
  studio: readonly string[];
  service: keyof typeof established;
}>;

export default function StudioRelated({
  lang,
  division,
  current,
}: {
  lang: Lang;
  division?: StudioDivision;
  current?: string;
}) {
  const ro = lang === "ro",
    group = (current && Object.prototype.hasOwnProperty.call(serviceConnections, current)
      ? serviceConnections[current as keyof typeof serviceConnections]
      : connections[division ?? "brand"]);
  const suggestions: { to: string; name: string }[] = group.studio
    .filter((id) => id !== current)
    .map((id) => {
      const item = publicStudioCategories.find((c) => c.id === id)!;
      return { to: categoryPaths(item)[lang], name: item[lang] };
    });
  const services =
    current === "logo-profesional"
      ? (["logo3d", "website"] as const)
      : [group.service];
  for (const key of services)
    suggestions.push({
      to: SERVICE_ROUTES[key][lang],
      name: established[key][ro ? 0 : 1],
    });
  return (
    <nav
      aria-labelledby="studio-related-title"
      className="mx-auto mb-6 max-w-5xl border-b border-white/15 pb-5"
    >
      <h2
        id="studio-related-title"
        className="font-display text-xl font-bold text-white"
      >
        {ro
          ? "Servicii pentru continuarea proiectului"
          : "Services for your next step"}
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {current && <Link className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-sm text-white hover:bg-white/10"
          to={STUDIO_PATH[lang] + "#studio-categories"}>
          {ro ? "Toate serviciile AVY Studio" : "All AVY Studio services"}
        </Link>}
        {suggestions.map((link) => (
          <Link
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-sm text-white hover:bg-white/10"
            key={link.to}
            to={link.to}
          >
            {link.name}
            <ArrowUpRight size={14} aria-hidden />
          </Link>
        ))}
      </div>
    </nav>
  );
}
