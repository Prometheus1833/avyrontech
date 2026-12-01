// Minimum AVY enquiry quantities. Supplier acceptance and landed cost are verified per quote.
export const printBriefMinimum = {
  "carte-de-vizita": 100,
  "ambalaje-personalizate": 30,
  "materiale-publicitare": 50,
  "meniu-digital": 25,
  "jurnal-calatorie": 50,
} as const;

export function minimumPrintRun(service: string) {
  return Object.prototype.hasOwnProperty.call(printBriefMinimum, service)
    ? printBriefMinimum[service as keyof typeof printBriefMinimum]
    : undefined;
}
