import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  creditKinds,
  creditsApi,
  type CreditRate,
  type CreditRule,
  type CreditSettings,
} from "@/lib/avyCredits";

function RewardForm({
  rule,
  packs,
  save,
  busy,
}: {
  rule: CreditRule;
  packs: CreditSettings["packs"];
  save: (v: unknown) => void;
  busy: boolean;
}) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    save({
      channel: rule.channel,
      pack: f.get("pack") || null,
      enabled: f.has("enabled"),
      sponsor: Number(f.get("sponsor")),
      buyer: Number(f.get("buyer")),
      minimum: Math.round(Number(f.get("minimum")) * 100),
      limit: Number(f.get("limit")),
      revision: rule.revision,
    });
  }
  return (
    <form
      onSubmit={submit}
      className="space-y-2 rounded-xl border border-white/10 p-3"
    >
      <h3 className="font-semibold">{creditKinds[rule.channel]}</h3>
      <label className="flex items-center gap-2">
        <input name="enabled" type="checkbox" defaultChecked={!!rule.enabled} />{" "}
        Activează recompensa pentru primul pachet plătit
      </label>
      <label className="block">
        Pachet eligibil
        <select
          name="pack"
          className="block w-full rounded-md bg-slate-900 p-2"
          defaultValue={rule.eligible_pack ?? ""}
        >
          <option value="">Oricare dintre pachete</option>
          {packs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        {(
          [
            [
              "sponsor",
              "Credite pentru titularul codului",
              rule.sponsor_units,
              0,
              10000,
              1,
            ],
            [
              "buyer",
              "Credite pentru cumpărător",
              rule.buyer_units,
              0,
              10000,
              1,
            ],
            [
              "minimum",
              "Valoarea minimă a pachetului (lei)",
              rule.min_minor / 100,
              0,
              100000,
              0.01,
            ],
            [
              "limit",
              "Număr maxim de recompense per titular",
              rule.sponsor_limit,
              1,
              10000,
              1,
            ],
          ] as const
        ).map(([name, label, value, min, max, step]) => (
          <label key={name}>
            {label}
            <Input
              name={name}
              type="number"
              defaultValue={value}
              min={min}
              max={max}
              step={step}
              required
            />
          </label>
        ))}
      </div>
      <Button disabled={busy}>Salvează regula</Button>
    </form>
  );
}
function RateForm({
  rows,
  kind,
  save,
  busy,
}: {
  rows: CreditRate[];
  kind: "plan" | "product";
  save: (v: unknown) => void;
  busy: boolean;
}) {
  const [id, select] = useState("");
  const row = rows.find((r) => r.id === id);
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (row)
          save({
            kind,
            id: row.id,
            previous: row.units,
            units: Number(new FormData(e.currentTarget).get("units")),
          });
      }}
    >
      <label className="block">
        {kind === "plan"
          ? "Credite incluse la plata abonamentului"
          : "Tarif în credite pentru un produs"}
        <select
          className="block w-full rounded-md bg-slate-900 p-2"
          value={id}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">Alege din catalog</option>
          {rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label} · {r.units} credite
            </option>
          ))}
        </select>
      </label>
      {row && (
        <>
          <label>
            Credite (0 dezactivează)
            <Input
              key={id + ":" + row.units}
              name="units"
              required
              type="number"
              min={0}
              max={1000000}
              defaultValue={row.units}
            />
          </label>
          <Button disabled={busy}>Salvează</Button>
        </>
      )}
    </form>
  );
}
export default function CreditRulesPanel() {
  const [settings, setSettings] = useState<CreditSettings>(),
    [status, setStatus] = useState(""),
    [busy, setBusy] = useState(false),
    [version, reload] = useState(0);
  useEffect(() => {
    let mounted = true;
    creditsApi
      .settings()
      .then((s) => {
        if (mounted) setSettings(s);
      })
      .catch(() => {
        if (mounted) setStatus("Configurarea nu a putut fi încărcată.");
      });
    return () => {
      mounted = false;
    };
  }, [version]);
  async function save(v: unknown) {
    if (busy) return;
    setBusy(true);
    try {
      await creditsApi.save(v);
      setSettings(await creditsApi.settings());
      setStatus("Configurarea a fost salvată.");
    } catch (e) {
      setStatus(
        e instanceof Error
          ? e.message
          : "Salvarea nu a putut fi confirmată. Reîncarcă datele înainte de a reîncerca.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4 py-3 text-sm">
      {settings && (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            {settings.rules.map((r) => (
              <RewardForm
                key={r.channel + r.revision}
                rule={r}
                packs={settings.packs}
                save={save}
                busy={busy}
              />
            ))}
          </div>

          <RateForm kind="plan" rows={settings.plans} save={save} busy={busy} />
          <RateForm
            kind="product"
            rows={settings.products}
            save={save}
            busy={busy}
          />
          <h3 className="font-semibold">Activitate în credite</h3>
          {settings.totals.length ? (
            settings.totals.map((t) => (
              <p key={t.kind}>
                {creditKinds[t.kind]} · {t.operations} operațiuni · {t.units}{" "}
                credite
              </p>
            ))
          ) : (
            <p>Registrul nu conține încă operațiuni.</p>
          )}
        </>
      )}
      <p role="status">{status || (!settings ? "Se încarcă regulile…" : "")}</p>
      <Button
        variant="outline"
        disabled={busy}
        onClick={() => reload((v) => v + 1)}
      >
        Reîncarcă datele
      </Button>
    </div>
  );
}
