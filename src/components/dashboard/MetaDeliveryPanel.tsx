import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  socialManagerApi,
  metaChannelNames,
  type MetaConnection,
  type MetaDelivery,
  type NativePlacement,
  type ThreadReplyControl,
  threadReplyLabels,
  type SocialContent,
} from "@/lib/socialManagerApi";
import { socialDateEpoch, socialDateInput } from "@/shared/socialEditorial";
import { platformCreativeBrief } from "@/shared/socialCreativeBrief";
import { DeliveryRow } from "./MetaDeliveryJournal";

const field =
  "mt-1 w-full rounded-lg border border-white/15 bg-[#090f20] px-3 py-2 text-sm text-slate-100";

export default function MetaDeliveryPanel({
  projectId,
  item,
  channels,
  canSchedule,
  variants = [],
}: {
  projectId: string;
  item: SocialContent;
  channels: string[];
  canSchedule: boolean;
  variants?: {
    channel: string;
    placement?: string;
    account?: string;
    altText?: string;
    caption: string;
  }[];
}) {
  const [accounts, setAccounts] = useState<MetaConnection["channels"]>([]);
  const [deliveries, setDeliveries] = useState<MetaDelivery[]>([]);
  const [channel, setChannel] = useState("");
  const [url, setUrl] = useState("");
  const [copyChoice, setCopyChoice] = useState(0);
  const [altOverride, setAltOverride] = useState<string | null>(null);
  const [replyControl, setReplyControl] = useState<ThreadReplyControl | "">("");
  const [media, setMedia] = useState<"photo" | "video" | "text">("text");
  const useMeta = channels.some(
    (ch) => ch === "facebook" || ch === "instagram",
  );
  const useThreads = channels.includes("threads");
  const placement: NativePlacement | null =
    item.format === "post"
      ? "feed"
      : item.format === "story" || item.format === "reel"
        ? item.format
        : null;
  const [at, setAt] = useState(() =>
    socialDateInput(Math.max(item.scheduled_at || 0, Date.now() + 15 * 60_000)),
  );
  const [confirmed, setConfirmed] = useState(false);
  const [version, setVersion] = useState(0);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setReady(false);
    setConfirmed(false);
    setError("");
    const providers = [
      ...(useMeta ? ["meta" as const] : []),
      ...(useThreads ? ["threads" as const] : []),
    ];
    void Promise.all([
      Promise.allSettled(
        providers.map((p) => socialManagerApi.metaConnection(projectId, p)),
      ),
      socialManagerApi.metaDeliveries(projectId, item.id),
    ])
      .then(([connections, journal]) => {
        if (!active) return;
        setAccounts(
          connections.flatMap((c) =>
            c.status === "fulfilled" ? c.value.channels : [],
          ),
        );
        const failed = connections.flatMap((c, i) =>
          c.status === "rejected"
            ? [providers[i] === "threads" ? "Threads" : "Facebook și Instagram"]
            : [],
        );
        if (failed.length)
          setError(
            `Starea conexiunii nu a putut fi citită pentru ${failed.join(", ")}.`,
          );
        setDeliveries(
          journal.deliveries.filter((d) => d.content_id === item.id),
        );
        setReady(true);
      })
      .catch(() => {
        if (active)
          setError("Nu s-au putut încărca destinațiile și programările Meta.");
      });
    return () => {
      active = false;
    };
  }, [projectId, item.id, version, useMeta, useThreads]);

  const destinations = accounts.filter(
    (account) =>
      account.ready &&
      account.accountId &&
      channels.includes(account.channel) &&
      (account.channel !== "threads" || placement === "feed") &&
      !deliveries.some(
        (d) =>
          d.channel === account.channel &&
          !["cancelled", "blocked"].includes(d.status),
      ),
  );
  const selected = destinations.find((account) => account.channel === channel);
  const scheduledAt = socialDateEpoch(at);
  const story = placement === "story";
  const mediaOptions = (
    placement === "reel"
      ? ["video"]
      : story
        ? ["photo", "video"]
        : channel === "instagram"
          ? ["photo"]
          : ["text", "photo", "video"]
  ) as ("text" | "photo" | "video")[];
  const mediaType = mediaOptions.includes(media) ? media : mediaOptions[0];
  const matching = variants
    .filter(
      (v) =>
        selected &&
        v.channel === selected.channel &&
        (v.placement || "feed") === placement &&
        (!v.account ||
          v.account === selected.accountId ||
          v.account === selected.label) &&
        typeof v.caption === "string" &&
        v.caption.trim(),
    )
    .sort((a, b) => Number(Boolean(b.account)) - Number(Boolean(a.account)));
  const copies = [...matching, { caption: item.caption, altText: "" }];
  const copy = copies[copyChoice] || copies[0];
  const caption = story ? "" : copy.caption;
  const supportsAlt =
    (channel === "threads" && mediaType !== "text") ||
    (channel === "instagram" && placement === "feed" && mediaType === "photo");
  const alt = supportsAlt ? (altOverride ?? copy.altText ?? "") : "";
  const limit =
    channel === "threads" ? 500 : channel === "instagram" ? 2200 : 8000;
  const publicMediaUrl = (() => {
    try {
      const parsed = new URL(url.trim());
      return parsed.protocol === "https:" &&
        !parsed.username &&
        !parsed.password &&
        !parsed.hash
        ? parsed.href
        : null;
    } catch {
      return null;
    }
  })();
  const validMedia = mediaType === "text" || !!publicMediaUrl;
  const canSubmit =
    ready &&
    confirmed &&
    selected?.accountId &&
    scheduledAt &&
    scheduledAt >= Date.now() &&
    placement &&
    validMedia &&
    Array.from(alt.trim()).length <= 1000 &&
    Array.from(caption).length <= limit;
  const schedule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (
      !canSubmit ||
      !selected?.accountId ||
      !scheduledAt ||
      !placement ||
      busy
    )
      return;
    const previous = deliveries.find((d) => d.channel === selected.channel);
    setBusy(true);
    setError("");
    try {
      await socialManagerApi.scheduleMeta(projectId, item.id, {
        channel: selected.channel,
        accountId: selected.accountId,
        ...(previous ? { replaceDeliveryId: previous.id } : {}),
        expectedUpdatedAt: item.updated_at,
        scheduledAt,
        placement,
        ...(!story ? { caption } : {}),
        ...(alt.trim() ? { altText: alt.trim() } : {}),
        ...(channel === "threads" && replyControl ? { replyControl } : {}),
        confirmed: true,
        ...(mediaType === "photo"
          ? { imageUrl: url.trim() }
          : mediaType === "video"
            ? { videoUrl: url.trim() }
            : {}),
      });
      setChannel("");
      setUrl("");
      setCopyChoice(0);
      setAltOverride(null);
      setReplyControl("");
      setConfirmed(false);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Programarea nu a fost confirmată.",
      );
    } finally {
      setBusy(false);
    }
  };
  const cancel = async (id: string) => {
    setBusy(true);
    setError("");
    try {
      await socialManagerApi.cancelMeta(projectId, id);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Anularea nu a fost confirmată.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Publicare directă prin API"
      className="space-y-3 rounded-xl border border-violet-400/25 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Publicare directă prin API</h3>
        <Button
          size="sm"
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={() => setVersion((v) => v + 1)}
        >
          Actualizează starea
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-amber-200">
          {error}
        </p>
      )}
      {!ready && !error && (
        <p role="status" className="text-xs">
          Se încarcă programările…
        </p>
      )}
      {ready && (
        <>
          {deliveries.map((d) => (
            <DeliveryRow
              key={d.id}
              d={d}
              busy={busy}
              canCancel={canSchedule}
              onCancel={cancel}
            />
          ))}
          {!deliveries.length && (
            <p className="text-xs text-slate-400">
              Nicio programare API pentru acest material.
            </p>
          )}
          {canSchedule &&
            item.status === "approved" &&
            (!placement || (placement !== "feed" && !useMeta) ? (
              <p className="text-xs text-slate-400">
                Formatul acestui material nu are o rută de publicare directă pe
                canalele selectate.
              </p>
            ) : destinations.length === 0 &&
              deliveries.some(
                (d) => !["blocked", "cancelled"].includes(d.status),
              ) ? null : destinations.length === 0 ? (
              <Link
                className="text-sm underline"
                to="/intern/ai-projects/avyron-web?section=channels"
              >
                Verifică accesul la conturile sociale
              </Link>
            ) : (
              <form onSubmit={schedule} className="space-y-3">
                <label className="block text-xs">
                  Destinație
                  <select
                    className={field}
                    required
                    value={channel}
                    onChange={(e) => {
                      setChannel(e.target.value);
                      setUrl("");
                      setMedia("text");
                      setCopyChoice(0);
                      setAltOverride(null);
                      setReplyControl("");
                      setConfirmed(false);
                    }}
                  >
                    <option value="">Alege contul</option>
                    {destinations.map((a) => (
                      <option key={a.channel} value={a.channel}>
                        {metaChannelNames[a.channel]} · {a.label || a.accountId}{" "}
                        ({a.accountId})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs">
                  Data publicării · Europe/Bucharest
                  <input
                    className={field}
                    type="datetime-local"
                    value={at}
                    required
                    onChange={(e) => {
                      setAt(e.target.value);
                      setConfirmed(false);
                    }}
                  />
                </label>
                {selected && (
                  <>
                    <p className="text-sm">
                      Plasament ·{" "}
                      {placement === "feed"
                        ? "Flux"
                        : placement === "story"
                          ? "Story"
                          : "Reel"}
                    </p>
                    <details className="rounded-lg border border-white/10 p-2 text-xs">
                      <summary className="cursor-pointer">
                        Ghid de creație · {metaChannelNames[selected.channel]}
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap">
                        {platformCreativeBrief([selected.channel], item.format)}
                      </p>
                    </details>
                    {!story && (
                      <>
                        {copies.length > 1 && (
                          <label className="block text-xs">
                            Textul aprobat pentru publicare
                            <select
                              className={field}
                              value={copyChoice}
                              onChange={(e) => {
                                setCopyChoice(Number(e.target.value));
                                setAltOverride(null);
                                setConfirmed(false);
                              }}
                            >
                              {copies.map((_, i) => (
                                <option key={i} value={i}>
                                  {i === matching.length
                                    ? "Textul principal"
                                    : `Varianta ${metaChannelNames[selected.channel]} ${i + 1}`}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        <p
                          className="whitespace-pre-wrap break-words rounded-lg border border-white/10 p-2 text-xs"
                          aria-label="Textul care se publică"
                        >
                          {caption}
                        </p>
                        {Array.from(caption).length > limit && (
                          <p className="text-xs text-amber-200">
                            Textul selectat depășește limita de {limit} de
                            caractere.
                          </p>
                        )}
                      </>
                    )}
                    {mediaOptions.length > 1 && (
                      <label className="block text-xs">
                        Tip de conținut
                        <select
                          className={field}
                          value={mediaType}
                          onChange={(e) => {
                            setMedia(e.target.value as typeof media);
                            setUrl("");
                            setConfirmed(false);
                          }}
                        >
                          {mediaOptions.map((kind) => (
                            <option key={kind} value={kind}>
                              {kind === "photo"
                                ? "Fotografie"
                                : kind === "video"
                                  ? "Video"
                                  : "Text"}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {mediaType !== "text" && (
                      <label className="block text-xs">
                        {mediaType === "video"
                          ? "Adresă HTTPS a videoclipului"
                          : channel === "instagram"
                            ? "Adresă HTTPS a fotografiei JPEG"
                            : "Adresă HTTPS a fotografiei"}
                        <input
                          className={field}
                          type="url"
                          required
                          maxLength={2048}
                          value={url}
                          onChange={(e) => {
                            setUrl(e.target.value);
                            setConfirmed(false);
                          }}
                        />
                      </label>
                    )}
                    {supportsAlt && (
                      <label className="block text-xs">
                        Text alternativ pentru fișier (opțional)
                        <textarea
                          rows={2}
                          className={field}
                          value={alt}
                          onChange={(e) => {
                            setAltOverride(e.target.value);
                            setConfirmed(false);
                          }}
                        />
                        {Array.from(alt.trim()).length > 1000 && (
                          <span className="text-amber-200">
                            Textul alternativ poate avea maximum 1.000 de
                            caractere.
                          </span>
                        )}
                      </label>
                    )}
                    {channel === "threads" && (
                      <label className="block text-xs">
                        Cine poate răspunde pe Threads
                        <select
                          className={field}
                          value={replyControl}
                          onChange={(e) => {
                            setReplyControl(
                              e.target.value as ThreadReplyControl | "",
                            );
                            setConfirmed(false);
                          }}
                        >
                          <option value="">Setarea implicită Threads</option>
                          {Object.entries(threadReplyLabels).map(
                            ([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                    )}
                    {mediaType !== "text" && publicMediaUrl && (
                      <a
                        className="inline-block text-xs underline"
                        href={publicMediaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Deschide fișierul media pentru verificare
                      </a>
                    )}
                  </>
                )}
                <label className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  {story
                    ? "Confirm publicarea fișierului media ca Story, fără text separat, în contul ales și la data indicată."
                    : "Confirm publicarea conținutului afișat în contul ales, la data indicată."}
                </label>
                <Button size="sm" type="submit" disabled={!canSubmit || busy}>
                  Programează publicarea
                </Button>
              </form>
            ))}
        </>
      )}
    </section>
  );
}
