// @vitest-environment node
import { it, expect } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { familyRecords, parseFamilyTree } from "@/features/avyStudio/familyTree";
import { familyArchiveToBook, parseServiceDocument } from "@/features/avyStudio/serviceDocuments";
import { additionalDocumentFile } from "@/features/avyStudio/documentExports";

const elder = {id:crypto.randomUUID(), name:"Ana & Ioana", birthYear:"1940", parents:[]};
const child = {id:crypto.randomUUID(), name:"Lia", birthYear:"", parents:[elder.id]};
const archive = {service:"arhiva-familiei", version:1, title:"Album privat",
  entries:[["Iarna", "Brașov", "Povestea familiei", "Jurnal"]], family:[child, elder]};

it("orders generations independently of input order and rejects missing, duplicate and circular relationships", () => {
  expect(familyRecords(parseFamilyTree(archive.family),true).map(row=>[row.title,row.generation,row.parents]))
    .toEqual([["Ana & Ioana (1940)",1,""],["Lia",2,"Ana & Ioana"]]);
  for (const invalid of [[elder,elder], [child], [child,{...elder,parents:[child.id]}], [elder,{...child,parents:[elder.id,elder.id]}]]) {
    expect(()=>parseFamilyTree(invalid)).toThrow();
  }
});

it("keeps a family edition private to the two family editors and includes its relationships in the EPUB reading order", async () => {
  const book=familyArchiveToBook(JSON.stringify(archive));
  expect(book.entries).toEqual([["Iarna","Povestea familiei",""]]);
  expect(parseServiceDocument(JSON.stringify(book),"carti-personalizate-copii")).toEqual(book);
  expect(()=>parseServiceDocument(JSON.stringify({...archive, service:"cadouri-digitale", entries:[["a","b","c"]]}),"cadouri-digitale")).toThrow();
  const blob=additionalDocumentFile(book,"ro");
  const files=unzipSync(new Uint8Array(await blob.arrayBuffer()));
  expect(strFromU8(files["Book/package.opf"])).toContain('<itemref idref="family-tree"/><itemref idref="chapter-1"/>');
  expect(strFromU8(files["Book/family-tree.xhtml"])).toContain("Părinți · Ana &amp; Ioana");
});
