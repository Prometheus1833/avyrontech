import { familyRecords, type FamilyMember } from "./familyTree";
import { passportOutlines } from "./documentStarters";
import { documentLayouts, isDocumentLayout, type DocumentLayout } from "./documentLayouts";
import { lazy, Suspense, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import WorkspaceVersions from "./WorkspaceVersions";
import { useFreeExport } from "./freeExportContext";
import {
  documentFormat,
  familyArchiveToBook,
  validAlbumPhotos,
  parseServiceDocument,
  serviceDocuments,
  type DocumentService,
  type ServiceDocument,
} from "./serviceDocuments";

const FamilyTreeEditor = lazy(() => import("./FamilyTreeEditor"));

const artifactLabels: Partial<Record<DocumentService, readonly [string, string, string, string]>> = {
  "pasaport-locuinta": ["Numele dosarului", "Home record name", "Adaugă echipamentele în dosar, apoi completează garanția și reviziile acolo unde le ai.", "Add equipment to the record, then fill in warranty and maintenance details where available."],
  "pasaport-lucrare": ["Numele lucrării", "Project name", "Grupează etapele și materialele pentru predare, în ordinea în care vor fi verificate.", "Organise stages and materials in the order they will be checked at handover."],
  "identificare-animale": ["Titlul profilului", "Profile title", "Alege semne distinctive și datele de contact pe care vrei să le faci publice dacă animalul se pierde.", "Choose distinguishing marks and the contact information you are willing to share if the pet goes missing."],
  "card-digital-urgenta": ["Titlul cardului", "Card title", "Adaugă persoanele desemnate în ordinea în care pot fi contactate.", "Add designated contacts in the order they should be contacted."],
  "arhiva-familiei": ["Numele arhivei", "Archive name", "Leagă membrii familiei și adună fotografiile și amintirile în paginile arhivei.", "Connect family members and collect photographs and memories in your archive."],
  "carti-personalizate-copii": ["Titlul cărții", "Book title", "Scrie o poveste pe fiecare pagină sau pornește dintr-o arhivă de familie. Adaugă fotografiile și activitățile cititorului.", "Write a story on each page or start from your family archive. Add photographs and reader activities."],
  "cadouri-digitale": ["Numele cadoului", "Gift name", "Adaugă câte o dedicație pentru fiecare persoană care contribuie și verifică ordinea mesajelor.", "Add one dedication for each contributor and review the order of the messages."],
  "pagini-comemorative": ["Titlul albumului", "Album title", "Adaugă amintirile în ordinea lecturii. Verifică numele, datele și acordul familiei înainte de distribuire.", "Arrange memories in reading order. Check names, dates, and the family's permission before sharing."],
  "carduri-fidelitate": ["Numele programului", "Programme name", "Înregistrează punctele câștigate cu plus și punctele folosite cu minus. Soldul se calculează separat pentru fiecare cod de card.", "Enter points earned as positive numbers and points spent as negative numbers. Each card has its own balance."],
};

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
  const [photos,setPhotos] = useState<(string|null)[]>([]);
  const [family, setFamily] = useState<FamilyMember[]>([]);
  const familyAlbum = service === "arhiva-familiei" || service === "carti-personalizate-copii";
  const album = documentFormat(service) === "epub";
  const [outlineIndex, setOutlineIndex] = useState(0);
  const [entries, setEntries] = useState<string[][]>(() => [emptyRow()]);
  const [showPreview, setShowPreview] = useState(false);
  const [notice, setNotice] = useState("");
  const [reading, setReading] = useState(false);
  const readingFile = useRef(false);
  const t = (romanian: string, english: string) => (ro ? romanian : english);
  const hasContent = family.length > 0 || photos.some(Boolean) || entries.some((row) => row.some((value) => value.trim()));
  const emergency = service === "card-digital-urgenta";
  const validPhone = (value: string) => /^\+?[0-9 ().-]{6,30}$/.test(value.trim()) && /^\d{6,15}$/.test(value.replace(/\D/g, ""));
  const loyalty = service === "carduri-fidelitate";
  const pointsValid = (value: string) => /^[+-]?\d{1,8}$/.test(value.trim());
  const balances = new Map<string, number>();
  let incompleteBalance = false;
  if (loyalty) for (const [card, , points] of entries) {
    if (!card.trim()) continue;
    if (pointsValid(points)) balances.set(card.trim(), (balances.get(card.trim()) ?? 0) + Number(points));
    else incompleteBalance = true;
  }
  const treeOnly = family.length > 0 && !photos.some(Boolean) && entries.every(row => row.every(value => !value.trim()));
  const complete = !!title.trim() && (treeOnly || entries.every(row => row[0].trim() && (!emergency || validPhone(row[1]))));
  const state: ServiceDocument = { version: 1, service, title, entries, ...(family.length && {family}), ...(photos.some(Boolean) && {photos:entries.map((_,i)=>photos[i] ?? null)}), ...(documentLayout !== "classic" && {layout: documentLayout}) };
  const documentName = layout.document[lang];
  const labels = artifactLabels[service];
  const outlines = passportOutlines[service];
  const starterRows = outlines?.[outlineIndex]?.rows[lang] ?? [];

  const htmlAction = ({
    "cadouri-digitale": t("Descarcă albumul pentru browser", "Download your gift album for the browser"),
    "pagini-comemorative": t("Descarcă albumul de amintiri", "Download the remembrance album"),
    "pasaport-locuinta": t("Descarcă dosarul pentru tipărire", "Download the printable home record"),
    "identificare-animale": t("Descarcă fișa animalului", "Download the pet profile"),
    "card-digital-urgenta": t("Descarcă fișa de urgență", "Download the emergency sheet"),
    "carduri-fidelitate": t("Descarcă registrul pentru tipărire", "Download the printable register"),
  } as Partial<Record<DocumentService, string>>)[service] ?? t("Descarcă documentul HTML", "Download HTML document");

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
    if (family.length) {
      add(doc.body, "h2", t("Arbore genealogic", "Family tree"));
      for (const {title, parents, generation} of familyRecords(family, ro)) {
        add(doc.body, "p", t("Generația ", "Generation ") + generation + " · " + title + (parents ? " · " + t("Părinți", "Parents") + " · " + parents : ""));
      }
    }
    for (const [index,row] of entries.entries()) {
      if (!photos[index] && !row.some(value=>value.trim())) continue;
      const section = doc.createElement("section");
      doc.body.appendChild(section);
      add(section, "h2", row[0].trim());
      if (photos[index]) {
        const image = doc.createElement("img");
        image.alt = row[0].trim();
        image.src = "data:image/jpeg;base64,"+photos[index];
        image.style.cssText = "display:block;max-width:100%;max-height:70vh;object-fit:contain;margin:1rem auto";
        section.appendChild(image);
      }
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
  async function addPhoto(file: File | undefined, index: number) {
    if (!file || readingFile.current) return;
    readingFile.current = true;
    setReading(true);
    try {
      if (!["image/jpeg","image/png","image/webp"].includes(file.type)) throw Error();
      const {readTravelMedia} = await import("./travelAlbum");
      const photo = await readTravelMedia(file);
      if (photo?.type !== "image/jpeg") throw Error();
      const next = entries.map((_,i)=>i===index ? photo.data : photos[i] ?? null);
      if (!validAlbumPhotos(next,entries.length)) throw Error();
      setPhotos(next);
      setNotice(t("Fotografia a fost adăugată.", "Photo added."));
    } catch {
      setNotice(t("Alege o fotografie JPG, PNG sau WebP de cel mult 8 MB. Dacă albumul este plin, elimină o imagine sau alege o rezoluție mai mică.", "Choose a JPG, PNG or WebP up to 8 MB. If the album is full, remove a photo or choose a smaller image."));
    } finally {
      readingFile.current = false;
      setReading(false);
    }
  }

  async function restore(file?: File, fromFamilyArchive = false) {
    if (!file || readingFile.current) return;
    readingFile.current = true;
    setReading(true);
    try {
      if (file.size > 2500000) throw Error();
      const text = await file.text();
      const saved = fromFamilyArchive ? familyArchiveToBook(text) : parseServiceDocument(text, service);
      setFamily(saved.family ?? []);
      setDocumentLayout(saved.layout ?? "classic");
      setTitle(saved.title);
      setEntries(saved.entries);
      setPhotos(saved.photos ?? []);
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
        {labels?.[lang + 2] ?? t("Adaugă informațiile pe care vrei să le incluzi și verifică rezultatul în previzualizare.", "Add the details you want to include and check the result in the preview.")}
      </p>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <button type="button" className={button} aria-expanded={showPreview} aria-controls="studio-document-preview"
          onClick={() => setShowPreview(open => !open)}>
          {showPreview ? t("Închide previzualizarea", "Close preview") : t("Vezi previzualizarea", "Preview")}
        </button>
      </div>
      <div id="studio-document-preview" hidden={!showPreview} className="mb-5">
        {showPreview && <iframe title={t("Previzualizare pentru tipărire", "Print preview")} sandbox="" srcDoc={documentHtml()}
          className="h-80 w-full rounded-xl border bg-white" />}
      </div>
      <fieldset disabled={reading} className="grid min-w-0 grid-cols-1 gap-4">
        <label className="grid min-w-0 grid-cols-1 gap-1">
          {labels?.[lang] ?? t("Titlul documentului", "Document title")}
          <input
            className="rounded-lg border bg-background p-3"
            value={title}
            maxLength={180}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        {familyAlbum && <Suspense fallback={null}><FamilyTreeEditor people={family} onChange={setFamily} ro={ro}/></Suspense>}
        {service === "carti-personalizate-copii" && !title && !hasContent && <label className="grid gap-1">
          {t("Importă poveștile, fotografiile și arborele din arhiva de familie (JSON)", "Import stories, photos and the family tree from your archive (JSON)")}
          <input type="file" accept=".json,application/json" onChange={event => {
            const file=event.target.files?.[0]; event.target.value=""; void restore(file,true);
          }} />
        </label>}
        {!hasContent && outlines && <label className="grid gap-1">
          {t("Rubrici pentru acest dosar", "Sections for this record")}
          <select className="min-h-11 rounded-lg border bg-background px-3" value={outlineIndex}
            onChange={event => setOutlineIndex(Number(event.target.value))}>
            {outlines.map((outline, index) => <option key={outline.name[1]} value={index}>{outline.name[lang]}</option>)}
          </select>
        </label>}
        {!hasContent && outlines && <button type="button" className={button + " justify-self-start"} onClick={() => {
          setTitle(current => current || documentName);
          setEntries(starterRows.map(first => [first, ...emptyRow().slice(1)]));
          setNotice(t("Rubricile sunt gata de completat.", "The sections are ready to fill in."));
        }}>{t("Adaugă rubricile", "Add sections")}</button>}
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
                {(j === 0 || emergency && j === 1) && " *"}
                {j === 0 || label[1] === "Phone" || (loyalty && j === 2) ? (
                  <input
                    type={label[1] === "Phone" ? "tel" : "text"}
                    required={j === 0 || emergency && j === 1}
                    aria-invalid={emergency && j === 1 && row[j].trim() && !validPhone(row[j]) ? true : undefined}
                    maxLength={j === 0 ? 180 : loyalty ? 2000 : 30}
                    value={row[j]}
                    className="min-h-11 rounded-lg border bg-background px-3"
                    onChange={event => setEntries(current => current.map((entry, n) =>
                      n === i ? entry.map((value, k) => k === j ? event.target.value : value) : entry))}
                  />
                ) : (
                  <textarea rows={2} maxLength={2000} value={row[j]} className="rounded-lg border bg-background p-2"
                    onChange={event => setEntries(current => current.map((entry, n) =>
                      n === i ? entry.map((value, k) => k === j ? event.target.value : value) : entry))}
                  />
                )}
              </label>
            ))}
            {album && <div className="grid gap-2">
              <label className="grid gap-1">{t("Fotografie pentru această pagină","Photo for this page")}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="min-w-0 max-w-full" onChange={event=>{
                  const file=event.target.files?.[0]; event.target.value=""; void addPhoto(file,i);
                }}/>
              </label>
              {photos[i] && <>
                <img src={"data:image/jpeg;base64,"+photos[i]} alt={row[0]} className="max-h-48 max-w-full rounded-lg object-contain"/>
                <button type="button" className={button+" justify-self-start"} onClick={()=>setPhotos(photos.map((photo,n)=>n===i?null:photo))}>{t("Elimină fotografia","Remove photo")}</button>
              </>}
            </div>}
            {entries.length > 1 && (
              <div className="flex flex-wrap justify-end gap-2">
                {i > 0 && <button type="button" className={button} onClick={() => {
                  const next = [...entries];
                  [next[i - 1], next[i]] = [next[i], next[i - 1]];
                  const reordered = entries.map((_,n)=>photos[n] ?? null);
                  [reordered[i-1],reordered[i]]=[reordered[i],reordered[i-1]];
                  setPhotos(reordered);
                  setEntries(next);
                  setNotice(t("Ordinea a fost actualizată.", "Order updated."));
                }}>{t("Mută mai sus", "Move up")} · {layout.entry[lang]} {i + 1}</button>}
                <button className={button} type="button" onClick={() => {setEntries(entries.filter((_, n) => n !== i)); setPhotos(photos.filter((_,n)=>n!==i));}}>
                  {t("Elimină", "Remove")} · {i + 1}
                </button>
              </div>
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
        {loyalty && hasContent && <section aria-label={t("Solduri pe card", "Card balances")} className="rounded-xl bg-muted p-4">
          <h3 className="font-semibold">{t("Solduri pe card", "Card balances")}</h3>
          {incompleteBalance ? <p>{t("Completează punctele fiecărei operațiuni ca număr întreg cu semn pentru a vedea soldurile.", "Enter a signed whole number for each transaction to see the balances.")}</p> :
            <dl>{Array.from(balances, ([card, balance]) => <div key={card} className="flex flex-wrap justify-between gap-2 border-b py-2"><dt>{card}</dt><dd>{balance} {t("puncte", "points")}</dd></div>)}</dl>}
        </section>}
        {emergency && entries.some(row => !validPhone(row[1])) && (
          <p className="text-sm text-muted-foreground">{t("Pentru export, completează un număr de telefon valid pentru fiecare contact.", "To export, enter a valid phone number for each contact.")}</p>
        )}
        <div className="flex flex-wrap gap-2" aria-label={t("Salvare și export", "Save and export")}>
          <button
            type="button"
            disabled={!complete}
            className={button}
            onClick={exportHtml}
          >
            {htmlAction}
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
              setPhotos(doc.photos ?? []);
              setFamily(doc.family ?? []);
            }}
          />
        )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
