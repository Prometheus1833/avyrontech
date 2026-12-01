import { MemoryRouter } from "react-router-dom";
import { LanguageProvider } from "@/i18n/LanguageContext";
import FreeExports from "@/features/avyStudio/FreeExports";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { cfAuth } from "@/lib/cfAuth";
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "client-a" }, isStaff: false }) }));
import CostCalculator from "@/features/avyStudio/CostCalculator";

function openCalculator() {
  render(<MemoryRouter><LanguageProvider><FreeExports><CostCalculator ro /></FreeExports></LanguageProvider></MemoryRouter>);
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it("compares two scenarios, restores saved inputs and exports the selected result", async () => {
  openCalculator();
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
  openCalculator();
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
  expect(create).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole("button", { name: "Descarcă fișierul" }));
  expect(create).toHaveBeenCalledOnce();
  fireEvent.click(screen.getAllByRole("button", { name: "Elimină" })[0]);
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
});

it("saves a named calculation to the private account and reuses the request after a lost reply", async () => {
  vi.stubEnv("VITE_STUDIO_PUBLISHABLE_KEY", "sb_publishable_fixture");
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "client-token" });
  const ids = new Set<string>();
  const api = vi.fn(async (target: string, init: RequestInit) => {
    expect(new URL(target).pathname).toBe("/rest/v1/rpc/avy_studio_create_document");
    const { p_id, p_title, p_owner, p_body } = JSON.parse(String(init.body));
    expect(p_owner).toBe("client-a");
    expect(p_title).toBe("Lot privat");
    expect(p_body).toContain("Materiale\t30");
    expect(p_body).toContain("Profit pe lot");
    if (!ids.has(p_id)) { ids.add(p_id); throw new Error("Response lost"); }
    return Response.json([{ id: p_id, title: p_title, body: p_body, revision: 1 }]);
  });
  vi.stubGlobal("fetch", api);
  openCalculator();
  fireEvent.change(screen.getByLabelText("Materiale"), { target: { value: "30" } });
  fireEvent.change(screen.getByLabelText("Numele scenariului"), { target: { value: "Lot privat" } });
  fireEvent.click(screen.getByText("Salvează raportul în cont"));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByText("Salvează raportul în cont"));
  await screen.findByText("Raportul este în Document Center Clients.");
  expect(ids.size).toBe(1);
  expect(screen.getByText("Salvează raportul în cont")).toBeDisabled();
});
