import { useEffect, useRef, useState } from "react";
import {
  listFiles,
  readWorkspaceFile,
  uploadFile,
  workspaceUsage,
  type WorkspaceFile,
  type WorkspaceUsage,
} from "./workspaceFilesApi";

const maxSize = 2097152;
function versionLabel(name: string, ro: boolean, prefix: string) {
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
type Props<T extends { title: string }> = {
  owner: string;
  ro: boolean;
  value: T;
  prefix: string;
  sectionId: string;
  canSave: boolean;
  canOpen: boolean;
  parse: (text: string) => T;
  busy: boolean;
  lock: (value: boolean) => void;
  onOpen: (value: T) => void;
};
export default function WorkspaceVersions<T extends { title: string }>({
  owner,
  ro,
  value,
  prefix,
  sectionId,
  canSave,
  canOpen,
  parse,
  busy,
  lock,
  onOpen,
}: Props<T>) {
  const t = (a: string, b: string) => (ro ? a : b);
  const [expanded, setExpanded] = useState(
      () =>
        typeof window !== "undefined" &&
        window.location.hash === "#" + sectionId,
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
          setRows(
            all.filter(
              (row) =>
                row.state === "ready" &&
                row.original_name.startsWith(prefix) &&
                row.original_name.endsWith(".json"),
            ),
          );
          setUsage(capacity);
        }
      })
      .catch(() => {
        if (!c.signal.aborted) setLoadError(true);
      });
    return () => c.abort();
  }, [expanded, revision, owner, prefix]);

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
            "Operația nu a fost confirmată. Reîncearcă după verificarea conexiunii.",
            "The operation could not be confirmed. Check your connection and try again.",
          ),
        );
    } finally {
      if (!c.signal.aborted) lock(false);
      pending.current = null;
    }
  }

  async function store(signal: AbortSignal) {
    if (!usage?.file_bytes) return;
    const text = JSON.stringify(value);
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
        prefix +
          date +
          "--" +
          value.title.slice(0, 160).replace(/[/\\]/g, "-") +
          ".json",
        { type: "application/json" },
      );
      if (file.size > Math.min(maxSize, usage.file_bytes)) {
        setMessage(
          t(
            "Documentul depășește limita unui fișier Workspace. Salvează copia JSON pe dispozitiv.",
            "This document exceeds the Workspace file limit. Save the JSON backup on your device.",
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
    const saved = parse(await blob.text());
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
      id={sectionId}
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
              "Poți păstra în cont o versiune completă și o poți redeschide pe alt dispozitiv. Fiecare salvare modificată creează o copie separată.",
              "Save a complete version to your account and reopen it on another device. Each changed version is saved separately.",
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
              {canSave && (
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
                    "Nu ai versiuni salvate pentru acest instrument.",
                    "There are no saved versions for this tool.",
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
                        {versionLabel(row.original_name, ro, prefix)}
                      </span>
                      {canOpen && (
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
              {!!rows.length && !canOpen && (
                <p className="text-sm">
                  {t(
                    "Pentru a deschide altă versiune, deschide editorul într-o filă nouă.",
                    "Open the editor in a new tab to read another version.",
                  )}{" "}
                  <a
                    className="underline"
                    href={window.location.pathname + window.location.search + "#" + sectionId}
                    rel="noopener"
                    target="_blank"
                  >
                    {t("Deschide editorul", "Open editor")}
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
