import TravelChapterSuggestions from "./TravelChapterSuggestions";
import { useAuth } from "@/hooks/useAuth";
import WorkspaceVersions from "./WorkspaceVersions";
import {journalVersionPrefix} from "./workspaceFilesApi";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useFreeExport } from "./freeExportContext";
import {
  albumHtml,
  journalBudget,
  mapLink,
  orderedStops,
  parseJournal,
  readTravelMedia,
  stopSchema,
  type Stop,
  type TravelJournal as Journal,
} from "./travelAlbum";

export default function TravelJournal({ ro }: { ro: boolean }) {
  return import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY?.startsWith(
    "sb_publishable_",
  ) || import.meta.env.VITE_TRAVEL_CHAPTERS_ENABLED === "true" ? (
    <AccountTravelJournal ro={ro} />
  ) : (
    <JournalEditor ro={ro} />
  );
}
function AccountTravelJournal({ ro }: { ro: boolean }) {
  const { user, isStaff } = useAuth();
  const owner = user && !isStaff ? user.id : undefined;
  return (
    <JournalEditor
      key={owner ?? (user ? "staff" : "guest")}
      owner={owner}
      ro={ro}
    />
  );
}
function JournalEditor({ ro, owner }: { ro: boolean; owner?: string }) {
  const exportFile = useFreeExport();
  const t = (a: string, b: string) => (ro ? a : b);
  const emptyTitle = t("Jurnalul meu de călătorie", "My travel journal");
  const [title, setTitle] = useState(emptyTitle),
    [stops, setStops] = useState<Stop[]>([]),
    [editing, setEditing] = useState<Stop | null>(null);
  const placeInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) placeInput.current?.focus();
  }, [editing]);
  const [removed, setRemoved] = useState<Stop | null>(null);
  const [selected, setSelected] = useState(new Set<string>()),
    [chapters, setChapters] = useState(false),
    [maps, setMaps] = useState(false),
    [costs, setCosts] = useState(false),
    [media, setMedia] = useState(false);
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const journal: Journal = {
    version: "avy-travel-v1",
    title: title.trim() || emptyTitle,
    stops,
  };
  const control =
    "mt-1 block w-full min-h-11 rounded-lg border bg-background px-3";
  const btn =
    "min-h-11 rounded-lg border px-4 font-medium hover:border-primary focus-visible:ring-2";
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget,
      fields = new FormData(form);
    const get = (k: string) => String(fields.get(k) ?? "").trim();
    setBusy(true);
    setMessage("");
    try {
      const file = fields.get("media");
      const attachment =
        file instanceof File && file.size
          ? await readTravelMedia(file)
          : fields.has("removeMedia")
            ? null
            : (editing?.media ?? null);
      const stop = stopSchema.parse({
        ...(get("chapter") ? { chapter: get("chapter") } : {}),
        id: editing?.id ?? crypto.randomUUID(),
        date: get("date"),
        place: get("place"),
        note: get("note"),
        currency: get("currency"),
        cost: get("cost") === "" ? null : Number(get("cost")),
        lat: get("lat") === "" ? null : Number(get("lat")),
        lon: get("lon") === "" ? null : Number(get("lon")),
        media: attachment,
      });
      const next = editing
        ? stops.map((s) => (s.id === editing.id ? stop : s))
        : [...stops, stop];
      if (
        next.length > 200 ||
        new Blob([JSON.stringify({ ...journal, stops: next })]).size >
          journalBudget
      )
        throw Error();
      setStops(next);
      setRemoved(null);
      setEditing(null);
      form.reset();
      setMessage(t("Etapă salvată în pagină.", "Stop saved on this page."));
    } catch {
      setMessage(
        t(
          "Verifică datele și perechea de coordonate. Un fișier poate avea cel mult 8 MB, iar jurnalul 24 MB și 200 de etape.",
          "Check the fields and coordinate pair. Each file can be up to 8 MB and the journal up to 24 MB and 200 stops.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  function applyJournal(saved: Journal) {
    setTitle(saved.title);
    setStops(saved.stops);
    setRemoved(null);
    setEditing(null);
    setSelected(new Set());
    setChapters(false);
    setMaps(false);
    setCosts(false);
    setMedia(false);
  }
  async function restore(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > journalBudget) throw Error();
      const saved = parseJournal(await file.text());
      applyJournal(saved);
      setMessage(
        t(
          "Jurnal redeschis pe acest dispozitiv.",
          "Journal reopened on this device.",
        ),
      );
    } catch {
      setMessage(
        t(
          "Fișierul nu este o copie validă a jurnalului AVY.",
          "Choose a valid AVY journal backup.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="service-editor" className="scroll-mt-24 mt-8 max-w-3xl space-y-6">
      <div className="rounded-2xl border bg-card p-5 sm:p-8">
        <h2 className="font-display text-2xl font-bold">AVY Travel Memories</h2>
        <p className="my-3">
          {t(
            "Notează traseul pe zile. Salvează copia JSON înainte de a închide pagina și alege ce etape intră în albumul de trimis.",
            "Record your route day by day. Save a JSON backup before closing this page and choose which stops to include in a shareable album.",
          )}
        </p>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <label className="block">
            {t("Titlul jurnalului", "Journal title")}
            <input
              className={control}
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          {!stops.length && (
            <label className="block">
              {t("Redeschide o copie JSON", "Reopen a JSON backup")}
              <input
                type="file"
                accept=".json,application/json"
                className="block w-full py-2"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  void restore(file);
                }}
              />
            </label>
          )}
          <form
            key={editing?.id ?? "new"}
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={save}
          >
            <h3 className="font-semibold sm:col-span-2">
              {editing
                ? t("Editează etapa", "Edit stop")
                : t("Adaugă o etapă", "Add a stop")}
            </h3>
            <label>
              {t("Destinație", "Destination")}
              <input
                className={control}
                ref={placeInput}
                name="place"
                required
                maxLength={120}
                defaultValue={editing?.place}
              />
            </label>
            <label>
              {t("Data vizitei", "Visit date")}
              <input
                type="date"
                name="date"
                required
                className={control}
                defaultValue={editing?.date}
              />
            </label>
            <label className="sm:col-span-2">
              {t(
                "Ce vrei să îți amintești?",
                "What would you like to remember?",
              )}
              <textarea
                className={control}
                name="note"
                maxLength={4000}
                defaultValue={editing?.note}
              />
            </label>
            <label className="sm:col-span-2">
              {t("Capitol (opțional)", "Chapter (optional)")}
              <input
                className={control}
                name="chapter"
                maxLength={80}
                defaultValue={editing?.chapter}
              />
            </label>
            <details className="sm:col-span-2">
              <summary className="cursor-pointer py-2">
                {t(
                  "Fotografie sau video, hartă și cheltuieli",
                  "Photo or video, map and expenses",
                )}
              </summary>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="sm:col-span-2">
                  {t(
                    "Fotografie sau videoclip (maximum 8 MB)",
                    "Photo or video (up to 8 MB)",
                  )}
                  <small className="block">
                    {t(
                      "Videoclipurile păstrează fișierul original și metadatele sale.",
                      "Videos keep the original file and its metadata.",
                    )}
                  </small>
                  <input
                    className="block w-full"
                    type="file"
                    name="media"
                    accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                  />
                </label>
                {editing?.media && (
                  <label>
                    <input type="checkbox" name="removeMedia" />{" "}
                    {t("Elimină fișierul", "Remove attachment")}
                  </label>
                )}
                <label>
                  {t("Latitudine", "Latitude")}
                  <input
                    className={control}
                    name="lat"
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    defaultValue={editing?.lat ?? ""}
                  />
                </label>
                <label>
                  {t("Longitudine", "Longitude")}
                  <input
                    className={control}
                    name="lon"
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    defaultValue={editing?.lon ?? ""}
                  />
                </label>
                <label>
                  {t("Sumă cheltuită", "Amount spent")}
                  <input
                    className={control}
                    type="number"
                    name="cost"
                    min="0"
                    max="99999999"
                    step=".01"
                    defaultValue={editing?.cost ?? ""}
                  />
                </label>
                <label>
                  {t("Monedă", "Currency")}
                  <select
                    className={control}
                    name="currency"
                    defaultValue={editing?.currency ?? "RON"}
                  >
                    {["RON", "EUR", "USD", "GBP"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              </div>
            </details>
            <button className={btn}>{t("Salvează etapa", "Save stop")}</button>
            {editing && (
              <button
                type="button"
                className={btn}
                onClick={() => setEditing(null)}
              >
                {t("Renunță la editare", "Cancel editing")}
              </button>
            )}
          </form>
        </fieldset>
        {removed && (
          <button
            type="button"
            className={btn + " mt-3"}
            disabled={busy}
            onClick={() => {
              setStops([...stops, removed]);
              setRemoved(null);
            }}
          >
            {t("Restabilește etapa", "Restore stop")} · {removed.place}
          </button>
        )}
        <p role="status" className="mt-3 text-sm">
          {message}
        </p>
      </div>
      {stops.length > 0 && (
        <fieldset
          disabled={busy}
          className="min-w-0 rounded-2xl border bg-card p-5 sm:p-8"
        >
          <h2 className="font-display text-2xl font-bold">
            {t("Traseul tău", "Your itinerary")}
          </h2>
          <ol className="my-4 divide-y">
            {orderedStops(stops).map((s) => (
              <li key={s.id} className="space-y-2 py-4">
                {s.chapter && (
                  <p className="text-sm font-semibold">{s.chapter}</p>
                )}
                <time className="text-sm">{s.date}</time>
                <h3 className="break-words text-xl font-semibold">{s.place}</h3>
                <p className="whitespace-pre-wrap break-words">{s.note}</p>
                {s.media &&
                  (s.media.type === "image/jpeg" ? (
                    <img
                      src={"data:" + s.media.type + ";base64," + s.media.data}
                      alt={s.place}
                      className="max-h-64 max-w-full rounded-lg"
                    />
                  ) : (
                    <video
                      controls
                      preload="none"
                      className="max-h-64 max-w-full"
                      src={"data:" + s.media.type + ";base64," + s.media.data}
                    />
                  ))}
                {s.cost !== null && (
                  <p>
                    {s.cost} {s.currency}
                  </p>
                )}
                {mapLink(s) && (
                  <a
                    className="underline"
                    href={mapLink(s)!}
                    target="_blank"
                    rel="noreferrer"
                  >
                    OpenStreetMap · {s.place}
                  </a>
                )}
                <div className="flex flex-wrap items-center gap-4">
                  <label>
                    <input
                      type="checkbox"
                      checked={selected.has(s.id)}
                      onChange={(e) => {
                        const ids = new Set(selected);
                        if (e.target.checked) ids.add(s.id);
                        else ids.delete(s.id);
                        setSelected(ids);
                      }}
                    />{" "}
                    {t("Include în album", "Include in album")} · {s.place}
                  </label>
                  <button
                    className="min-h-11 underline"
                    onClick={() => {
                      setEditing(s);
                    }}
                  >
                    {t("Editează", "Edit")} · {s.place}
                  </button>
                  <button
                    className="min-h-11 underline"
                    onClick={() => {
                      setRemoved(s);
                      setStops(stops.filter((i) => i.id !== s.id));
                      setSelected(
                        new Set([...selected].filter((id) => id !== s.id)),
                      );
                      if (editing?.id === s.id) setEditing(null);
                    }}
                  >
                    {t("Elimină", "Remove")} · {s.place}
                  </button>
                </div>
              </li>
            ))}
          </ol>
          <button
            className={btn}
            onClick={() =>
              exportFile(
                "avy-travel.json",
                new Blob([JSON.stringify(journal)], {
                  type: "application/json",
                }),
              )
            }
          >
            {t("Salvează jurnalul complet (JSON)", "Save full journal (JSON)")}
          </button>
          <h3 className="mb-2 mt-6 font-semibold">
            {t("Ce incluzi în albumul HTML?", "What goes in the HTML album?")}
          </h3>
          <p className="text-sm">
            {t(
              "Albumul conține datele, destinațiile și notele etapelor bifate. Poți adăuga și detaliile de mai jos.",
              "The album includes the dates, places and notes of selected stops. You can also include the details below.",
            )}
          </p>
          <div className="my-3 flex flex-wrap gap-4">
            <label>
              <input
                type="checkbox"
                checked={maps}
                onChange={(e) => setMaps(e.target.checked)}
              />{" "}
              {t("Coordonate și hartă", "Coordinates and map")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={costs}
                onChange={(e) => setCosts(e.target.checked)}
              />{" "}
              {t("Cheltuieli", "Expenses")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={media}
                onChange={(e) => setMedia(e.target.checked)}
              />{" "}
              {t("Fotografii și videoclipuri", "Photos and videos")}
            </label>
          </div>
          {stops.some((s) => s.chapter) && (
            <label className="mb-3 block">
              <input
                type="checkbox"
                checked={chapters}
                onChange={(e) => setChapters(e.target.checked)}
              />{" "}
              {t(
                "Include titlurile capitolelor în album",
                "Include chapter titles in the album",
              )}
            </label>
          )}
          <button
            className={btn + " disabled:opacity-50"}
            disabled={!selected.size}
            onClick={() =>
              exportFile(
                "avy-travel.html",
                new Blob(
                  [
                    albumHtml(
                      journal,
                      selected,
                      { maps, costs, media, chapters },
                      ro ? "ro" : "en",
                    ),
                  ],
                  { type: "text/html;charset=utf-8" },
                ),
              )
            }
          >
            {t("Descarcă albumul", "Download album")} ({selected.size})
          </button>
        </fieldset>
      )}
      {owner &&
        import.meta.env.VITE_TRAVEL_CHAPTERS_ENABLED === "true" &&
        stops.length >= 2 &&
        !busy &&
        !editing && (
          <TravelChapterSuggestions
            ro={ro}
            stops={stops}
            apply={(titles) => {
              setStops((current) =>
                current.map((stop) =>
                  titles.has(stop.id)
                    ? { ...stop, chapter: titles.get(stop.id) }
                    : stop,
                ),
              );
              setMessage(
                t(
                  "Capitole aplicate. Salvează jurnalul pentru a le păstra.",
                  "Chapters applied. Save your journal to keep them.",
                ),
              );
            }}
          />
        )}
      {owner &&
        import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY?.startsWith(
          "sb_publishable_",
        ) && (
          <WorkspaceVersions
            owner={owner}
            ro={ro}
            value={journal} parse={parseJournal} prefix={journalVersionPrefix} sectionId="travel-workspace" canSave={journal.stops.length>0} canOpen={!journal.stops.length}
            busy={busy}
            lock={setBusy}
            onOpen={applyJournal}
          />
        )}
    </section>
  );
}
