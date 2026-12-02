import { ensureStudioWorkspace, studioFetch } from "./studioFetch";

export type WorkspaceFile = {
  request_id: string;
  original_name: string;
  expected_bytes: number;
  state: "reserved" | "ready" | "rejected" | "released";
};
export const journalVersionPrefix="avy-travel--";
export function isJournalVersion(row:WorkspaceFile){
  return row.state==="ready" && row.original_name.startsWith(journalVersionPrefix) && row.original_name.endsWith(".json");
}
const bucket = "avy-studio-clients";
const fields = "request_id,original_name,expected_bytes,state";

async function checked(path: string, signal: AbortSignal, method = "GET", data?: object, prefer?: string) {
  const response = await studioFetch(path, {
    method, signal, body: data && JSON.stringify(data),
    headers: { ...(data && { "Content-Type": "application/json" }), ...(prefer && { Prefer: prefer }) },
  });
  if (!response.ok) throw new Error("Workspace request failed");
  return response;
}

export async function listFiles(owner: string, signal: AbortSignal): Promise<WorkspaceFile[]> {
  const params = new URLSearchParams({ select: fields, owner_id: "eq." + owner, state: "neq.released", order: "upload_until.desc,request_id.desc" });
  return (await checked("/rest/v1/avy_studio_files?" + params, signal)).json();
}

async function fileRpc(name: string, data: object, signal: AbortSignal): Promise<WorkspaceFile> {
  const response = await checked("/rest/v1/rpc/" + name + "?select=" + fields, signal, "POST", data);
  const result = await response.json();
  // PostgREST can represent a composite return as one object or a one-row array.
  const row: WorkspaceFile = Array.isArray(result) ? result[0] : result;
  if (!row || row.request_id !== (data as { p_request: string }).p_request) throw new Error("Missing reservation");
  return row;
}
export function syncFile(id: string, signal: AbortSignal) {
  return fileRpc("avy_studio_sync_file", { p_request: id }, signal);
}

export async function uploadFile(owner: string, id: string, file: File, signal: AbortSignal) {
  await ensureStudioWorkspace(owner, signal);
  const reserved = await fileRpc("avy_studio_reserve_file", {
    p_request: id, p_name: file.name, p_size: file.size,
  }, signal);
  if (reserved.state !== "reserved") return reserved;
  // Never overwrite. If Storage has already accepted an earlier request, sync recovers it.
  const response = await studioFetch("/storage/v1/object/" + bucket + "/" + encodeURIComponent(owner) + "/" + encodeURIComponent(id), {
    method: "POST", signal, body: file, headers: { "Content-Type": file.type || "application/octet-stream", "x-upsert": "false" },
  });
  const result = await syncFile(id, signal);
  if (!response.ok && result.state === "reserved") throw new Error("Upload was not confirmed");
  return result;
}

export type WorkspaceUsage = {used_bytes:number;limit_bytes:number;used_files:number;file_bytes:number};
export async function workspaceUsage(signal:AbortSignal):Promise<WorkspaceUsage|null>{
  const response=await checked("/rest/v1/rpc/avy_studio_file_usage",signal,"POST",{});
  const rows:WorkspaceUsage[]=await response.json();
  return rows[0]??null;
}

export async function readWorkspaceFile(owner: string, row: WorkspaceFile, signal: AbortSignal) {
  const response = await checked("/storage/v1/object/authenticated/" + bucket + "/" + encodeURIComponent(owner) + "/" + encodeURIComponent(row.request_id), signal);
  const blob = await response.blob();
  if (blob.size !== row.expected_bytes) throw new Error("Incomplete file");
  return blob;
}

export async function downloadFile(owner:string,row:WorkspaceFile,signal:AbortSignal){
  const blob=await readWorkspaceFile(owner,row,signal);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = row.original_name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function deleteFile(owner: string, id: string, signal: AbortSignal) {
  const object = owner + "/" + id;
  // A retry after a lost response may find that the object is already gone.
  const before = await syncFile(id, signal);
  if (before.state === "released") return;
  if (before.state === "reserved") throw new Error("Upload still pending");
  await checked("/storage/v1/object/" + bucket, signal, "DELETE", { prefixes: [object] });
  if ((await syncFile(id, signal)).state !== "released") throw new Error("Deletion was not confirmed");
}
