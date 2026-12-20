import { useState } from "react";
import {
  socialManagerApi,
  metaChannelNames,
  type MetaDelivery,
  threadReplyLabels,
} from "@/lib/socialManagerApi";
import { socialDateInput } from "@/shared/socialEditorial";
import { Button } from "@/components/ui/button";

const states: Record<string, string> = {
  queued: "Programată",
  processing: "În pregătire",
  sending: "În curs de publicare",
  published: "Publicată",
  verifying: "Trimisă · în verificare la platformă",
  blocked: "Blocată",
  cancelled: "Anulată",
  reconcile: "Rezultat incert. Verifică postarea în cont înainte de reluare.",
};
export function DeliveryRow({
  d,
  busy,
  canCancel,
  onCancel,
  showContent = false,
}: {
  d: MetaDelivery;
  busy: boolean;
  canCancel: boolean;
  showContent?: boolean;
  onCancel: (id: string) => void;
}) {
  return (
    <div className="rounded-lg border border-white/10 p-3 text-xs">
      {showContent && (
        <p className="mb-1 font-medium">Material · {d.content_id}</p>
      )}
      <p>
        {metaChannelNames[d.channel]} · {d.placement || "feed"} · {d.account_id}{" "}
        · {states[d.status] || d.status}
      </p>
      <p>
        {socialDateInput(d.scheduled_at).replace("T", " ")} · Europe/Bucharest
      </p>
      {d.alt_text && <p>Text alternativ · {d.alt_text}</p>}
      {d.reply_control && (
        <p>Pot răspunde · {threadReplyLabels[d.reply_control]}</p>
      )}
      {d.external_id && (
        <p>
          ID {metaChannelNames[d.channel]} · {d.external_id}
        </p>
      )}
      {d.error_code && <p>Detaliu · {d.error_code}</p>}
      {canCancel && ["queued", "processing"].includes(d.status) && (
        <Button
          size="sm"
          variant="outline"
          type="button"
          disabled={busy}
          className="mt-2"
          onClick={() => onCancel(d.id)}
        >
          Anulează programarea
        </Button>
      )}
    </div>
  );
}

export default function MetaDeliveryJournal({
  projectId,
  canManage,
}: {
  projectId: string;
  canManage: boolean;
}) {
  const [rows, setRows] = useState<MetaDelivery[] | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load(cancelId?: string) {
    setBusy(true);
    setError("");
    try {
      if (cancelId) await socialManagerApi.cancelMeta(projectId, cancelId);
      setRows((await socialManagerApi.metaDeliveries(projectId)).deliveries);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Jurnalul nu a putut fi actualizat.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className="space-y-3 rounded-xl border border-border p-4"
      aria-label="Programări Meta"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">
          Programări Facebook, Instagram și Threads
        </h3>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() => void load()}
        >
          {rows ? "Actualizează jurnalul" : "Deschide jurnalul"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm">
          {error}
        </p>
      )}
      {rows?.map((d) => (
        <DeliveryRow
          key={d.id}
          d={d}
          canCancel={canManage}
          onCancel={(id) => void load(id)}
          busy={busy}
          showContent
        />
      ))}
      {rows?.length === 0 && (
        <p className="text-xs">Nicio programare prin API.</p>
      )}
      {rows?.length === 100 && (
        <p className="text-xs">
          Se afișează cele mai recente 100 de programări.
        </p>
      )}
    </section>
  );
}
