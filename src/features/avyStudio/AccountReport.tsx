import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { createStudioDocument } from "./createStudioDocument";
function SaveReport({
  title,
  body,
  ro,
  owner,
  label,
}: {
  label?: string;
  title: string;
  body: string;
  ro: boolean;
  owner: string;
}) {
  const [id] = useState(() => crypto.randomUUID());
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">(
    "idle",
  );
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  async function save() {
    if (pending.current || state === "saved") return;
    const controller = new AbortController();
    pending.current = controller;
    setState("saving");
    try {
      const row = await createStudioDocument(
        owner,
        id,
        title,
        body,
        controller.signal,
      );
      if (!controller.signal.aborted)
        setState(
          row?.id === id && row.title === title && row.body === body
            ? "saved"
            : "failed",
        );
    } catch {
      if (!controller.signal.aborted) setState("failed");
    } finally {
      pending.current = null;
    }
  }
  return (
    <div className="mt-3 space-y-2">
      <button
        type="button"
        className="min-h-11 rounded-xl border px-4 py-2 disabled:opacity-50"
        onClick={() => void save()}
        disabled={state === "saving" || state === "saved"}
      >
        {label ?? (ro ? "Salvează raportul în cont" : "Save report to account")}
      </button>
      {state === "saved" && (
        <p role="status">
          {ro
            ? "Raportul este în Document Center Clients."
            : "Your report is in Document Center Clients."}
        </p>
      )}
      {state === "failed" && (
        <p role="alert">
          {ro
            ? "Salvarea nu a putut fi confirmată. Poți reîncerca."
            : "Save could not be confirmed. You can try again."}
        </p>
      )}
    </div>
  );
}
export default function AccountReport({
  title,
  body,
  ro,
  label,
}: {
  title: string;
  body: string;
  ro: boolean;
  label?: string;
}) {
  const { user, isStaff } = useAuth();
  return import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY?.startsWith(
    "sb_publishable_",
  ) &&
    user &&
    !isStaff ? (
    <SaveReport
      key={JSON.stringify([user.id, title, body])}
      owner={user.id}
      title={title}
      body={body}
      ro={ro}
      label={label}
    />
  ) : null;
}
