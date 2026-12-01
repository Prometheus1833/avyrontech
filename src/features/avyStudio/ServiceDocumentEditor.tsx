import { documentStarters } from "./documentStarters";
import { documentLayouts, isDocumentLayout, type DocumentLayout } from "./documentLayouts";
import { useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import WorkspaceVersions from "./WorkspaceVersions";
import { useFreeExport } from "./freeExportContext";
import {
  documentFormat,
  parseServiceDocument,
  serviceDocuments,
  type DocumentService,
  type ServiceDocument,
} from "./serviceDocuments";

export default function ServiceDocumentEditor({
  service,
  ro,
}: {
  service: DocumentService;
  ro: boolean;
}) {
  const { user } = useAuth();
  return (
    <Editor key={service + (user?.id ?? "guest")} service={service} ro={ro} />
  );
}
function Editor({ service, ro }: { service: DocumentService; ro: boolean }) {
  const { user, isStaff } = useAuth();
  const exportFile = useFreeExport();
  const layout = serviceDocuments[service];
  const lang = ro ? 0 : 1;
  const emptyRow = () => layout.fields.map(() => "");
  const [documentLayout, setDocumentLayout] = useState<DocumentLayout>("classic");
  const [title, setTitle] = useState("");
  const [entries, setEntries] = useState<string[][]>(() => [emptyRow()]);
  const [showPreview, setShowPreview] = useState(false);
  const [notice, setNotice] = useState("");
  const [reading, setReading] = useState(false);
  const readingFile = useRef(false);
  const t = (romanian: string, english: string) => (ro ? romanian : english);
  const hasContent = entries.some((row) => row.some((value) => value.trim()));
  const complete = !!title.trim() && entries.every((row) => row[0].trim());
  const state: ServiceDocument = { version: 1, service, title, entries, ...(documentLayout !== "classic" && {layout: documentLayout}) };
  const documentName = layout.document[lang];

  function documentHtml() {
    const doc = document.implementation.createHTMLDocument(title.trim() || documentName);
    doc.documentElement.lang = ro ? "ro" : "en";
    const charset = doc.createElement("meta");
    charset.setAttribute("charset", "utf-8");
    doc.head.insertBefore(charset, doc.head.firstChild);
    const viewport = doc.createElement("meta");
    viewport.name = "viewport";
    viewport.content = "width=device-width, initial-scale=1";
    doc.head.appendChild(viewport);
    const style = doc.createElement("style");
    style.textContent =
      "body{max-width:48rem;margin:2rem auto;padding:0 1rem;font:1rem/1.5 system-ui;color:#17283c;overflow-wrap:anywhere}section{border-top:1px solid #abc;padding:1rem 0}dt{font-weight:bold}dd{margin:0 0 .8rem;white-space:pre-wrap}@media print{section{break-inside:avoid}h2{break-after:avoid}}";
    style.textContent += documentLayouts[documentLayout].css;
    doc.head.appendChild(style);
    function add(parent: HTMLElement, tag: string, text: string) {
      const node = doc.createElement(tag);
      node.textContent = text;
      parent.appendChild(node);
    }
    add(doc.body, "p", "AVY Studio · " + documentName);
    add(doc.body, "h1", title.trim() || documentName);
    for (const row of entries.filter(row => row.some(value => value.trim()))) {
      const section = doc.createElement("section");
      doc.body.appendChild(section);
      add(section, "h2", row[0].trim());
      const list = doc.createElement("dl");
      section.appendChild(list);
      layout.fields.forEach((label, index) => {
        if (index && row[index].trim()) {
          add(list, "dt", label[lang]);
          add(list, "dd", row[index].trim());
        }
      });
    }
    return "<!doctype html>\n" + doc.documentElement.outerHTML;
  }

  function exportHtml() {
    exportFile(
      service + ".html",
      new Blob([documentHtml()], {
        type: "text/html;charset=utf-8",
      }),
    );
  }

  async function exportAdditional() {
    try {
      const { additionalDocumentFile } = await import("./documentExports");
      exportFile(
        service + "." + documentFormat(service),
        additionalDocumentFile(state, ro ? "ro" : "en"),
      );
    } catch {
      setNotice(
        t("Exportul nu a putut fi generat.", "Could not generate the export."),
      );
    }
  }
  async function restore(file?: File) {
    if (!file || readingFile.current) return;
    readingFile.current = true;
    setReading(true);
    try {
      if (file.size > 2500000) throw Error();
      const saved = parseServiceDocument(await file.text(), service);
      setDocumentLayout(saved.layout ?? "classic");
      setTitle(saved.title);
      setEntries(saved.entries);
      setNotice(t("Copia a fost deschisă.", "Backup opened."));
    } catch {
      setNotice(
        t(
          "Fișierul nu este o copie validă pentru acest serviciu.",
          "This file is not a valid backup for this service.",
        ),
      );
    } finally {
      readingFile.current = false;
      setReading(false);
    }
  }
  const button =
    "min-h-11 rounded-xl border bg-background px-4 font-medium disabled:opacity-50";
  return (
    <section id="service-editor"
      aria-label={documentName}
      className="scroll-mt-24 my-8 max-w-3xl rounded-2xl border bg-card p-5 sm:p-8"
    >
      <h2 className="font-display text-3xl font-bold">{documentName}</h2>
      <p className="my-3 text-muted-foreground">
        {t(
          "Completează documentul și descarcă versiunea HTML pentru tipărire sau trimitere. Copia JSON îți permite să continui editarea mai târziu.",
          "Fill in the document and download an HTML copy to print or send. Keep a JSON backup to continue editing later.",
        )}
      </p>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <button type="button" className={button} aria-expanded={showPreview} aria-controls="studio-document-preview"
          onClick={() => setShowPreview(open => !open)}>
          {showPreview ? t("Închide previzualizarea", "Close preview") : t("Previzualizează documentul", "Preview document")}
        </button>
      </div>
      <div id="studio-document-preview" hidden={!showPreview} className="mb-5">
        {showPreview && <iframe title={t("Previzualizare pentru tipărire", "Print preview")} sandbox="" srcDoc={documentHtml()}
          className="h-80 w-full rounded-xl border bg-white" />}
      </div>
      <fieldset disabled={reading} className="grid min-w-0 grid-cols-1 gap-4">
        {!hasContent && <button type="button" className={button + " justify-self-start"} onClick={() => {
          setTitle(current => current || documentName);
          setEntries(documentStarters[service][lang].map(first => [first, ...emptyRow().slice(1)]));
          setNotice(t("Model încărcat. Poți edita fiecare rubrică.", "Outline loaded. You can edit each entry."));
        }}>{t("Pornește de la un model", "Start from an outline")}</button>}
        <label className="grid min-w-0 grid-cols-1 gap-1">
          {t("Titlul documentului", "Document title")}
          <input
            className="rounded-lg border bg-background p-3"
            value={title}
            maxLength={180}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="grid gap-1">
          {t("Machetă pentru documentul imprimabil", "Printable document layout")}
          <select className="min-h-11 rounded-lg border bg-background px-3" value={documentLayout} onChange={event => {
            if (isDocumentLayout(event.target.value)) setDocumentLayout(event.target.value);
          }}>
            {Object.entries(documentLayouts).map(([id, choice]) => <option key={id} value={id}>{ro ? choice.ro : choice.en}</option>)}
          </select>
        </label>
        {entries.map((row, i) => (
          <fieldset
            key={i}
            className="grid min-w-0 grid-cols-1 gap-3 rounded-xl border p-4"
          >
            <legend className="px-1 font-semibold">
              {layout.entry[lang]} {i + 1}
            </legend>
            {layout.fields.map((label, j) => (
              <label key={j} className="grid min-w-0 grid-cols-1 gap-1 text-sm">
                {label[lang]}
                {j === 0 && " *"}
                <textarea
                  rows={j === 0 ? 1 : 2}
                  required={j === 0}
                  maxLength={2000}
                  value={row[j]}
                  className="rounded-lg border bg-background p-2"
                  onChange={(e) =>
                    setEntries(
                      entries.map((r, n) =>
                        n === i
                          ? r.map((v, k) => (k === j ? e.target.value : v))
                          : r,
                      ),
                    )
                  }
                />
              </label>
            ))}
            {entries.length > 1 && (
              <button
                className={button + " justify-self-end"}
                type="button"
                onClick={() => setEntries(entries.filter((_, n) => n !== i))}
              >
                {t("Elimină", "Remove")} · {i + 1}
              </button>
            )}
          </fieldset>
        ))}
        <button
          type="button"
          className={button + " justify-self-start"}
          disabled={entries.length >= 50}
          onClick={() => setEntries([...entries, emptyRow()])}
        >
          {t("Adaugă", "Add")} · {layout.entry[lang]}
        </button>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!complete}
            className={button}
            onClick={exportHtml}
          >
            {t("Descarcă documentul HTML", "Download HTML document")}
          </button>
          <button
            type="button"
            className={button}
            disabled={!complete}
            onClick={() => void exportAdditional()}
          >
            {t("Descarcă", "Download")} {documentFormat(service).toUpperCase()}
          </button>
          <button
            type="button"
            disabled={!title.trim() && !hasContent}
            className={button}
            onClick={() =>
              exportFile(
                service + ".json",
                new Blob([JSON.stringify(state)], { type: "application/json" }),
              )
            }
          >
            {t("Salvează copia JSON", "Save JSON backup")}
          </button>
        </div>
        {!title && !hasContent && (
          <label className="grid min-w-0 grid-cols-1 gap-1">
            {t("Deschide o copie JSON", "Open a JSON backup")}
            <input
              className="w-full min-w-0"
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                void restore(file);
              }}
            />
          </label>
        )}
      </fieldset>
      {user &&
        !isStaff &&
        import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY?.startsWith(
          "sb_publishable_",
        ) && (
          <WorkspaceVersions
            owner={user.id}
            ro={ro}
            value={state}
            prefix={"avy-document--" + service + "--"}
            sectionId="document-workspace"
            canSave={!!title.trim() && hasContent}
            canOpen={!title && !hasContent}
            busy={reading}
            lock={setReading}
            parse={(text) => parseServiceDocument(text, service)}
            onOpen={(doc) => {
              setDocumentLayout(doc.layout ?? "classic");
              setTitle(doc.title);
              setEntries(doc.entries);
            }}
          />
        )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
