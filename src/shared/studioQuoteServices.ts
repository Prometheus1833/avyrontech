export const studioQuoteServices = [
  "ambalaje-personalizate",
  "materiale-publicitare",
  "colantari-auto-design",
  "manager-fluxuri",
  "teste-profesionale",
] as const;

export type StudioQuoteService = (typeof studioQuoteServices)[number];

export function isStudioQuoteService(id: string): id is StudioQuoteService {
  return studioQuoteServices.some(service => service === id);
}

export const blankStudioContact = {
  name: "",
  business: "",
  email: "",
  phone: "",
};
