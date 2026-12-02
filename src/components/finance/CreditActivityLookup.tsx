import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cfAuth } from "@/lib/cfAuth";
import { creditKinds, type CreditWallet } from "@/lib/avyCredits";

export default function CreditActivityLookup() {
  const [record, setRecord] = useState<
      Pick<CreditWallet, "available" | "history"> & { account: string }
    >(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function find(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const value = String(
      new FormData(e.currentTarget).get("reference") ?? "",
    ).trim();
    setRecord(undefined);
    setError("");
    setBusy(true);
    try {
      setRecord(
        await cfAuth.request(
          "/api/finance/credit-activity?reference=" + encodeURIComponent(value),
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Consultarea nu a reușit.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="rounded-xl border border-white/10 p-4">
      <summary className="cursor-pointer font-semibold">
        Consultă portofelul unui cont
      </summary>
      <form onSubmit={find} className="my-3 flex flex-wrap items-end gap-2">
        <label className="grow">
          ID cont sau comandă
          <Input name="reference" maxLength={160} required disabled={busy} />
        </label>
        <Button disabled={busy}>{busy ? "Se caută…" : "Consultă"}</Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {record && (
        <section aria-live="polite">
          <p className="break-all">
            Cont {record.account} ·{" "}
            <strong>{record.available} credite AVY</strong>
          </p>
          {record.history.length ? (
            <ul className="mt-2 space-y-2">
              {record.history.map((h) => (
                <li
                  className="rounded-md border border-white/10 p-2 text-sm"
                  key={h.kind + h.reference}
                >
                  <strong>
                    {creditKinds[h.kind]} · {h.delta > 0 ? "+" : ""}
                    {h.delta}
                  </strong>{" "}
                  · {new Date(h.created_at).toLocaleString("ro-RO")}
                  <br />
                  <span className="break-all">{h.reference}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Contul nu are mișcări în registru.</p>
          )}
        </section>
      )}
    </details>
  );
}
