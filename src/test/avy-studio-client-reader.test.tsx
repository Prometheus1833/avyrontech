import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ClientDocumentReader from "@/features/avyStudio/ClientDocumentReader";
import { cfAuth } from "@/lib/cfAuth";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it("loads titles before content, reopens the current revision and exports it", async () => {
  const item = { id: "doc-1", title: "Fișa proiectului", revision: 3 };
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "studio-token" });
  const api = vi.fn(async (url: string, init: RequestInit) => {
    const params = new URL(url).searchParams;
    expect(params.get("owner_id")).toBe("eq.owner-1");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer studio-token");
    if (params.get("select") === "id,title,revision") return Response.json([item]);
    expect(params.get("id")).toBe("eq.doc-1");
    return Response.json([{ ...item, body: "Conținut privat" }]);
  });
  vi.stubGlobal("fetch", api);
  let blob: Blob;
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL(value: Blob) { blob = value; return "blob:studio"; }
    static revokeObjectURL() {}
  });
  let filename = "";
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { filename = this.download; });
  render(<ClientDocumentReader owner="owner-1" ro />);
  fireEvent.click(await screen.findByRole("button", { name: item.title }));
  await screen.findByText("Conținut privat");
  fireEvent.click(screen.getByRole("button", { name: /Descarcă documentul/ }));
  expect(filename).toBe("studio-doc-1-v3.txt");
  const reader = new FileReader();
  reader.readAsText(blob!);
  await waitFor(() => expect(reader.result).toBe("Fișa proiectului\n\nConținut privat"));
  expect(api).toHaveBeenCalledTimes(2);
});
it("offers retry when the Studio identity exchange is unavailable", async () => {
  vi.spyOn(cfAuth, "request").mockRejectedValueOnce(new Error()).mockResolvedValue({ access_token: "studio-token" });
  const api = vi.fn(async () => Response.json([]));
  vi.stubGlobal("fetch", api);
  render(<ClientDocumentReader owner="owner-2" ro={false} />);
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  await screen.findByText("There are no documents on this page.");
  expect(api).toHaveBeenCalledTimes(1);
});
