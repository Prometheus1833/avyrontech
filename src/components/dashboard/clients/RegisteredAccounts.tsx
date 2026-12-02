import { useEffect, useState } from "react";
import { clientWorkspaceApi as api } from "@/lib/clientWorkspaceApi";
import { Button } from "@/components/ui/button";
import { Field } from "./ClientFields";
import { date, errorText } from "./clientPresentation";

export default function RegisteredAccounts({
  onOpenClient,
}: {
  onOpenClient: (id: string) => void;
}) {
  const [q, setQuery] = useState(""),
    [state, setState] = useState(""),
    [offset, setOffset] = useState(0);
  const [partner, setPartner] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [page, setPage] = useState<Awaited<
    ReturnType<typeof api.registeredAccounts>
  > | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setPage(null);
    setError("");
    const timer = setTimeout(async () => {
      try {
        const result = await api.registeredAccounts(
          new URLSearchParams({
            q,
            state,
            partner: partner ? "1" : "",
            offset: String(offset),
          }),
          controller.signal,
        );
        if (!controller.signal.aborted) setPage(result);
      } catch (e) {
        if (!controller.signal.aborted) setError(errorText(e));
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, state, partner, offset, refresh]);

  return (
    <section
      className="mt-4 space-y-3"
      aria-label="Monitorizare conturi înregistrate"
    >
      <div className="cw-filters">
        <Field label="Caută numele sau compania">
          <input
            type="search"
            value={q}
            onChange={(e) => {
              setQuery(e.target.value);
              setOffset(0);
            }}
          />
        </Field>
        <Field label="Starea contului">
          <select
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setOffset(0);
            }}
          >
            <option value="">Toate stările</option>
            <option value="active">Verificat</option>
            <option value="pending">În așteptarea verificării</option>
            <option value="disabled">Dezactivat</option>
          </select>
        </Field>
        <label className="flex min-h-11 items-center gap-2">
          <input
            type="checkbox"
            checked={partner}
            onChange={(e) => {
              setPartner(e.target.checked);
              setOffset(0);
            }}
          />
          Înregistrat ca partener AVYRON
        </label>
        <Button variant="outline" onClick={() => setRefresh((n) => n + 1)}>
          Reîmprospătează conturile
        </Button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !page ? (
        <p role="status">Se încarcă…</p>
      ) : (
        <>
          {!page.data.length && (
            <p role="status">Niciun cont pentru filtrele curente.</p>
          )}
          {page.data.map((a) => (
            <article key={a.id} className="cw-row">
              <div className="min-w-0 break-words">
                <h3>
                  {a.name || a.company_name || a.email || "Cont înregistrat"}
                </h3>
                {a.company_name && <p>{a.company_name}</p>}
                {a.email && <p>{a.email}</p>}
                <p>
                  {a.disabled_at !== null
                    ? "Dezactivat"
                    : a.email_verified
                      ? "Verificat"
                      : "În așteptarea verificării"}{" "}
                  ·{" "}
                  {a.last_login_at
                    ? "Ultima autentificare: " + date(a.last_login_at)
                    : "Fără autentificare înregistrată"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {a.clients.map((client) => (
                  <Button
                    key={client.id}
                    variant="outline"
                    onClick={() => onOpenClient(client.id)}
                  >
                    Fișa {client.name}
                  </Button>
                ))}
              </div>
            </article>
          ))}
          {(page.hasMore || offset > 0) && (
            <div className="cw-actions">
              <Button
                variant="outline"
                disabled={!offset}
                onClick={() => setOffset((n) => Math.max(0, n - page.limit))}
              >
                Conturi anterioare
              </Button>
              <Button
                variant="outline"
                disabled={!page.hasMore}
                onClick={() => setOffset((n) => n + page.limit)}
              >
                Conturi următoare
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
