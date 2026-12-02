import { expect, it } from "vitest";
import { calculateBatch, defaultCosts } from "@/features/avyStudio/costModel";
const inputs = {
  ...defaultCosts,
  materials: "100",
  packaging: "10",
  units: "10",
  loss: "10",
  price: "20",
  fee: "5",
  tax: "5",
};
it("prices a lot after losses, commission and sales charges", () => {
  expect(calculateBatch(inputs)).toMatchObject({
    saleable: 9,
    cost: 11000,
    revenue: 18000,
    charges: 1800,
    profit: 5200,
    breakEven: 1358,
  });
  expect(
    calculateBatch({ ...inputs, price: "13,58" })!.profit,
  ).toBeGreaterThanOrEqual(0);
  expect(calculateBatch({ ...inputs, price: "13.57" })!.profit).toBeLessThan(0);
});
it("handles zero revenue and zero cost without dividing by zero", () => {
  expect(calculateBatch({ ...inputs, price: "0" })).toMatchObject({
    profit: -11000,
    margin: null,
  });
  expect(calculateBatch(defaultCosts)).toMatchObject({
    profit: 0,
    markup: null,
  });
});
it.each([
  { loss: "99" },
  { fee: "95" },
  { units: "1.5" },
  { materials: "-1" },
  { price: "2e3" },
  { labour: "Infinity" },
])("rejects invalid batches", (changed) =>
  expect(calculateBatch({ ...inputs, ...changed })).toBeNull(),
);
