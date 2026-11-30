import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { SERVICE_ROUTES } from "@/data/serviceRoutes";
import {
  categoryPaths,
  studioCategories,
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
    studio: ["ambalaje-personalizate", "pasaport-produs"],
    service: "onlineStore",
  },
  memories: {
    studio: ["jurnal-calatorie", "arhiva-familiei"],
    service: "professionalBlog",
  },
  business: {
    studio: ["calculator-costuri", "manager-rezervari"],
    service: "automationAi",
  },
} as const;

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
    group = connections[division ?? "brand"];
  const suggestions: { to: string; name: string }[] = group.studio
    .filter((id) => id !== current)
    .map((id) => {
      const item = studioCategories.find((c) => c.id === id)!;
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
