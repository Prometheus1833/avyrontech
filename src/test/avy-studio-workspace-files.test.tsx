import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { WorkspaceFiles } from "@/features/avyStudio/WorkspaceFiles";
import { cfAuth } from "@/lib/cfAuth";
import { studioFetch } from "@/features/avyStudio/studioFetch";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it("recovers an interrupted upload, downloads the final bytes and releases quota after deletion", async () => {
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "client-token" });
  let row: { request_id: string; original_name: string; state: string; expected_bytes: number } | null = null;
  let stored = false;
  let uploads = 0;
  let deletions = 0;
  const file = new File(["abc"], "notițe.txt", { type: "text/plain" });
  const api = vi.fn(async (target: string, init: RequestInit) => {
    const url = new URL(target);
    expect(url.origin).toBe("https://rwfnnjftbcykcapymvbu.supabase.co");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer client-token");
    if (url.pathname.endsWith("/avy_studio_workspaces")) {
      expect(JSON.parse(String(init.body)).owner_id).toBe("owner");
      expect(new Headers(init.headers).get("prefer")).toContain("ignore-duplicates");
      return new Response(null, { status: 201 });
    }
    if (url.pathname.endsWith("/avy_studio_reserve_file")) {
      const body = JSON.parse(String(init.body));
      if (row) expect(body.p_request).toBe(row.request_id);
      else row = { request_id: body.p_request, state: "reserved", expected_bytes: body.p_size, original_name: body.p_name };
      return Response.json(row);
    }
    if (url.pathname.endsWith("/avy_studio_files")) {
      expect(url.searchParams.get("owner_id")).toBe("eq.owner");
      return Response.json(row && row.state !== "released" ? [row] : []);
    }
    if (url.pathname.endsWith("/avy_studio_sync_file") && row) {
      if (stored) row.state = "ready";
      else if (row.state === "ready") row.state = "released";
      return Response.json([row]);
    }
    if (init.method === "DELETE") {
      expect(JSON.parse(String(init.body))).toEqual({ prefixes: ["owner/" + row!.request_id] });
      stored = false;
      deletions++;
      return Response.json([]);
    }
    if (init.method === "POST") {
      expect(init.body).toBe(file);
      expect(new Headers(init.headers).get("x-upsert")).toBe("false");
      uploads++;
      if (stored) return Response.json({}, { status: 409 });
      stored = true;
      throw new Error("Response lost after upload");
    }
    expect(url.pathname).toBe("/storage/v1/object/authenticated/avy-studio-clients/owner/" + row!.request_id);
    return new Response("abc");
  });
  vi.stubGlobal("fetch", api);
  vi.stubGlobal("URL", class extends URL {
    static createObjectURL(blob: Blob) { expect(blob.size).toBe(3); return "blob:private"; }
    static revokeObjectURL() {}
  });
  const saved = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function () { expect(this.download).toBe(file.name); });
  render(<WorkspaceFiles owner="owner" ro maxBytes={1024} onChange={() => {}} />);
  await screen.findByText("Nu ai fișiere în Workspace.");
  fireEvent.change(screen.getByLabelText("Alege un fișier"), { target: { files: [file] } });
  fireEvent.click(screen.getByText("Încarcă fișierul"));
  await screen.findByText(/Operația nu a putut fi confirmată/);
  fireEvent.click(screen.getByText("Încarcă fișierul"));
  await screen.findByText("Fișierul a fost salvat.");
  fireEvent.click(await screen.findByRole("button", { name: "Descarcă" }));
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  await waitFor(() => expect(screen.getByRole("button", { name: "Șterge" })).toBeEnabled());
  fireEvent.click(screen.getByText("Șterge"));
  fireEvent.click(screen.getByText("Anulează"));
  expect(deletions).toBe(0);
  fireEvent.click(screen.getByText("Șterge"));
  fireEvent.click(screen.getByText("Șterge definitiv"));
  await screen.findByText("Nu ai fișiere în Workspace.");
  expect(deletions).toBe(1);
  expect(uploads).toBe(2);
});

it("respects a smaller configured byte limit and a disabled upload budget", async () => {
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "fixture" });
  const api = vi.fn(async () => Response.json([]));
  vi.stubGlobal("fetch", api);
  const panel = render(<WorkspaceFiles owner="owner" ro={false} onChange={() => {}} />);
  expect(screen.queryByLabelText("Choose a file")).toBeNull();
  panel.rerender(<WorkspaceFiles owner="owner" ro={false} maxBytes={2} onChange={() => {}} />);
  fireEvent.change(screen.getByLabelText("Choose a file"), { target: { files: [new File(["abc"], "test.txt")] } });
  expect(screen.getByRole("button", { name: "Upload file" })).toBeDisabled();
  await screen.findByText("Your Workspace contains no files.");
  expect(api).toHaveBeenCalledTimes(1);
});

it("keeps the Studio identity on the configured project", async () => {
  const identity = vi.spyOn(cfAuth, "request");
  await expect(studioFetch("https://example.test", { signal: new AbortController().signal })).rejects.toThrow("Unexpected Studio destination");
  expect(identity).not.toHaveBeenCalled();
});

it("opens digital card workspace versions in the matching editor and skips retired routes", async () => {
  const fixtures = [
    ["avy-design--card-digital-urgenta--date--Smart.json", "/card-digital#design-workspace"],
    ["avy-document--card-digital-urgenta--date--Urgent.json", "/card-digital?format=emergency#document-workspace"],
    ["avy-quote--ambalaje-personalizate--date--Eticheta.json", "/ambalaje-personalizate#quote-workspace"],
    ["avy-design--meniu-digital--date--Meniu.json", "/meniu-digital#design-workspace"],
    ["avy-document--pasaport-lucrare--date--Lucrare.json", null],
  ] as const;
  vi.spyOn(cfAuth,"request").mockResolvedValue({access_token:"test"});
  vi.stubGlobal("fetch",vi.fn(async () => Response.json(fixtures.map(([name],i) => ({
    request_id:String(i),original_name:name,state:"ready",expected_bytes:30,
  })))));
  render(<WorkspaceFiles owner="owner" ro maxBytes={10000} onChange={() => {}} />);
  const links = await screen.findAllByRole("link",{name:"Deschide editorul documentului"});
  expect(links.map(a => a.getAttribute("href"))).toEqual(fixtures.flatMap(([,path]) => path ? ["https://avyron.ro" + path] : []));
});
