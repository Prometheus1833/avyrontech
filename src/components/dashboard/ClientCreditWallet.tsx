import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  creditsApi,
  creditKinds,
  creditPrice,
  type CreditWallet,
} from "@/lib/avyCredits";
export default function ClientCreditWallet({
  onOrder,
}: {
  onOrder: () => void;
}) {
  const [data, setData] = useState<CreditWallet>(),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [code, setCode] = useState(""),
    [revision, refresh] = useState(0);
  const keys = useRef(new Map<string, string>());
  useEffect(() => {
    let active = true;
    creditsApi
      .wallet()
      .then((v) => {
        if (active) setData(v);
      })
      .catch(() => {
        if (active) setMessage("Soldul nu a putut fi încărcat.");
      });
    return () => {
      active = false;
    };
  }, [revision]);
  async function act(key: string, action: (id: string) => Promise<string>) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    const id = keys.current.get(key) ?? crypto.randomUUID();
    keys.current.set(key, id);
    try {
      setMessage(await action(id));
      refresh((v) => v + 1);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Operațiunea nu a reușit.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4 py-3 text-sm">
      {data && (
        <>
          <p>
            <strong className="text-xl">
              {data.available.toLocaleString("ro-RO")} credite AVY
            </strong>
            <br />
            Sold disponibil pentru produse eligibile.
          </p>
          {data.rules.length > 0 && (
            <div className="space-y-2">
              <label>
                Cod de recomandare sau de partener pentru primul pachet
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  maxLength={80}
                />
              </label>
              {data.rules.map((r) => (
                <p key={r.channel}>
                  {creditKinds[r.channel]} · pentru primul pachet de cel puțin{" "}
                  {creditPrice(r.min_minor)}
                  {r.eligible_pack
                    ? " (" +
                      (data.packs.find((p) => p.catalog_id === r.eligible_pack)
                        ?.display_name ?? "pachet selectat") +
                      ")"
                    : ""}
                  , cumpărătorul primește {r.buyer_units} credite și titularul
                  codului {r.sponsor_units}. Limita titularului este de{" "}
                  {r.sponsor_limit} recompense.
                </p>
              ))}
              {data.codes.map((c) => (
                <p key={c.channel}>
                  Codul tău · {creditKinds[c.channel]}{" "}
                  <code className="break-all">{c.code}</code>
                </p>
              ))}
              {data.rules.some((r) => r.channel === "referral") &&
                !data.codes.some((c) => c.channel === "referral") && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      void act("code", async () => {
                        await creditsApi.code();
                        return "Codul tău a fost generat.";
                      })
                    }
                  >
                    Generează cod de recomandare
                  </Button>
                )}
            </div>
          )}
          {data.plans.length > 0 && (
            <div>
              <h3 className="font-semibold">Credite incluse în abonamente</h3>
              <ul>
                {data.plans.map((p) => (
                  <li key={p.id}>
                    {p.label} · {p.units} credite la fiecare plată eligibilă
                    pentru o comandă nouă.
                  </li>
                ))}
              </ul>
            </div>
          )}
          <h3 className="font-semibold">Pachete de credite</h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.packs.map((p) => (
              <article
                key={p.catalog_id}
                className="rounded-lg border border-white/10 p-3"
              >
                <strong>{p.units.toLocaleString("ro-RO")} credite</strong>
                <p>{creditPrice(p.base_price_minor)} · plată unică</p>
                <Button
                  variant="outline"
                  className="mt-2"
                  disabled={!p.ready || busy}
                  onClick={() =>
                    void act(JSON.stringify([p, code.trim()]), async (key) => {
                      await creditsApi.purchase({
                        pack: p.catalog_id,
                        price: p.base_price_minor,
                        units: p.units,
                        code: code.trim(),
                        key,
                      });
                      onOrder();
                      return "Comanda este pregătită. Alege metoda de plată în lista comenzilor în așteptare.";
                    })
                  }
                >
                  {p.ready ? "Pregătește comanda" : "Indisponibil momentan"}
                </Button>
              </article>
            ))}
          </div>
          {data.products.length > 0 && (
            <>
              <h3 className="font-semibold">Produse disponibile cu credite</h3>
              {data.products.map((p) => (
                <div
                  key={p.slug}
                  className="flex flex-wrap items-center justify-between gap-2"
                >
                  <span>{p.name_ro}</span>
                  <Button
                    disabled={busy || p.units > data.available}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Obții " +
                            p.name_ro +
                            " pentru " +
                            p.units +
                            " credite AVY?",
                        )
                      )
                        void act(p.slug, async (key) => {
                          await creditsApi.redeem({
                            slug: p.slug,
                            units: p.units,
                            key,
                          });
                          return "Produsul este disponibil în colecția ta.";
                        });
                    }}
                  >
                    Folosește {p.units} credite
                  </Button>
                </div>
              ))}
            </>
          )}
          <h3 className="font-semibold">Mișcări recente</h3>
          {data.history.length === 0 ? (
            <p>Încă nu ai tranzacții cu credite.</p>
          ) : (
            <ul>
              {data.history.map((h) => (
                <li
                  key={h.kind + h.reference}
                  className="flex justify-between gap-2 border-b border-white/10 py-2"
                >
                  <span>
                    {creditKinds[h.kind]} ·{" "}
                    {new Date(h.created_at).toLocaleDateString("ro-RO")}
                  </span>
                  <strong>
                    {h.delta > 0 ? "+" : ""}
                    {h.delta}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <p role="status">{message || (!data ? "Se încarcă portofelul…" : "")}</p>
      {!data && message && (
        <Button onClick={() => refresh((v) => v + 1)}>Reîncearcă</Button>
      )}
    </div>
  );
}
