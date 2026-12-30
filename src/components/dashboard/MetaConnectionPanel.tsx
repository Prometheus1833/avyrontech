import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  socialManagerApi,
  metaChannelNames,
  type MetaConnection,
  type MetaConnector,
} from "@/lib/socialManagerApi";

export default function MetaConnectionPanel({
  projectId,
  onChanged,
  provider = "meta",
}: {
  projectId: string;
  onChanged?: () => void;
  provider?: MetaConnector;
}) {
  const brand = provider === "threads" ? "Threads" : "Meta";
  const destinations =
    provider === "threads" ? "Threads" : "Facebook și Instagram";
  const [connection, setConnection] = useState<MetaConnection | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setError("");
    setConnection(null);
    socialManagerApi
      .metaConnection(projectId, provider)
      .then((result) => {
        if (active) setConnection(result);
      })
      .catch(() => {
        if (active) setError("Starea conexiunii nu a putut fi citită.");
      });
    return () => {
      active = false;
    };
  }, [projectId, revision, provider]);

  const update = async (action: "connect" | "verify" | "disconnect") => {
    setBusy(true);
    setError("");
    try {
      if (action === "connect") {
        const { authorizationUrl } = await socialManagerApi.connectMeta(
          projectId,
          provider,
        );
        const destination = new URL(authorizationUrl);
        if (
          destination.origin !==
          (provider === "threads"
            ? "https://threads.com"
            : "https://www.facebook.com")
        ) {
          throw new Error("Destinația de autorizare este invalidă.");
        }
        window.location.assign(destination.href);
      } else {
        if (action === "disconnect") {
          setConnection(
            await socialManagerApi.disconnectMeta(projectId, provider),
          );
          setConfirmDisconnect(false);
        } else {
          setConnection(await socialManagerApi.verifyMeta(projectId, provider));
        }
        onChanged?.();
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Actualizarea conexiunii Meta a eșuat.",
      );
      if (action === "verify") {
        try {
          setConnection(
            await socialManagerApi.metaConnection(projectId, provider),
          );
        } catch {
          setConnection(null);
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label={`Conexiune ${brand} API`}
      className="space-y-3 rounded-xl border border-violet-400/25 p-4"
    >
      <h3 className="font-semibold">
        {destinations} · API {brand}
      </h3>
      {connection && (
        <>
          <dl className="grid gap-3 sm:grid-cols-2">
            {connection.channels.map((account) => (
              <div key={account.channel} className="min-w-0">
                <dt className="text-sm font-medium">
                  {metaChannelNames[account.channel]}
                </dt>
                <dd className="mt-1 break-words text-xs">
                  {account.label || "Cont neasociat"}
                  {account.accountId && ` · ${account.accountId}`}
                </dd>
                <dd className="mt-1 text-xs">
                  {account.ready
                    ? "Conexiune verificată pentru publicare"
                    : "Publicare indisponibilă"}
                </dd>
                {account.expiresAt && (
                  <dd className="mt-1 text-xs opacity-70">
                    Autorizare valabilă până la{" "}
                    {new Date(account.expiresAt).toLocaleString("ro-RO", {
                      timeZone: "Europe/Bucharest",
                    })}
                  </dd>
                )}
                {account.verifiedAt && (
                  <dd className="mt-1 text-xs opacity-70">
                    Verificat la{" "}
                    {new Date(account.verifiedAt).toLocaleString("ro-RO", {
                      timeZone: "Europe/Bucharest",
                    })}
                  </dd>
                )}
              </div>
            ))}
          </dl>
          {!connection.configured && (
            <p className="text-xs">
              Configurarea aplicației {brand} este incompletă.
            </p>
          )}
          {connection.canConnect && (
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={busy || !connection.configured}
                onClick={() => void update("connect")}
              >
                Autorizează în {brand}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void update("verify")}
              >
                Verifică accesul API
              </Button>
              {connection.channels.some(
                (account) => account.ready || account.verifiedAt,
              ) && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy || confirmDisconnect}
                  onClick={() => setConfirmDisconnect(true)}
                >
                  Deconectează {brand}
                </Button>
              )}
            </div>
          )}
          {connection.canConnect && confirmDisconnect && (
            <div className="space-y-2 text-sm">
              <p>
                Ștergi autorizarea locală și oprești publicarea AVYRON pe
                {destinations}?
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={busy}
                  onClick={() => void update("disconnect")}
                >
                  Confirmă deconectarea
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setConfirmDisconnect(false)}
                >
                  Renunță
                </Button>
              </div>
            </div>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-sm">
          {error}
        </p>
      )}
      {!connection &&
        (error ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRevision((value) => value + 1)}
          >
            Reîncarcă starea
          </Button>
        ) : (
          <p role="status" className="text-xs">
            Se încarcă starea {brand}…
          </p>
        ))}
    </section>
  );
}
