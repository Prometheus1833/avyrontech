import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import TravelJournal from "@/features/avyStudio/TravelJournal";
import * as api from "@/features/avyStudio/workspaceFilesApi";
const auth = vi.hoisted(() => ({
  user: { id: "alice" } as { id: string } | null,
  isStaff: false,
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));
const id = "03ee51ca-6934-4dca-af31-8e0071d39add";
const original = {
  version: "avy-travel-v1",
  title: "Excursie",
  stops: [
    {
      id,
      date: "2027-03-01",
      place: "Iași",
      note: "Privat",
      cost: null,
      currency: "RON",
      lat: null,
      lon: null,
      media: null,
    },
  ],
};
const row: api.WorkspaceFile = {
  request_id: id,
  original_name: "avy-travel--2027-01-01T10-30-00Z--Excursie.json",
  state: "ready",
  expected_bytes: 250,
};
beforeEach(() => {
  vi.stubEnv("VITE_STUDIO_PUBLISHABLE_KEY", "sb_publishable_fixture");
  auth.user = { id: "alice" };
  auth.isStaff = false;
  vi.spyOn(api, "workspaceUsage").mockResolvedValue({
    file_bytes: 2097152,
    used_files: 1,
    used_bytes: 300,
    limit_bytes: 10485760,
  });
  vi.spyOn(api, "listFiles").mockResolvedValue([
    row,
    { ...row, request_id: "other", original_name: "unrelated.txt" },
  ]);
  vi.spyOn(api, "readWorkspaceFile").mockResolvedValue({
    text: async () => JSON.stringify(original),
  } as Blob);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
it("opens a private version, preserves the retry id and clears private data on account switch", async () => {
  const upload = vi
    .spyOn(api, "uploadFile")
    .mockRejectedValueOnce(Error("timeout"))
    .mockImplementation(async (_owner, id, file) => {
      const saved = { ...row, request_id: id, original_name: file.name };
      vi.mocked(api.listFiles).mockResolvedValue([saved]);
      return saved;
    });
  const panel = render(<TravelJournal ro />);
  expect(api.listFiles).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Versiuni în Workspace privat" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Deschide versiunea" }),
  );
  expect(await screen.findByRole("heading", { name: "Iași" })).toBeTruthy();
  expect(api.readWorkspaceFile).toHaveBeenCalledWith(
    "alice",
    row,
    expect.any(AbortSignal),
  );
  expect(screen.queryByText("unrelated.txt")).toBeNull();
  const save = screen.getByRole("button", {
    name: "Salvează o versiune în cont",
  });
  fireEvent.click(save);
  await screen.findByText("Versiunea este salvată în Workspace.");
  expect(upload).not.toHaveBeenCalled();
  await waitFor(() => expect(save).not.toBeDisabled());
  fireEvent.change(screen.getByLabelText("Titlul jurnalului"), {
    target: { value: "Excursie editată" },
  });
  fireEvent.click(save);
  await screen.findByText(/Operația nu a fost confirmată/);
  fireEvent.click(save);
  await screen.findByText("Versiunea este salvată în Workspace.");
  expect(upload.mock.calls[0][1]).toBe(upload.mock.calls[1][1]);
  expect(upload.mock.calls[0][2]).toBe(upload.mock.calls[1][2]);
  await waitFor(() => expect(save).not.toBeDisabled());
  fireEvent.click(save);
  expect(upload).toHaveBeenCalledTimes(2);
  auth.user = { id: "bob" };
  panel.rerender(<TravelJournal ro />);
  expect(screen.queryByText("Privat")).toBeNull();
  expect(screen.queryByRole("heading", { name: "Iași" })).toBeNull();
});
it("keeps oversized journals local and hides account storage for guests and staff", async () => {
  vi.mocked(api.workspaceUsage).mockResolvedValue({
    file_bytes: 50,
    used_files: 1,
    used_bytes: 5,
    limit_bytes: 100,
  });
  const upload = vi.spyOn(api, "uploadFile");
  const panel = render(<TravelJournal ro />);
  fireEvent.click(
    screen.getByRole("button", { name: "Versiuni în Workspace privat" }),
  );
  fireEvent.click(
    await screen.findByRole("button", { name: "Deschide versiunea" }),
  );
  await screen.findByRole("heading",{name:"Iași"});
  fireEvent.change(screen.getByLabelText("Titlul jurnalului"),{target:{value:"Jurnal extins"}});
  fireEvent.click(
    await screen.findByRole("button", { name: "Salvează o versiune în cont" }),
  );
  await screen.findByText(/depășește limita/);
  expect(upload).not.toHaveBeenCalled();
  auth.isStaff = true;
  panel.rerender(<TravelJournal ro />);
  expect(screen.queryByText("Versiuni în Workspace privat")).toBeNull();
  auth.isStaff = false;
  auth.user = null;
  panel.rerender(<TravelJournal ro />);
  expect(screen.queryByText("Versiuni în Workspace privat")).toBeNull();
});

it("reopens a private service document only in the matching editor and clears it on account switch",async()=>{
  const {default:ServiceDocumentEditor}=await import("@/features/avyStudio/ServiceDocumentEditor");
  vi.mocked(api.listFiles).mockResolvedValue([row,{...row,request_id:"vehicle",original_name:"avy-document--pasaport-auto--2027-01-01T10-30-00Z--Service.json"}]);
  vi.mocked(api.readWorkspaceFile).mockResolvedValue({text:async()=>JSON.stringify({version:1,service:"pasaport-auto",title:"Mașina mea",entries:[["Revizie","2027","Atelier",""]]})} as Blob);
  const view=render(<ServiceDocumentEditor service="pasaport-auto" ro/>);
  fireEvent.click(screen.getByRole("button",{name:"Versiuni în Workspace privat"}));
  const open=await screen.findAllByRole("button",{name:"Deschide versiunea"});
  expect(open).toHaveLength(1);
  fireEvent.click(open[0]);
  await waitFor(()=>expect(screen.getByLabelText("Titlul documentului")).toHaveValue("Mașina mea"));
  auth.user={id:"bob"};view.rerender(<ServiceDocumentEditor service="pasaport-auto" ro/>);
  expect(screen.getByLabelText("Titlul documentului")).toHaveValue("");
});
