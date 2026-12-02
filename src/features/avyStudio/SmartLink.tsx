import { useEffect, useRef, useState } from "react";
import { calendarText, fold } from "@/shared/calendarFiles";
import { useAuth } from "@/hooks/useAuth";
import { downloadStudioFile } from "./downloadStudioFile";
import { studioFetch, studioProject } from "./studioFetch";

import type { ShareService } from "./registry";
type TextPage = { title: string; content: string };
type SavedLink = TextPage & { id: string; revision: number };

const labels = {
  "meniu-digital": [
    "Meniu prin QR",
    "QR menu",
    "Numele localului",
    "Restaurant name",
    "Preparate, prețuri și ingrediente",
    "Dishes, prices and ingredients",
  ],
  "carte-de-vizita": [
    "Smart Card prin QR",
    "QR smart card",
    "Nume sau companie",
    "Name or company",
    "Rol și date de contact publice",
    "Role and public contact details",
  ],
  "pasaport-produs": [
    "Pașaport prin QR",
    "QR product passport",
    "Denumirea produsului",
    "Product name",
    "Model, materiale și îngrijire",
    "Model, materials and care",
  ],
} as const;

function contactLines(text: string) {
  return text.split(/\r\n|\r|\n/).map((line) => {
    const value = line.trim();
    if (/^[^\s@,;:<>]+@[^\s@,;:<>]+\.[^\s@,;:<>]+$/.test(value))
      return {
        line,
        field: "EMAIL",
        value,
        href: "mailto:" + encodeURIComponent(value),
      };
    if (/^\+?[0-9][0-9 ().-]{5,24}$/.test(value)) {
      const phone = value.replace(/[ ().-]/g, "");
      return { line, field: "TEL", value: phone, href: "tel:" + phone };
    }
    return { line, field: null, value, href: null };
  });
}
export function SharedPage({
  service,
  id,
  ro,
}: {
  service: ShareService;
  id: string;
  ro: boolean;
}) {
  const key = import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY;
  const [page, setPage] = useState<TextPage | null>(null);
  const [status, setStatus] = useState<"loading" | "missing" | "error">(
    "loading",
  );
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setStatus("loading");
    setPage(null);
    async function read() {
      if (!key || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) {
        setStatus("missing");
        return;
      }
      try {
        const response = await fetch(
          studioProject + "/rest/v1/rpc/avy_studio_read_link",
          {
            method: "POST",
            credentials: "omit",
            cache: "no-store",
            redirect: "error",
            signal: controller.signal,
            headers: { apikey: key, "Content-Type": "application/json" },
            body: JSON.stringify({ p_id: id, p_service: service }),
          },
        );
        if (!response.ok) throw Error();
        const [row] = (await response.json()) as TextPage[];
        if (!controller.signal.aborted) {
          if (row) setPage(row);
          else setStatus("missing");
        }
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }
    void read();
    return () => controller.abort();
  }, [id, service, attempt, key]);
  return (
    <main className="mx-auto my-12 max-w-xl rounded-2xl border bg-card p-6 sm:p-10">
      <p className="text-sm text-muted-foreground">
        AVY Studio · {labels[service][ro ? 0 : 1]}
      </p>
      <h1 className="my-4 break-words font-display text-3xl font-bold">
        {page?.title ??
          (status === "loading"
            ? ro
              ? "Se încarcă…"
              : "Loading…"
            : status === "missing"
              ? ro
                ? "Link indisponibil"
                : "Link unavailable"
              : ro
                ? "Pagina nu s-a încărcat"
                : "Page could not be loaded")}
      </h1>
      {page && (
        <div className="whitespace-pre-wrap break-words">
          {service === "carte-de-vizita"
            ? contactLines(page.content).map((row, i) => (
                <div key={i}>
                  {row.href ? (
                    <a className="underline" href={row.href}>
                      {row.line}
                    </a>
                  ) : (
                    row.line || " "
                  )}
                </div>
              ))
            : page.content}
        </div>
      )}
      {page && service === "carte-de-vizita" && (
        <button
          type="button"
          className="mt-4 min-h-11 rounded-xl border px-4"
          onClick={() => {
            const text =
              [
                "BEGIN:VCARD",
                "VERSION:3.0",
                "N:;" +
                  calendarText(page.title.replace(/[\r\n]+/g, " ")) +
                  ";;;",
                "FN:" + calendarText(page.title.replace(/[\r\n]+/g, " ")),
                ...contactLines(page.content).flatMap((row) =>
                  row.field ? [row.field + ":" + calendarText(row.value)] : [],
                ),
                "NOTE:" + calendarText(page.content.replace(/\r/g, "\n")),
                "END:VCARD",
              ]
                .map(fold)
                .join("\r\n") + "\r\n";
            downloadStudioFile(
              "smart-card.vcf",
              new Blob([text], { type: "text/vcard;charset=utf-8" }),
            );
          }}
        >
          {ro ? "Salvează contactul (.vcf)" : "Save contact (.vcf)"}
        </button>
      )}
      {status === "error" && (
        <button
          className="min-h-11 underline"
          onClick={() => setAttempt(attempt + 1)}
        >
          {ro ? "Reîncearcă" : "Try again"}
        </button>
      )}
    </main>
  );
}

export function SmartLink({
  service,
  ro,
  source,
}: {
  service: ShareService;
  ro: boolean;
  source?: TextPage;
}) {
  const { user, isStaff } = useAuth();
  if (
    !import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY?.startsWith(
      "sb_publishable_",
    ) ||
    import.meta.env.VITE_STUDIO_PUBLIC_LINKS_ENABLED !== "true" ||
    !user ||
    isStaff
  )
    return null;
  return (
    <Publisher
      key={user.id + service}
      owner={user.id}
      service={service}
      ro={ro}
      source={source}
    />
  );
}
function Publisher({
  service,
  ro,
  owner,
  source,
}: {
  service: ShareService;
  ro: boolean;
  owner: string;
  source?: TextPage;
}) {
  const t = (a: string, b: string) => (ro ? a : b);
  const [expanded, setExpanded] = useState(()=>typeof window!=="undefined" && window.location.hash==="#smart-links");
  const [rows, setRows] = useState<SavedLink[] | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [selected, setSelected] = useState<SavedLink | null>(null);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const operation = useRef<AbortController | null>(null);
  const draftId = useRef("");
  const [loadError, setLoadError] = useState(false);
  useEffect(() => () => operation.current?.abort(), []);
  useEffect(() => {
    if (!expanded) return;
    const c = new AbortController();
    setLoadError(false);
    setRows(null);
    studioFetch(
      "/rest/v1/avy_studio_public_links?select=id,title,content,revision&order=title,id&active=eq.true&owner_id=eq." +
        encodeURIComponent(owner) +
        "&service=eq." +
        service,
      { signal: c.signal },
    )
      .then(async (r) => {
        if (!r.ok) throw Error();
        return (await r.json()) as SavedLink[];
      })
      .then((list) => {
        if (!c.signal.aborted) setRows(list);
      })
      .catch(() => {
        if (!c.signal.aborted) setLoadError(true);
      });
    return () => c.abort();
  }, [expanded, owner, service, refresh]);
  function edit(row: SavedLink | null) {
    setSelected(row);
    setTitle(row?.title ?? "");
    setContent(row?.content ?? "");
    draftId.current = "";
    setConfirmRevoke(false);
    setMessage("");
  }
  async function write(revoke: boolean) {
    if (operation.current || (revoke && !selected)) return;
    if (!draftId.current) draftId.current = crypto.randomUUID();
    const id = selected?.id ?? draftId.current;
    const c = new AbortController();
    operation.current = c;
    setBusy(true);
    setMessage("");
    try {
      const r = await studioFetch("/rest/v1/rpc/avy_studio_write_link", {
        method: "POST",
        signal: c.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          p_id: id,
          p_owner: owner,
          p_service: service,
          p_revision: selected?.revision ?? 0,
          p_revoke: revoke,
          p_title: title.trim(),
          p_content: content.trim(),
        }),
      });
      if (!r.ok) throw Error();
      const revision = await r.json();
      if (
        typeof revision !== "number" ||
        !Number.isInteger(revision) ||
        revision < 1
      )
        throw Error();
      if (c.signal.aborted) return;
      edit(
        revoke
          ? null
          : { id, revision, title: title.trim(), content: content.trim() },
      );
      setMessage(
        revoke
          ? t("Link dezactivat.", "Link disabled.")
          : t(
              "Versiunea este publicată. Poți distribui linkul sau codul QR.",
              "Published. You can share the link or QR code.",
            ),
      );
      setRefresh((n) => n + 1);
    } catch {
      if (!c.signal.aborted)
        setMessage(
          t(
            "Modificarea nu a fost confirmată. Reîncarcă lista și verifică versiunea salvată.",
            "Change not confirmed. Refresh the list and check the saved version.",
          ),
        );
    } finally {
      if (!c.signal.aborted) setBusy(false);
      operation.current = null;
    }
  }
  const link = selected
    ? window.location.origin +
      window.location.pathname +
      "#avy-link=" +
      selected.id
    : "";
  async function qr() {
    try {
      const { default: qrcode } = await import("qrcode-generator");
      const code = qrcode(0, "M");
      code.addData(link);
      code.make();
      downloadStudioFile(
        service + "-qr.svg",
        new Blob(
          [code.createSvgTag({ cellSize: 6, margin: 24, scalable: true })],
          { type: "image/svg+xml" },
        ),
      );
    } catch {
      setMessage(
        t("Codul QR nu s-a generat.", "Could not generate the QR code."),
      );
    }
  }
  const button =
    "min-h-11 rounded-xl border px-4 font-medium disabled:opacity-50";
  return (
    <details id="smart-links" open={expanded}
      className="my-5 max-w-3xl rounded-xl border bg-card p-5"
      onToggle={(e) => setExpanded(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-semibold">
        {labels[service][ro ? 0 : 1]}
      </summary>
      {expanded && (
        <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-4">
          <p>
            {t(
              "Oricine are linkul poate citi textul publicat. Poți actualiza textul fără să retipărești codul QR.",
              "Anyone with the link can read the published text. Update the text without reprinting the QR code.",
            )}
          </p>
          {loadError && (
            <p role="alert">
              {t("Lista nu s-a încărcat.", "Could not load your links.")}
            </p>
          )}
          <button
            type="button"
            className={button + " justify-self-start"}
            onClick={() => setRefresh((n) => n + 1)}
          >
            {t("Reîncarcă lista", "Refresh list")}
          </button>
          {rows && (
            <label className="grid gap-1">
              {t("Pagina de editat", "Page to edit")}
              <select
                value={selected?.id ?? ""}
                onChange={(e) =>
                  edit(rows.find((row) => row.id === e.target.value) ?? null)
                }
                className="rounded border bg-background p-2"
              >
                <option value="">{t("Pagină nouă", "New page")}</option>
                {rows.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {selected && (
            <button
              type="button"
              className={button + " justify-self-start"}
              onClick={() =>
                edit(rows?.find((row) => row.id === selected.id) ?? null)
              }
            >
              {t("Reia versiunea salvată", "Load saved version")}
            </button>
          )}
          {source?.title.trim() && source.content.trim() && (
            <button
              type="button"
              className={button}
              onClick={() => {
                setTitle(source.title);
                setContent(source.content);
              }}
            >
              {t("Preia datele din fișă", "Use details from the sheet")}
            </button>
          )}
          <label className="grid gap-1">
            {labels[service][ro ? 2 : 3]}
            <input
              maxLength={150}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded border bg-background p-2"
            />
          </label>
          <label className="grid gap-1">
            {labels[service][ro ? 4 : 5]}
            <textarea
              rows={5}
              maxLength={4000}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="rounded border bg-background p-2"
            />
          </label>
          <button
            type="button"
            className={button}
            disabled={
              !rows ||
              !title.trim() ||
              !content.trim() ||
              title.length > 150 ||
              content.length > 4000
            }
            onClick={() => void write(false)}
          >
            {t("Publică textul de mai sus", "Publish the text above")}
          </button>
          {selected && (
            <div className="flex flex-wrap items-center gap-3">
              <a
                className="break-all underline"
                href={link}
                target="_blank"
                rel="noreferrer"
              >
                {t("Deschide pagina publică", "Open public page")}
              </a>
              <button
                type="button"
                className={button}
                onClick={() => void qr()}
              >
                {t("Descarcă QR (SVG)", "Download QR (SVG)")}
              </button>
              <button
                type="button"
                className={button}
                onClick={() =>
                  confirmRevoke ? void write(true) : setConfirmRevoke(true)
                }
              >
                {confirmRevoke
                  ? t("Confirm dezactivarea linkului", "Confirm disabling link")
                  : t("Dezactivează linkul", "Disable link")}
              </button>
              {confirmRevoke && (
                <button
                  type="button"
                  className={button}
                  onClick={() => setConfirmRevoke(false)}
                >
                  {t("Anulează", "Cancel")}
                </button>
              )}
            </div>
          )}
          {message && <p role="status">{message}</p>}
        </fieldset>
      )}
    </details>
  );
}
