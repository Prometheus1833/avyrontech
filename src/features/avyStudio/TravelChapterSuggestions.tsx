import { useEffect, useRef, useState } from "react";
import { cfAuth } from "@/lib/cfAuth";
import { parseChapters, type ChapterInput } from "@/shared/travelChapters";
import { orderedStops, type Stop } from "./travelAlbum";

type Props = {
  ro: boolean;
  stops: Stop[];
  apply: (titles: Map<string, string>) => void;
};
export default function TravelChapterSuggestions({ ro, stops, apply }: Props) {
  const t = (a: string, b: string) => (ro ? a : b);
  const [ids, setIds] = useState<string[]>([]),
    [includeNotes, setNotes] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false);
  const [draft, setDraft] = useState<{
    groups: ReturnType<typeof parseChapters>;
    snapshot: string;
  } | null>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const chosen = orderedStops(stops).filter((s) => ids.includes(s.id));
  const payload: ChapterInput = {
    lang: ro ? "ro" : "en",
    consent: true,
    includeNotes,
    stops: chosen.map(({ place, date, note }) => ({
      place,
      date,
      ...(includeNotes ? { note: note.slice(0, 300) } : {}),
    })),
  };
  const snapshot = JSON.stringify([
    chosen.map((s) => [s.id, s.chapter]),
    payload,
  ]);
  const ready = draft?.snapshot === snapshot ? draft.groups : null;
  async function suggest() {
    if (active.current || chosen.length < 2 || chosen.length > 12) return;
    const ctl = new AbortController();
    active.current = ctl;
    setError(false);
    setDraft(null);
    setBusy(true);
    try {
      const response = await cfAuth.request<{ chapters: unknown }>(
        "/api/studio/travel/chapters",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: ctl.signal,
        },
      );
      if (!ctl.signal.aborted)
        setDraft({ groups: parseChapters(response, chosen.length), snapshot });
    } catch {
      if (!ctl.signal.aborted) setError(true);
    } finally {
      active.current = null;
      if (!ctl.signal.aborted) setBusy(false);
    }
  }
  return (
    <details className="rounded-2xl border bg-card p-5">
      <summary className="cursor-pointer py-2 font-semibold">
        {t("Organizează etapele cu AI", "Organise stops with AI")}
      </summary>
      <p className="my-3">
        {t(
          "Alege între 2 și 12 etape. AVYRON trimite către Cloudflare Workers AI destinațiile și datele bifate. Vei putea revizui titlurile înainte să le aplici.",
          "Choose 2 to 12 stops. AVYRON sends the selected destinations and dates to Cloudflare Workers AI. Review the titles before applying them.",
        )}
      </p>
      <fieldset disabled={busy} className="space-y-2">
        <legend className="font-medium">
          {t("Etapele pentru sugestie", "Stops for this suggestion")}
        </legend>
        {orderedStops(stops).map((s) => (
          <label key={s.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={ids.includes(s.id)}
              disabled={!ids.includes(s.id) && chosen.length >= 12}
              onChange={(e) => {
                setDraft(null);
                setIds(
                  e.target.checked
                    ? [...ids, s.id]
                    : ids.filter((id) => id !== s.id),
                );
              }}
            />
            {s.place} · {s.date}
          </label>
        ))}
        <label className="block">
          <input
            type="checkbox"
            checked={includeNotes}
            onChange={(e) => {
              setNotes(e.target.checked);
              setDraft(null);
            }}
          />{" "}
          {t(
            "Include primele 300 de caractere din notițele fiecărei etape",
            "Include the first 300 characters of each stop’s notes",
          )}
        </label>
        {includeNotes && chosen.some((s) => s.note) && (
          <details className="text-sm">
            <summary className="cursor-pointer py-2">
              {t(
                "Vezi fragmentele care vor fi trimise",
                "Review the note excerpts to be sent",
              )}
            </summary>
            <ul className="space-y-2">
              {payload.stops
                .filter((s) => s.note)
                .map((s, i) => (
                  <li className="break-words" key={i}>
                    <strong>{s.place}</strong>
                    <p>{s.note}</p>
                  </li>
                ))}
            </ul>
          </details>
        )}
        <button
          type="button"
          className="min-h-11 rounded-lg border px-4 disabled:opacity-50"
          disabled={chosen.length < 2}
          onClick={() => void suggest()}
        >
          {t(
            "Trimite selecția și propune capitole",
            "Send selection and suggest chapters",
          )}
        </button>
      </fieldset>
      {busy && (
        <p role="status">
          {t("Se pregătește sugestia…", "Preparing suggestion…")}
        </p>
      )}
      {error && (
        <p role="alert">
          {t(
            "Sugestia nu este disponibilă acum. Poți completa capitolul când editezi o etapă.",
            "Suggestions are unavailable. You can enter a chapter when editing a stop.",
          )}
        </p>
      )}
      {ready && (
        <div className="mt-4">
          <ol>
            {ready.map((g, i) => (
              <li className="my-2" key={g.start}>
                <strong>{g.title}</strong>
                <p>
                  {chosen
                    .slice(
                      g.start - 1,
                      ready[i + 1] ? ready[i + 1].start - 1 : chosen.length,
                    )
                    .map((s) => s.place)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="min-h-11 rounded-lg border px-4"
            onClick={() => {
              const assignments = new Map<string, string>();
              ready.forEach((g, i) =>
                chosen
                  .slice(
                    g.start - 1,
                    ready[i + 1] ? ready[i + 1].start - 1 : chosen.length,
                  )
                  .forEach((s) => assignments.set(s.id, g.title)),
              );
              apply(assignments);
              setDraft(null);
            }}
          >
            {t("Aplică aceste capitole", "Apply these chapters")}
          </button>
          <button
            type="button"
            className="min-h-11 px-4 underline"
            onClick={() => setDraft(null)}
          >
            {t("Renunță", "Discard")}
          </button>
        </div>
      )}
    </details>
  );
}
