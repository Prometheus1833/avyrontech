import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  socialManagerApi,
  metaChannelNames,
  type MetaConnection,
  type MetaDelivery,
  type SocialContent,
} from "@/lib/socialManagerApi";
import { socialDateEpoch, socialDateInput } from "@/shared/socialEditorial";
import { DeliveryRow } from "./MetaDeliveryJournal";

const field =
  "mt-1 w-full rounded-lg border border-white/15 bg-[#090f20] px-3 py-2 text-sm text-slate-100";

export default function MetaDeliveryPanel({
  projectId,
  item,
  channels,
  canSchedule,
}: {
  projectId: string;
  item: SocialContent;
  channels: string[];
  canSchedule: boolean;
}) {
  const [accounts, setAccounts] = useState<MetaConnection["channels"]>([]);
  const [deliveries, setDeliveries] = useState<MetaDelivery[]>([]);
  const [channel, setChannel] = useState("");
  const [imageUrl, setImageUrl] = useState("");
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
    void Promise.all([
      socialManagerApi.metaConnection(projectId),
      socialManagerApi.metaDeliveries(projectId, item.id),
    ])
      .then(([connection, journal]) => {
        if (!active) return;
        setAccounts(connection.channels);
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
  }, [projectId, item.id, version]);

  const destinations = accounts.filter(
    (account) =>
      account.ready &&
      account.accountId &&
      channels.includes(account.channel) &&
      !deliveries.some(
        (d) =>
          d.channel === account.channel &&
          !["cancelled", "blocked"].includes(d.status),
      ),
  );
  const selected = destinations.find((account) => account.channel === channel);
  const scheduledAt = socialDateEpoch(at);
  const hasPhoto = imageUrl.trim().length > 0;
  const validPhoto = !hasPhoto || /^https:\/\/[^\s]+$/i.test(imageUrl.trim());
  const canSubmit =
    ready &&
    confirmed &&
    selected?.accountId &&
    scheduledAt &&
    scheduledAt >= Date.now() &&
    validPhoto &&
    (channel !== "instagram" ||
      (hasPhoto && Array.from(item.caption).length <= 2200));
  const schedule = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || !selected?.accountId || !scheduledAt || busy) return;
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
        confirmed: true,
        ...(hasPhoto ? { imageUrl: imageUrl.trim() } : {}),
      });
      setChannel("");
      setImageUrl("");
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
      aria-label="Publicare directă Meta"
      className="space-y-3 rounded-xl border border-violet-400/25 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Publicare directă Meta</h3>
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
              Nicio programare Meta pentru acest material.
            </p>
          )}
          {canSchedule &&
            item.status === "approved" &&
            (item.format !== "post" ? (
              <p className="text-xs text-slate-400">
                Programarea API este disponibilă pentru postări în flux.
              </p>
            ) : destinations.length === 0 &&
              deliveries.some(
                (d) => !["blocked", "cancelled"].includes(d.status),
              ) ? null : destinations.length === 0 ? (
              <Link
                className="text-sm underline"
                to="/intern/ai-projects/avyron-web?section=channels"
              >
                Verifică accesul la conturile Meta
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
                <label className="block text-xs">
                  {channel === "instagram"
                    ? "Adresă HTTPS a fotografiei JPEG"
                    : "Adresă HTTPS a fotografiei JPEG sau PNG (opțional)"}
                  <input
                    className={field}
                    type="url"
                    required={channel === "instagram"}
                    value={imageUrl}
                    onChange={(e) => {
                      setImageUrl(e.target.value);
                      setConfirmed(false);
                    }}
                  />
                </label>
                {channel === "instagram" &&
                  Array.from(item.caption).length > 2200 && (
                    <p className="text-xs text-amber-200">
                      Textul depășește limita Instagram de 2.200 de caractere.
                    </p>
                  )}
                <label className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  Confirm publicarea textului principal al materialului în
                  contul ales, cu imaginea și la data indicate.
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
