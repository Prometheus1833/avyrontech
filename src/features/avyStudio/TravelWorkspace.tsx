import { useEffect, useRef, useState } from "react";
import {
  listFiles,
  isJournalVersion,
  journalVersionPrefix as prefix,
  readWorkspaceFile,
  uploadFile,
  workspaceUsage,
  type WorkspaceFile,
  type WorkspaceUsage,
} from "./workspaceFilesApi";
import { parseJournal, type TravelJournal } from "./travelAlbum";

const maxSize = 2097152;
function versionLabel(name: string, ro: boolean) {
  const value = name.slice(prefix.length, -5);
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})Z--(.+)$/.exec(
    value,
  );
  if (!match) return value;
  const stamp = new Date(
    match[1] + "T" + match[2] + ":" + match[3] + ":" + match[4] + "Z",
  );
  return Number.isNaN(stamp.getTime())
    ? value
    : match[5] +
        " · " +
        new Intl.DateTimeFormat(ro ? "ro-RO" : "en-GB", {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(stamp);
}
type Props = {
  owner: string;
  ro: boolean;
  journal: TravelJournal;
  busy: boolean;
  lock: (value: boolean) => void;
  onOpen: (journal: TravelJournal) => void;
};
export default function TravelWorkspace({
  owner,
  ro,
  journal,
  busy,
  lock,
  onOpen,
}: Props) {
  const t = (a: string, b: string) => (ro ? a : b);
  const [expanded, setExpanded] = useState(
      () =>
        typeof window !== "undefined" &&
        window.location.hash === "#travel-workspace",
    ),
    [revision, setRevision] = useState(0);
  const [rows, setRows] = useState<WorkspaceFile[] | null>(null),
    [usage, setUsage] = useState<WorkspaceUsage | null>(null);
  const [loadError, setLoadError] = useState(false),
    [message, setMessage] = useState("");
  const pending = useRef<AbortController | null>(null);
  const last = useRef<{
    text: string;
    id: string;
    file: File;
    saved: boolean;
  } | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (!expanded) return;
    const c = new AbortController();
    setLoadError(false);
    setRows(null);
    setUsage(null);
    Promise.all([listFiles(owner, c.signal), workspaceUsage(c.signal)])
      .then(([all, capacity]) => {
        if (!c.signal.aborted) {
          setRows(all.filter(isJournalVersion));
          setUsage(capacity);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) setLoadError(true);
      });
    return () => c.abort();
  }, [expanded, revision, owner]);

  async function run(action: (signal: AbortSignal) => Promise<void>) {
    if (pending.current || busy) return;
    const c = new AbortController();
    pending.current = c;
    lock(true);
    setMessage("");
    try {
      await action(c.signal);
    } catch {
      if (!c.signal.aborted)
        setMessage(
          t(
            "Operația nu a fost confirmată. Poți reîncerca. Copia locală rămâne disponibilă.",
            "The operation could not be confirmed. You can retry or use a local backup.",
          ),
        );
    } finally {
      if (!c.signal.aborted) lock(false);
      pending.current = null;
    }
  }

  async function store(signal: AbortSignal) {
    if (!usage?.file_bytes) return;
    const text = JSON.stringify(journal);
    if (last.current?.text === text && last.current.saved) {
      const currentId = last.current.id;
      const versions = await listFiles(owner, signal);
      if (signal.aborted) return;
      if (
        !versions.some((v) => v.request_id === currentId && v.state === "ready")
      )
        last.current = null;
    }
    if (last.current?.text !== text) {
      const id = crypto.randomUUID();
      const date =
        new Date().toISOString().replace(/:/g, "-").slice(0, 19) + "Z";
      const file = new File(
        [text],
        prefix + date + "--" + journal.title.replace(/[/\\]/g, "-") + ".json",
        { type: "application/json" },
      );
      if (file.size > Math.min(maxSize, usage.file_bytes)) {
        setMessage(
          t(
            "Jurnalul depășește limita unui fișier Workspace. Salvează copia JSON pe dispozitiv.",
            "This journal exceeds the Workspace file limit. Save the JSON backup on your device.",
          ),
        );
        return;
      }
      last.current = { id, file, text, saved: false };
    }
    const current = last.current;
    if (!current.saved) {
      const row = await uploadFile(owner, current.id, current.file, signal);
      if (signal.aborted) return;
      if (row.state !== "ready") {
        if (row.state !== "reserved") last.current = null;
        throw Error("snapshot not ready");
      }
      current.saved = true;
    }
    setMessage(
      t("Versiunea este salvată în Workspace.", "Version saved in Workspace."),
    );
    setRevision((n) => n + 1);
  }
  async function open(row: WorkspaceFile, signal: AbortSignal) {
    if (row.expected_bytes <= 0 || row.expected_bytes > maxSize) throw Error();
    const blob = await readWorkspaceFile(owner, row, signal);
    const saved = parseJournal(await blob.text());
    if (signal.aborted) return;
    const text = JSON.stringify(saved);
    last.current = {
      id: row.request_id,
      file: new File([blob], row.original_name, { type: "application/json" }),
      text,
      saved: true,
    };
    onOpen(saved);
    setMessage(
      t("Versiune redeschisă din cont.", "Version reopened from your account."),
    );
  }
  return (
    <section
      id="travel-workspace"
      className="scroll-mt-24 rounded-2xl border bg-card p-5"
    >
      <button
        type="button"
        className="min-h-11 font-semibold underline"
        aria-expanded={expanded}
        disabled={busy}
        onClick={() => setExpanded(!expanded)}
      >
        {t("Versiuni în Workspace privat", "Private Workspace versions")}
      </button>
      {expanded && (
        <div className="space-y-3">
          <p className="text-sm">
            {t(
              "Poți păstra în cont o versiune completă, inclusiv fișierele media, și o poți redeschide pe alt dispozitiv. Fiecare salvare modificată creează o copie separată.",
              "Save a complete version, including media, to your account and reopen it on another device. Each changed version is saved separately.",
            )}
          </p>
          {loadError ? (
            <p role="alert">
              {t(
                "Workspace nu a putut fi încărcat.",
                "Workspace could not be loaded.",
              )}
            </p>
          ) : rows === null ? (
            <p role="status">{t("Se încarcă…", "Loading…")}</p>
          ) : (
            <>
              {usage?.file_bytes ? (
                <p className="text-sm">
                  {t("Limită pe fișier", "File limit")}:{" "}
                  {Math.min(maxSize, usage.file_bytes) / 1024} KiB ·{" "}
                  {usage.used_files}/10{" "}
                  {t("fișiere ocupate sau rezervate", "files used or reserved")}
                </p>
              ) : (
                <p>
                  {t(
                    "Încărcarea în cont este indisponibilă.",
                    "Account uploads are unavailable.",
                  )}
                </p>
              )}
              {journal.stops.length > 0 && (
                <button
                  type="button"
                  className="min-h-11 rounded-lg border px-3"
                  disabled={busy || !usage?.file_bytes}
                  onClick={() => void run(store)}
                >
                  {t(
                    "Salvează o versiune în cont",
                    "Save a version to account",
                  )}
                </button>
              )}
              {rows.length === 0 ? (
                <p>
                  {t(
                    "Nu ai versiuni de jurnal în cont.",
                    "There are no journal versions in your account.",
                  )}
                </p>
              ) : (
                <ul className="divide-y">
                  {rows.map((row) => (
                    <li
                      className="flex flex-wrap items-center justify-between gap-2 py-2"
                      key={row.request_id}
                    >
                      <span className="break-all">
                        {versionLabel(row.original_name, ro)}
                      </span>
                      {!journal.stops.length && (
                        <button
                          className="min-h-11 underline"
                          disabled={busy}
                          onClick={() => void run((s) => open(row, s))}
                        >
                          {t("Deschide versiunea", "Open version")}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {!!rows.length && !!journal.stops.length && (
                <p className="text-sm">
                  {t(
                    "Pentru a deschide altă versiune, pornește jurnalul într-o filă nouă.",
                    "Open the journal in a new tab to read another version.",
                  )}{" "}
                  <a
                    className="underline"
                    href={
                      ro
                        ? "/jurnal-calatorie"
                        : "/en/studio/memories/travel-journal"
                    }
                    rel="noopener"
                    target="_blank"
                  >
                    {t("Deschide jurnalul", "Open journal")}
                  </a>
                </p>
              )}
            </>
          )}
          <button
            type="button"
            disabled={busy}
            className="min-h-11 underline"
            onClick={() => setRevision((n) => n + 1)}
          >
            {t("Actualizează versiunile", "Refresh versions")}
          </button>
          {message && <p role="status">{message}</p>}
        </div>
      )}
    </section>
  );
}
