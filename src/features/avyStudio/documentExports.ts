import { zipSync, strToU8 } from "fflate";
import { familyRecords } from "./familyTree";
import { fold, calendarText } from "@/shared/calendarFiles";
import { csvCell, escapeMarkup } from "@/shared/digitalExportFiles";
import {
  documentFormat,
  serviceDocuments,
  type ServiceDocument,
} from "./serviceDocuments";

function xml(text: string) {
  // Export only code points permitted in XML 1.0.
  return escapeMarkup(
    Array.from(text)
      .filter((char) => {
        const n = char.codePointAt(0)!;
        return (
          n === 9 ||
          n === 10 ||
          n === 13 ||
          (n >= 32 && n <= 0xd7ff) ||
          (n >= 0xe000 && n <= 0xfffd) ||
          n >= 0x10000
        );
      })
      .join(""),
  );
}

export function additionalDocumentFile(
  doc: ServiceDocument,
  lang: "ro" | "en",
) {
  const format = documentFormat(doc.service);
  const fields = serviceDocuments[doc.service].fields.map(
    (pair) => pair[lang === "ro" ? 0 : 1],
  );
  if (format === "csv") {
    const rows = [fields, ...doc.entries].map((row) =>
      row.map(csvCell).join(","),
    );
    return new Blob(["\uFEFF", rows.join("\r\n"), "\r\n"], {
      type: "text/csv;charset=utf-8",
    });
  }
  if (format === "vcf") {
    const cards = doc.entries.map(([name, phone, language, notes]) => {
      const safe = (s: string) => calendarText(s.replace(/\r\n?/g, "\n"));
      const tel = phone.replace(/[ ().-]/g, "");
      const lines = [
        "BEGIN:VCARD",
        "VERSION:3.0",
        "N:;" + safe(name) + ";;;",
        "FN:" + safe(name),
      ];
      if (/^\+?\d{3,15}$/.test(tel)) lines.push("TEL:" + tel);
      const note = [phone, language, notes].filter(Boolean).join("\n");
      if (note) lines.push("NOTE:" + safe(note));
      return [...lines, "END:VCARD"].map(fold).join("\r\n");
    });
    return new Blob([cards.join("\r\n") + "\r\n"], {
      type: "text/vcard;charset=utf-8",
    });
  }
  const ns = 'xmlns="http://www.w3.org/1999/xhtml"';
  const base = (title: string, body: string) =>
    `<?xml version="1.0" encoding="UTF-8"?><html ${ns} xmlns:epub="http://www.idpf.org/2007/ops" lang="${lang}" xml:lang="${lang}"><head><title>${xml(title)}</title></head><body>${body}</body></html>`;
  const chapters = doc.entries.map((row, i) => ({
    id: "chapter-" + (i + 1),
    title: row[0],
    image: doc.photos?.[i],
    body: row
      .slice(1)
      .map((text, j) =>
        text.trim()
          ? `<section><h2>${xml(fields[j + 1])}</h2>${text
              .split(/\r?\n/)
              .map((line) => "<p>" + xml(line) + "</p>")
              .join("")}</section>`
          : "",
      )
      .join(""),
  }));
  if (doc.family?.length) {
    if (!doc.photos?.some(Boolean) && doc.entries.every(row => row.every(value => !value.trim()))) chapters.length = 0;
    const ro = lang === "ro";
    chapters.unshift({
      id:"family-tree", title:ro ? "Arbore genealogic" : "Family tree", image:null,
      body:"<ol>" + familyRecords(doc.family,ro).map(({title,parents,generation}) =>
        "<li>" + (ro ? "Generația " : "Generation ") + generation + " · " + xml(title) +
        (parents ? " · " + (ro ? "Părinți" : "Parents") + " · " + xml(parents) : "") + "</li>").join("") + "</ol>",
    });
  }
  const contents = lang === "ro" ? "Cuprins" : "Contents";
  const nav = base(
    doc.title,
    `<h1>${xml(doc.title)}</h1><nav epub:type="toc"><h2>${contents}</h2><ol>${chapters.map((c) => `<li><a href="${c.id}.xhtml">${xml(c.title)}</a></li>`).join("")}</ol></nav>`,
  );
  const photoManifest = chapters.filter(c=>c.image).map(c=>`<item id="photo-${c.id}" href="${c.id}.jpg" media-type="image/jpeg"/>`).join("");
  const pkg = `<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">urn:uuid:${crypto.randomUUID()}</dc:identifier><dc:title>${xml(doc.title)}</dc:title><dc:language>${lang}</dc:language><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d{3}Z$/, "Z")}</meta></metadata><manifest>${photoManifest}<item id="toc" href="contents.xhtml" media-type="application/xhtml+xml" properties="nav"/>${chapters.map((c) => `<item id="${c.id}" href="${c.id}.xhtml" media-type="application/xhtml+xml"/>`).join("")}</manifest><spine><itemref idref="toc"/>${chapters.map((c) => `<itemref idref="${c.id}"/>`).join("")}</spine></package>`;
  const archive = zipSync({
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8(
      '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="Book/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
    ),
    ...Object.fromEntries(chapters.filter(c=>c.image).map(c=>["Book/"+c.id+".jpg", Uint8Array.from(atob(c.image!), char=>char.charCodeAt(0))])),
    "Book/package.opf": strToU8(pkg),
    "Book/contents.xhtml": strToU8(nav),
    ...Object.fromEntries(
      chapters.map((c) => [
        "Book/" + c.id + ".xhtml",
        strToU8(base(c.title, "<h1>" + xml(c.title) + "</h1>" + (c.image ? `<img src="${c.id}.jpg" alt="${xml(c.title)}" style="max-width:100%;height:auto"/>` : "") + c.body)),
      ]),
    ),
  });
  return new Blob([new Uint8Array(archive).buffer], {
    type: "application/epub+zip",
  });
}
