export const costLabels = {
  materials: ["Materiale", "Materials"],
  consumables: ["Consumabile", "Consumables"],
  labour: ["Manoperă", "Labour"],
  packaging: ["Ambalare", "Packaging"],
  transport: ["Transport", "Transport"],
  direct: ["Alte costuri directe", "Other direct costs"],
  indirect: ["Costuri indirecte", "Overheads"],
  units: ["Unități produse", "Units produced"],
  loss: ["Pierderi tehnologice (%)", "Production losses (%)"],
  price: ["Preț pe unitate vândută", "Selling price per unit"],
  fee: ["Comision din vânzări (%)", "Sales commission (%)"],
  tax: ["Taxă din vânzări (%)", "Sales charge (%)"],
} as const;
export type CostInputs = Record<keyof typeof costLabels, string>;
export const defaultCosts: CostInputs = {
  materials: "",
  consumables: "",
  labour: "",
  packaging: "",
  transport: "",
  direct: "",
  indirect: "",
  units: "1",
  loss: "",
  price: "",
  fee: "",
  tax: "",
};
const batchCosts = [
  "materials",
  "consumables",
  "labour",
  "packaging",
  "transport",
  "direct",
  "indirect",
] as const;
// Amounts are cents, percentage inputs are basis points. Bound inputs so integer math is exact.
function hundredths(value: string) {
  if (!/^\d{0,7}(?:[.,]\d{1,2})?$/.test(value.trim())) return NaN;
  const [whole, fraction = ""] = value.trim().replace(",", ".").split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
export function calculateBatch(input: CostInputs) {
  const values = Object.fromEntries(
    Object.keys(costLabels).map((k) => [
      k,
      hundredths(input[k as keyof CostInputs]),
    ]),
  ) as Record<keyof CostInputs, number>;
  if (Object.values(values).some((v) => !Number.isFinite(v))) return null;
  const units = values.units / 100,
    rate = values.fee + values.tax;
  if (
    !Number.isInteger(units) ||
    units < 1 ||
    units > 100000 ||
    values.loss >= 10000 ||
    rate >= 10000 ||
    values.price > 100000000
  )
    return null;
  const saleable = Math.floor((units * (10000 - values.loss)) / 10000);
  if (!saleable) return null;
  const cost = batchCosts.reduce((s, k) => s + values[k], 0);
  const revenue = saleable * values.price;
  const charges =
    Math.floor(revenue / 10000) * rate +
    Math.round(((revenue % 10000) * rate) / 10000);
  const profit = revenue - cost - charges;
  return {
    saleable,
    cost,
    revenue,
    charges,
    profit,
    unitCost: cost / saleable,
    breakEven: Math.max(
      0,
      Math.floor((cost * 10000 - 5000) / (saleable * (10000 - rate))) + 1,
    ),
    margin: revenue ? (100 * profit) / revenue : null,
    markup: cost ? (100 * (revenue - cost)) / cost : null,
  };
}
