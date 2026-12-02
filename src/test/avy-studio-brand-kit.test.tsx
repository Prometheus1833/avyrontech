import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import BrandKit from "@/features/avyStudio/BrandKit";
import { cfAuth } from "@/lib/cfAuth";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
type Kit = { brand_name: string; primary_color: string; revision: number };

it("creates a kit once, recovers a lost reply and preserves concurrent edits", async () => {
  let kit: Kit | null = null;
  let creates = 0;
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "client-only" });
  vi.stubGlobal("fetch", async (input: string, init: RequestInit) => {
    const url = new URL(input);
    if (url.pathname.endsWith("/avy_studio_workspaces")) return new Response(null, { status: 201 });
    if (init.method === "GET") {
      expect(url.searchParams.get("owner_id")).toBe("eq.owner");
      return Response.json(kit ? [kit] : []);
    }
    if (init.method === "POST") {
      const data = JSON.parse(String(init.body));
      expect(data.owner_id).toBe("owner");
      expect(new Headers(init.headers).get("prefer")).toContain("resolution=ignore-duplicates");
      if (kit) return Response.json([]);
      creates++;
      kit = { brand_name: data.brand_name, primary_color: data.primary_color, revision: 1 };
      throw new Error("Response lost");
    }
    expect(init.method).toBe("PATCH");
    expect(url.searchParams.get("owner_id")).toBe("eq.owner");
    expect(url.searchParams.get("revision")).toBe("eq.1");
    kit = { brand_name: "Remote edit", primary_color: "#202020", revision: 2 };
    return Response.json([]);
  });
  render(<BrandKit owner="owner" ro={false} />);
  fireEvent.click(screen.getByText("AVY Brand Kit"));
  fireEvent.change(await screen.findByLabelText("Brand name"), { target: { value: "Nord" } });
  fireEvent.click(screen.getByText("Save Brand Kit"));
  await screen.findByText(/Save could not be confirmed/);
  fireEvent.click(screen.getByText("Save Brand Kit"));
  await screen.findByText("Brand Kit saved.");
  expect(creates).toBe(1);
  fireEvent.change(screen.getByLabelText("Brand name"), { target: { value: "My edit" } });
  fireEvent.click(screen.getByText("Save Brand Kit"));
  await screen.findByRole("alert");
  expect(screen.getByLabelText("Brand name")).toHaveValue("My edit");
  fireEvent.click(screen.getByText("Load saved version"));
  expect(await screen.findByLabelText("Brand name")).toHaveValue("Remote edit");
});

it("applies the selected brand and colour only after the client confirms", async () => {
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "fixture" });
  const api = vi.fn(async () => Response.json([{ brand_name: "Atelier", primary_color: "#223344", revision: 7 }]));
  vi.stubGlobal("fetch", api);
  const apply = vi.fn();
  render(<BrandKit owner="owner" ro onApply={apply} />);
  expect(api).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Preia din Brand Kit"));
  await screen.findByText("Atelier · #223344 · v7");
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Aplică numele și culoarea"));
  expect(apply).toHaveBeenCalledWith("Atelier", "#223344");
});
