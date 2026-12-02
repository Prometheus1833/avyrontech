import { z } from "zod";
import { useFreeExport } from "./freeExportContext";
import { calendarEvent, calendarFile } from "@/shared/calendarFiles";
import { useState } from "react";

const entrySchema = z
  .object({
    id: z.string().uuid(),
    title: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[^\r\n]+$/),
    owner: z
      .string()
      .max(100)
      .regex(/^[^\r\n]*$/),
    date: z.string().date(),
    days: z.union([z.literal(1), z.literal(7), z.literal(14), z.literal(30)]),
  })
  .strict();
const archiveSchema = z
  .object({
    type: z.literal("avy-expiry-v1"),
    entries: z.array(entrySchema).max(1000),
  })
  .strict();
type Entry = z.infer<typeof entrySchema>;
export default function ExpiryCalendar({ ro }: { ro: boolean }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [notice, setNotice] = useState("");
  const exportFile = useFreeExport();
  const t = (romanian: string, english: string) => (ro ? romanian : english);
  const control =
    "mt-1 block min-h-11 w-full rounded-md border bg-background px-3";
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  function download() {
    const now = Date.now();
    const events = sorted.map((row) =>
      calendarEvent(row.id, now, row.title, row.date, {
        description: row.owner,
        reminderDays: row.days,
      }),
    );
    const blob = new Blob([calendarFile(events)], {
      type: "text/calendar;charset=utf-8",
    });
    exportFile("avy-expiry.ics", blob);
  }
  async function restore(file?: File) {
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw Error();
      const saved = archiveSchema.parse(JSON.parse(await file.text()));
      setEntries((current) => {
        const ids = new Set(current.map((row) => row.id));
        const additions = saved.entries.filter((row) => {
          if (ids.has(row.id)) return false;
          ids.add(row.id);
          return true;
        });
        return [...current, ...additions].slice(0, 1000);
      });
      setNotice(
        t(
          "Fișier citit. Am adăugat termenele noi în limita a 1.000 de poziții.",
          "File read. New deadlines were added up to the 1,000-entry limit.",
        ),
      );
    } catch {
      setNotice(
        t(
          "Alege o copie JSON salvată din calendarul AVY Studio.",
          "Choose a JSON backup saved from the AVY Studio calendar.",
        ),
      );
    }
  }
  return (
    <section id="service-editor" className="scroll-mt-24 mt-8 max-w-2xl rounded-2xl border bg-card p-6">
      <h2 className="font-display text-2xl font-bold">
        {t("Calendar de reînnoire", "Renewal calendar")}
      </h2>
      <p className="mt-3">
        {t(
          "Adaugă termenele, alege cu cât timp înainte vrei un memento și importă calendarul ICS în aplicația ta. Datele rămân în această pagină până o închizi. Alertele depind de setările aplicației de calendar.",
          "Add deadlines, choose a reminder and import the ICS file into your calendar. Entries stay on this page until you close it. Alerts depend on your calendar app’s settings.",
        )}
      </p>
      <form
        className="mt-5 grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            values = new FormData(form);
          const title = String(values.get("title")).trim(),
            owner = String(values.get("owner")).trim(),
            date = String(values.get("date"));
          if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
          const result = entrySchema.safeParse({
            id: crypto.randomUUID(),
            title,
            owner,
            date,
            days: Number(values.get("days")),
          });
          if (result.success) {
            setEntries((items) => [...items, result.data]);
            form.reset();
          }
        }}
      >
        <label>
          {t("Document sau contract", "Document or contract")}
          <input
            className={control}
            name="title"
            required
            maxLength={100}
            pattern=".*\S.*"
          />
        </label>
        <label>
          {t("Responsabil (opțional)", "Owner (optional)")}
          <input className={control} name="owner" maxLength={100} />
        </label>
        <label>
          {t("Data expirării", "Expiry date")}
          <input
            className={control}
            type="date"
            name="date"
            required
            min="0001-01-01"
            max="9999-12-31"
          />
        </label>
        <label>
          {t("Amintește-mi cu", "Remind me")}
          <select className={control} name="days" defaultValue="7">
            {[1, 7, 14, 30].map((days) => (
              <option key={days} value={days}>
                {days} {t("zile înainte", "days before")}
              </option>
            ))}
          </select>
        </label>
        <button
          className="min-h-11 rounded-md border font-semibold"
          type="submit"
          disabled={entries.length >= 1000}
        >
          {t("Adaugă termenul", "Add deadline")}
        </button>
      </form>
      <details className="mt-4">
        <summary className="cursor-pointer py-2 font-semibold">
          {t("Salvează sau redeschide lista", "Save or reopen your list")}
        </summary>
        <p className="my-2 text-sm">
          {t(
            "Păstrează o copie JSON pe dispozitiv pentru a reveni la listă. La import se adaugă doar termenele noi.",
            "Keep a JSON backup on your device to reopen the list. Import adds only new entries.",
          )}
        </p>
        <label className="block">
          {t("Deschide copia JSON", "Open JSON backup")}
          <input
            className="my-2 block w-full"
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              void restore(file);
            }}
          />
        </label>
        {entries.length > 0 && (
          <button
            className="min-h-11 underline"
            onClick={() =>
              exportFile(
                "avy-expiry.json",
                new Blob(
                  [JSON.stringify({ type: "avy-expiry-v1", entries: sorted })],
                  { type: "application/json" },
                ),
              )
            }
          >
            {t("Salvează copia JSON", "Save JSON backup")}
          </button>
        )}
        <p role="status">{notice}</p>
      </details>
      {entries.length > 0 && (
        <>
          <ul className="my-4 divide-y">
            {sorted.map((row) => (
              <li
                key={row.id}
                className="flex items-center justify-between gap-3 py-2"
              >
                <div className="min-w-0 break-words">
                  <strong>{row.title}</strong>
                  <p>
                    <time dateTime={row.date}>
                      {new Intl.DateTimeFormat(ro ? "ro-RO" : "en-GB", {
                        dateStyle: "medium",
                        timeZone: "UTC",
                      }).format(new Date(row.date + "T12:00:00Z"))}
                    </time>
                    {row.owner && " · " + row.owner}
                  </p>
                </div>
                <button
                  className="min-h-11 text-sm underline"
                  aria-label={t("Elimină ", "Remove ") + row.title}
                  onClick={() =>
                    setEntries((items) =>
                      items.filter((item) => item.id !== row.id),
                    )
                  }
                >
                  {t("Elimină", "Remove")}
                </button>
              </li>
            ))}
          </ul>
          <button
            className="min-h-11 rounded-md bg-primary px-4 font-semibold text-primary-foreground"
            onClick={() => void download()}
          >
            {t(
              "Descarcă termenele în calendar (ICS)",
              "Download deadlines for your calendar (ICS)",
            )}
          </button>
        </>
      )}
    </section>
  );
}
