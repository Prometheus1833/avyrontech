import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import CostCalculator from "@/features/avyStudio/CostCalculator";

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("compares two scenarios, restores saved inputs and exports the selected result", async () => {
  render(<CostCalculator ro />);
  const edit = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  edit("Materiale", "30");
  edit("Preț pe unitate vândută", "45");
  edit("Numele scenariului", "Lot simplu");
  fireEvent.click(
    screen.getByRole("button", { name: "Salvează pe acest dispozitiv" }),
  );
  edit("Materiale", "50");
  edit("Numele scenariului", "Lot complex");
  fireEvent.click(
    screen.getByRole("button", { name: "Salvează pe acest dispozitiv" }),
  );
  cleanup();
  render(<CostCalculator ro />);
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  fireEvent.click(screen.getAllByRole("button", { name: "Încarcă" })[1]);
  expect((screen.getByLabelText("Materiale") as HTMLInputElement).value).toBe(
    "30",
  );
  const create = vi.fn(() => "blob:scenario");
  vi.stubGlobal(
    "URL",
    Object.assign(class extends URL {}, {
      createObjectURL: create,
      revokeObjectURL: vi.fn(),
    }),
  );
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  fireEvent.click(screen.getByRole("button", { name: "Descarcă rezultatul" }));
  expect(create).toHaveBeenCalledOnce();
  fireEvent.click(screen.getAllByRole("button", { name: "Elimină" })[0]);
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
});
