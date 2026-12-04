import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import LoyaltyLedger from "@/features/avyStudio/LoyaltyLedger";
import * as access from "@/features/avyStudio/studioFetch";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("retains the receipt on a lost response and refreshes the authoritative card balance", async () => {
  const owner = crypto.randomUUID();
  const receipt = {
    entry_no: 1,
    reference: "T01",
    points: 12,
    balance: 12,
    created_at: "2026-12-01T10:00:00Z",
  };
  let writes = 0;
  vi.spyOn(access, "ensureStudioWorkspace").mockResolvedValue();
  vi.spyOn(access, "studioFetch").mockImplementation(async (path, init) => {
    const url = new URL(path, "https://local.test");
    if (init.method === "POST") {
      const body = JSON.parse(String(init.body));
      expect(body).toEqual({
        programme_name: "Atelier",
        card_code: "A01",
        operation_ref: "T01",
        delta: 12,
      });
      if (++writes === 1) throw Error("lost response");
      return Response.json(12);
    }
    expect(url.searchParams.get("card")).toBe("eq.A01");
    return Response.json(writes ? [receipt] : []);
  });
  render(<LoyaltyLedger owner={owner} ro />);
  const fill = (label: string | RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fill("Numele programului", "Atelier");
  fill("Codul cardului", "A01");
  fireEvent.click(screen.getByText("Deschide cardul"));
  await screen.findByText("Sold · 0 puncte");
  fill("Număr de puncte", "12");
  fill(/Referința unică/, "T01");
  fireEvent.click(screen.getByText("Înregistrează operațiunea"));
  await screen.findByText(/Registrul nu a răspuns/);
  expect(screen.getByLabelText(/Referința unică/)).toHaveValue("T01");
  fireEvent.click(screen.getByText("Înregistrează operațiunea"));
  await screen.findByText("Sold · 12 puncte");
  expect(screen.getByText("+12")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent(
    "Operațiunea este înregistrată.",
  );
  fireEvent.click(screen.getByText("Schimbă cardul"));
  expect(screen.queryByText("Sold · 12 puncte")).toBeNull();
});
