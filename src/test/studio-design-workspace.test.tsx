import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import DesignWorkspace from "@/features/avyStudio/DesignWorkspace";
import * as workspace from "@/features/avyStudio/workspaceFilesApi";
import { useAuth } from "@/hooks/useAuth";

vi.mock("@/hooks/useAuth", () => ({ useAuth: vi.fn() }));
vi.mock("@/features/avyStudio/workspaceFilesApi", () => ({
  listFiles:vi.fn(), readWorkspaceFile:vi.fn(), uploadFile:vi.fn(), workspaceUsage:vi.fn(),
}));
afterEach(() => { cleanup(); vi.resetAllMocks(); vi.unstubAllEnvs(); });

it("saves the customer's menu and restores only versions for that customer and editor", async () => {
  vi.stubEnv("VITE_STUDIO_PUBLISHABLE_KEY","sb_publishable_test");
  vi.mocked(useAuth).mockReturnValue({user:{id:"owner"},isStaff:false} as ReturnType<typeof useAuth>);
  let stored: File | undefined;
  const row: workspace.WorkspaceFile = {request_id:"owned",original_name:"",expected_bytes:0,state:"ready"};
  vi.mocked(workspace.workspaceUsage).mockResolvedValue({used_bytes:0,limit_bytes:50000,used_files:0,file_bytes:10000});
  vi.mocked(workspace.listFiles).mockImplementation(async owner => {
    expect(owner).toBe("owner");
    return stored ? [row, {...row, request_id:"other-editor", original_name:"avy-design--studio-produse--other.json"}] : [];
  });
  vi.mocked(workspace.uploadFile).mockImplementation(async (owner, id, file) => {
    expect(owner).toBe("owner");
    row.request_id=id;
    row.original_name=file.name;
    row.expected_bytes=file.size;
    stored=file;
    return row;
  });
  vi.mocked(workspace.readWorkspaceFile).mockImplementation(async (owner, reference) => {
    expect(owner).toBe("owner");
    expect(reference).toEqual(row);
    const reader = new FileReader();
    const content = new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
    });
    reader.readAsText(stored!);
    return Object.assign(stored!, { text: () => content });
  });
  const fields={name:"Meniul casei", lines:"Cafea · 10 RON", layout:"botanical"};
  const props={service:"meniu-digital", lang:"ro" as const, fields, onOpen:vi.fn(), busy:false, lock:vi.fn()};
  const view=render(<DesignWorkspace {...props} />);
  fireEvent.click(screen.getByRole("button",{name:"Versiuni în Workspace privat"}));
  fireEvent.click(await screen.findByRole("button",{name:"Salvează o versiune în cont"}));
  await waitFor(() => expect(workspace.uploadFile).toHaveBeenCalledTimes(1));
  view.rerender(<DesignWorkspace {...props} fields={{}} />);
  const open=await screen.findAllByRole("button",{name:"Deschide versiunea"});
  expect(open).toHaveLength(1);
  fireEvent.click(open[0]);
  await waitFor(() => expect(props.onOpen).toHaveBeenCalledWith(expect.objectContaining(fields)));
});
