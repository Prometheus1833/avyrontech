import { minimumPrintRun } from "@/shared/studioPrintBriefs";
import type { StudioQuoteService } from "@/shared/studioQuoteServices";
import { quoteOptions } from "./quoteOptions";

export type QuoteDraft = {
  version: 1;
  service: StudioQuoteService;
  title: string;
  options: Record<string, string>;
  quantity: string;
  town: string;
  deadline: string;
};

export function parseQuoteDraft(
  text: string,
  service: StudioQuoteService,
): QuoteDraft {
  if (text.length > 8000) throw Error("Oversized configuration");
  const value = JSON.parse(text);
  if (
    value?.version !== 1 ||
    value.service !== service ||
    !value.options ||
    Array.isArray(value.options) ||
    typeof value.options !== "object"
  )
    throw Error("Invalid configuration");
  const stringField = (field: unknown, limit: number) => {
    if (typeof field !== "string" || field.length > limit)
      throw Error("Invalid field");
    return field;
  };
  const options: Record<string, string> = {};
  for (const field of quoteOptions[service].fields) {
    const entry = stringField(
      value.options[field.key] ?? "",
      field.rows ? 1000 : 160,
    );
    if (!entry) continue;
    if (field.rows) {
      const rows = entry.split("\n");
      if (rows.length > 8) throw Error("Too many rows");
      for (const row of rows) {
        const [name, detail = "", ...rest] = row.split(" · ");
        if (
          rest.length ||
          name.length > 70 ||
          detail.length > 40 ||
          (field.rows === "assessment" &&
            detail &&
            !/^([1-9]\d?|100)$/.test(detail))
        )
          throw Error("Invalid row");
      }
    }
    if (
      field.options &&
      !field.options.some((_, index) => String(index) === entry)
    )
      throw Error("Invalid option");
    options[field.key] = entry;
  }
  const quantity = stringField(value.quantity, 6);
  const minimum =
    service === "materiale-publicitare" || service === "ambalaje-personalizate"
      ? minimumPrintRun(service)
      : undefined;
  const fleet = service === "colantari-auto-design";
  if (
    !/^\d+$/.test(quantity) ||
    Number(quantity) < (minimum ?? 1) ||
    Number(quantity) > (fleet ? 1000 : 100000)
  )
    throw Error("Invalid quantity");
  const deadline = stringField(value.deadline, 10);
  if (
    deadline &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
      new Date(deadline).toISOString().slice(0, 10) !== deadline)
  )
    throw Error("Invalid date");
  return {
    version: 1,
    service,
    title: stringField(value.title, 180),
    options,
    quantity,
    town: stringField(value.town, 100),
    deadline,
  };
}
