import { BriefcaseBusiness, Handshake } from "lucide-react";

export function portfolioAndPartnerLinks(lang: "ro" | "en") {
  const ro = lang === "ro";
  return [
    { label: ro ? "Parteneri" : "Partners", to: ro ? "/parteneri" : "/en/partners", icon: Handshake, isRoute: true },
    { label: ro ? "Portofoliu" : "Portfolio", to: ro ? "/portofoliu" : "/en/portfolio", icon: BriefcaseBusiness, isRoute: true },
  ];
}
