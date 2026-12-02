import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ClientDocumentReader from "@/features/avyStudio/ClientDocumentReader";
import { cfAuth } from "@/lib/cfAuth";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it("loads titles before content, reopens the current revision and exports it", async () => {
  const item = { id: "doc-1", title: "Fișa proiectului", revision: 3 };
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "studio-token" });
  const api = vi.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith("/rpc/avy_studio_file_usage")) return Response.json([]);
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
  expect(api).toHaveBeenCalledTimes(3);
});
it("offers retry when the Studio identity exchange is unavailable", async () => {
  vi.spyOn(cfAuth, "request").mockRejectedValueOnce(new Error()).mockResolvedValue({ access_token: "studio-token" });
  const api = vi.fn(async () => Response.json([]));
  vi.stubGlobal("fetch", api);
  render(<ClientDocumentReader owner="owner-2" ro={false} />);
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  await screen.findByText("There are no documents on this page.");
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
});
it("preserves a stale draft and saves it separately without overwriting the newer revision", async () => {
  const initial = { id: "existing", title: "Report", revision: 1, body: "Original" };
  const documents = new Map([[initial.id, initial]]);
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "studio-token" });
  const api = vi.fn(async (url: string, init: RequestInit) => {
    if (url.endsWith("/rpc/avy_studio_file_usage")) return Response.json([]);
    const params = new URL(url).searchParams;
    if (init.method === "PATCH") {
      expect(params.get("revision")).toBe("eq.1");
      expect(params.get("owner_id")).toBe("eq.owner");
      documents.set(initial.id, { ...initial, revision: 2, body: "Other window" });
      return Response.json([]);
    }
    if (init.method === "POST") {
      const {p_id: id, p_title: title, p_body: body} = JSON.parse(String(init.body));
      const row = { id, title, body, revision: 1 };
      documents.set(row.id, row);
      return Response.json([row]);
    }
    const id = params.get("id")?.slice(3);
    return Response.json(id ? [documents.get(id)].filter(Boolean) : [...documents.values()]);
  });
  vi.stubGlobal("fetch", api);
  render(<ClientDocumentReader owner="owner" ro={false} />);
  fireEvent.click(await screen.findByText("Report"));
  fireEvent.click(await screen.findByText("Edit"));
  fireEvent.change(screen.getByLabelText("Document text"), { target: { value: "My draft" } });
  fireEvent.click(screen.getByText("Save"));
  fireEvent.click(await screen.findByText("Save a copy"));
  await screen.findByText("My draft");
  expect(documents.size).toBe(2);
  expect(documents.get(initial.id)?.body).toBe("Other window");
});

it("recovers a new document after the insert response is lost", async () => {
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "studio-token" });
  let row: {id: string; title: string; body: string; revision: number} | null = null;
  let inserts = 0;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/rpc/avy_studio_file_usage")) return Response.json([]);
    if (init.method === "POST") {
      expect(new URL(url).pathname).toBe("/rest/v1/rpc/avy_studio_create_document");
      const {p_owner, p_id: id, p_title: title, p_body: body} = JSON.parse(String(init.body));
      expect(p_owner).toBe("owner");
      if (row && row.id === id) return Response.json([row]);
      inserts++;
      row = { id, title, body, revision: 1 };
      throw new Error("Connection interrupted");
    }
    const id = new URL(url).searchParams.get("id");
    return Response.json(row && id === "eq." + row.id ? [row] : []);
  });
  render(<ClientDocumentReader owner="owner" ro />);
  fireEvent.click(await screen.findByText("Document nou"));
  fireEvent.change(screen.getByLabelText("Titlu"), { target: { value: "Fișă" } });
  fireEvent.click(screen.getByText("Salvează"));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByText("Salvează"));
  await screen.findByRole("heading", { name: "Fișă" });
  expect(inserts).toBe(1);
});


it("warns at compact quota thresholds and measures Romanian text in UTF-8 bytes", async () => {
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "studio-token" });
  vi.stubGlobal("fetch", async (url: string) => Response.json(url.endsWith("avy_studio_file_usage")
    ? [{used_bytes: 300, limit_bytes: 10000, used_files: 8, file_bytes: 1000}] : []));
  render(<ClientDocumentReader owner="owner" ro />);
  await screen.findByText(/Ai utilizat cel puțin 80%/);
  fireEvent.click(screen.getByText("Document nou"));
  fireEvent.change(screen.getByLabelText("Titlu"), {target: {value: "Raport"}});
  fireEvent.change(screen.getByLabelText("Textul documentului"), {target: {value: "ș".repeat(14000)}});
  await screen.findByText(/Textul se apropie/);
  fireEvent.change(screen.getByLabelText("Textul documentului"), {target: {value: "ș".repeat(16385)}});
  expect(screen.getByRole("button", {name: "Salvează"})).toBeDisabled();
});

it.each(["restored", "conflict", "lost response"] as const)("checks the open revision before restoring: %s", async outcome => {
  const doc = { id: "doc-1", title: "Current", body: "Version two", revision: 2 };
  const old = { title: "Earlier", body: "Version one", revision: 1 };
  let head = doc;
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "studio-token" });
  const api = vi.fn(async (target: string, init: RequestInit) => {
    const url = new URL(target);
    if (url.pathname.endsWith("/avy_studio_file_usage")) return Response.json([]);
    if (url.pathname.endsWith("/avy_studio_document_history")) {
      expect(url.searchParams.get("document_id")).toBe("eq.doc-1");
      expect(url.searchParams.get("limit")).toBe("3");
      expect(url.searchParams.get("order")).toBe("revision.desc");
      return Response.json([old]);
    }
    if (url.pathname.endsWith("/rpc/avy_studio_restore_document_revision")) {
      expect(JSON.parse(String(init.body))).toEqual({
        p_document_id: doc.id, p_source_revision: 1, p_expected_revision: 2,
      });
      head = outcome === "conflict" ? { ...doc, title: "Other window", revision: 3 } : { ...doc, ...old, revision: 3 };
      if (outcome === "lost response") throw new Error("Response lost");
      return Response.json(outcome === "conflict" ? [] : [head]);
    }
    return Response.json([head]);
  });
  vi.stubGlobal("fetch", api);
  render(<ClientDocumentReader owner="owner-1" ro={false} />);
  fireEvent.click(await screen.findByRole("button", { name: "Current" }));
  fireEvent.click(await screen.findByRole("button", { name: "Version history" }));
  fireEvent.click(await screen.findByText("Version 1 · Earlier"));
  expect(screen.getByText("Version one")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Restore as a new version" }));
  if (outcome !== "restored") {
    await screen.findByRole("alert");
    expect(screen.getByRole("button", { name: "Restore as a new version" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Reopen document" }));
  }
  await screen.findByRole("heading", { name: outcome === "conflict" ? "Other window" : "Earlier" });
  expect(screen.getByText(head.body)).toBeVisible();
  expect(api.mock.calls.filter(([url]) => url.includes("/rpc/avy_studio_restore_document_revision"))).toHaveLength(1);
});

it("keeps oversized legacy revisions readable and downloadable", async () => {
  const doc = { id: "doc-1", title: "Raport", body: "Text curent", revision: 2 };
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "studio-token" });
  vi.stubGlobal("fetch", async (target: string) => {
    const path = new URL(target).pathname;
    if (path.endsWith("avy_studio_file_usage")) return Response.json([]);
    if (path.endsWith("avy_studio_document_history")) {
      return Response.json([{ title: "Arhivă", body: "ș".repeat(16385), revision: 1 }]);
    }
    return Response.json([doc]);
  });
  render(<ClientDocumentReader owner="owner-1" ro />);
  fireEvent.click(await screen.findByRole("button", { name: "Raport" }));
  fireEvent.click(await screen.findByRole("button", { name: "Istoric versiuni" }));
  fireEvent.click(await screen.findByText("Versiunea 1 · Arhivă"));
  expect(screen.getByText(/depășește limita de restaurare/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Descarcă versiunea (.txt)" })).toBeVisible();
  expect(screen.queryByRole("button", { name: "Restaurează ca versiune nouă" })).toBeNull();
});

it.each(["success", "conflict", "lost response"] as const)("deletes only the confirmed document revision: %s", async outcome => {
  const doc = { id: "doc-1", title: "Report", body: "Current text", revision: 3 };
  let head: typeof doc | null = doc;
  let deletes = 0;
  vi.spyOn(cfAuth, "request").mockResolvedValue({ access_token: "studio-token" });
  vi.stubGlobal("fetch", async (target: string, init: RequestInit) => {
    const url = new URL(target);
    if (url.pathname.endsWith("/avy_studio_file_usage")) return Response.json([]);
    if (init.method === "DELETE") {
      deletes++;
      expect(Object.fromEntries(url.searchParams)).toEqual({
        select: "id", id: "eq.doc-1", owner_id: "eq.owner", revision: "eq.3",
      });
      expect(new Headers(init.headers).get("prefer")).toBe("return=representation");
      expect(init.body).toBeUndefined();
      head = outcome === "conflict" ? { ...doc, title: "Newer report", revision: 4 } : null;
      if (outcome === "lost response") throw new Error("Response lost");
      return Response.json(head ? [] : [{ id: doc.id }]);
    }
    return Response.json(head ? [head] : []);
  });
  render(<ClientDocumentReader owner="owner" ro={false} />);
  fireEvent.click(await screen.findByRole("button", { name: "Report" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete document" }));
  expect(screen.getByText(/permanently removes this document and its previous versions/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(deletes).toBe(0);
  fireEvent.click(await screen.findByRole("button", { name: "Delete document" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete permanently" }));
  if (outcome === "success") {
    await screen.findByText("There are no documents on this page.");
  } else {
    await screen.findByRole("alert");
    expect(screen.queryByRole("button", { name: "Delete permanently" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reopen document" }));
    if (outcome === "conflict") await screen.findByRole("heading", { name: "Newer report" });
    else await screen.findByText("This document is no longer available.");
  }
  expect(deletes).toBe(1);
});
