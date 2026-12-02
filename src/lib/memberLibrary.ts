import { cfAuth } from "./cfAuth";
import type { LibrarySection } from "@/data/bibliotecaCatalog";

export async function loadMemberLibrary() {
  const sections = await cfAuth.request<LibrarySection[]>("/api/library/catalog");
  if (!Array.isArray(sections) || sections.length === 0) throw new Error("Library unavailable");
  return sections;
}
