import { studioFetch } from "./studioFetch";

export async function createStudioDocument(owner: string, id: string, title: string, body: string, signal: AbortSignal) {
  const response = await studioFetch("/rest/v1/rpc/avy_studio_create_document?select=id%2Ctitle%2Cbody%2Crevision", {
    method: "POST", signal, headers: { "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ p_owner: owner, p_id: id, p_title: title, p_body: body }),
  });
  if (!response.ok) throw new Error("Document creation could not be confirmed");
  const rows: { id: string; title: string; body: string; revision: number }[] = await response.json();
  return rows[0];
}
