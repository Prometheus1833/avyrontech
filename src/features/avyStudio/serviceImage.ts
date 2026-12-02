import type { PublicStudioService } from "./registry";

export function serviceImage(service: PublicStudioService, smart = false) {
  const special: Partial<Record<PublicStudioService,string>> = {
    "logo-profesional": "logo",
    "carte-de-vizita": "business-card",
    "meniu-digital": "bistro-menu",
    "card-digital-urgenta": smart ? "smart-card" : "scenes/card-digital-urgenta",
  };
  return "/images/avy-studio/" + (special[service] ?? "scenes/" + service) + ".webp";
}
