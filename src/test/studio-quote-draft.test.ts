import { expect, test } from "vitest";
import { parseQuoteDraft } from "../features/avyStudio/quoteDraft";
import { studioQuoteServices } from "../shared/studioQuoteServices";
const draft = {
  version: 1,
  title: "Evaluare",
  options: { questions: "Metodă · 20" },
  quantity: "1",
  town: "",
  deadline: "2028-02-29",
  service: "teste-profesionale",
} as const;
test("saves private drafts for every assisted service using its own quantity policy", () => {
  for (const service of studioQuoteServices) {
    const quantity =
      service === "ambalaje-personalizate"
        ? "30"
        : service === "materiale-publicitare"
          ? "50"
          : "1";
    expect(
      parseQuoteDraft(JSON.stringify({ ...draft, service, quantity }), service),
    ).toMatchObject({ quantity, service });
  }
  expect(
    parseQuoteDraft(JSON.stringify(draft), draft.service).options.questions,
  ).toBe("Metodă · 20");
});
test("rejects a foreign configuration, invalid scores, quantities, dates and unknown option indices", () => {
  expect(() =>
    parseQuoteDraft(JSON.stringify(draft), "manager-fluxuri"),
  ).toThrow();
  for (const override of [
    { options: { questions: "Metodă · 200" } },
    { options: { format: "3" } },
    { quantity: "0" },
    { deadline: "2027-02-29" },
  ]) {
    expect(() =>
      parseQuoteDraft(JSON.stringify({ ...draft, ...override }), draft.service),
    ).toThrow();
  }
});
