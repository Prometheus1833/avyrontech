import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SmartLink, SharedPage } from "@/features/avyStudio/SmartLink";
import { studioFetch } from "@/features/avyStudio/studioFetch";
import { downloadStudioFile } from "@/features/avyStudio/downloadStudioFile";
vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ user: { id: "owner" }, isStaff: false }),
}));
vi.mock("@/features/avyStudio/studioFetch", () => ({
  studioFetch: vi.fn(),
  studioProject: "https://studio.example.test",
}));
vi.mock("@/features/avyStudio/downloadStudioFile", () => ({
  downloadStudioFile: vi.fn(),
}));
beforeEach(() => {
  vi.stubEnv("VITE_STUDIO_PUBLIC_LINKS_ENABLED", "true");
  vi.stubEnv("VITE_STUDIO_PUBLISHABLE_KEY", "sb_publishable_fixture");
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
it("publishes on explicit click, keeps the same link on edit and confirms revocation", async () => {
  let saved: {
    id: string;
    title: string;
    content: string;
    revision: number;
  } | null = null;
  const mutations: Record<string, unknown>[] = [];
  vi.mocked(studioFetch).mockImplementation(async (path, options) => {
    if (!options.body) return Response.json(saved ? [saved] : []);
    const args = JSON.parse(String(options.body));
    mutations.push(args);
    const revision = (saved?.revision ?? 0) + 1;
    saved = args.p_revoke
      ? null
      : {
          id: args.p_id,
          title: args.p_title,
          content: args.p_content,
          revision,
        };
    return Response.json(revision);
  });
  render(<SmartLink ro service="meniu-digital" />);
  const detail = screen.getByText("Meniu prin QR").closest("details")!;
  detail.open = true;
  fireEvent(detail, new Event("toggle"));
  await screen.findByLabelText("Pagina de editat");
  fireEvent.change(screen.getByLabelText("Numele localului"), {
    target: { value: "Bistro" },
  });
  fireEvent.change(screen.getByLabelText("Preparate, prețuri și ingrediente"), {
    target: { value: "Supă 24 lei" },
  });
  expect(mutations).toHaveLength(0);
  fireEvent.click(
    screen.getByRole("button", { name: "Publică textul de mai sus" }),
  );
  const link = await screen.findByRole("link", {
    name: "Deschide pagina publică",
  });
  const href = link.getAttribute("href");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Publică textul de mai sus" }),
    ).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText("Preparate, prețuri și ingrediente"), {
    target: { value: "Paste 32 lei" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Publică textul de mai sus" }),
  );
  await waitFor(() => expect(mutations).toHaveLength(2));
  expect(mutations[1]).toMatchObject({
    p_id: mutations[0].p_id,
    p_revision: 1,
    p_content: "Paste 32 lei",
  });
  expect(link).toHaveAttribute("href", href);
  fireEvent.click(screen.getByRole("button", { name: "Descarcă QR (SVG)" }));
  await waitFor(() =>
    expect(downloadStudioFile).toHaveBeenCalledWith(
      "meniu-digital-qr.svg",
      expect.any(Blob),
    ),
  );
  fireEvent.click(screen.getByRole("button", { name: "Dezactivează linkul" }));
  expect(mutations).toHaveLength(2);
  fireEvent.click(
    screen.getByRole("button", { name: "Confirm dezactivarea linkului" }),
  );
  await screen.findByText("Link dezactivat.");
  expect(mutations[2]).toMatchObject({ p_revoke: true, p_revision: 2 });
});
it("reads only public text without account credentials and exports the contact card", async () => {
  const read = vi
    .fn()
    .mockResolvedValue(
      Response.json([
        { title: "Ana", content: "Atelier\ncontact@example.test" },
      ]),
    );
  vi.stubGlobal("fetch", read);
  render(
    <SharedPage
      ro
      service="carte-de-vizita"
      id="a0000000-0000-4000-8000-000000000001"
    />,
  );
  await screen.findByRole("heading", { name: "Ana" });
  expect(read.mock.calls[0][1].credentials).toBe("omit");
  expect(read.mock.calls[0][1].headers.authorization).toBeUndefined();
  fireEvent.click(
    screen.getByRole("button", { name: "Salvează contactul (.vcf)" }),
  );
  expect(downloadStudioFile).toHaveBeenCalledWith(
    "smart-card.vcf",
    expect.any(Blob),
  );
});
