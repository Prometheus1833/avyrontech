import { useEffect, useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { ensureStudioWorkspace, studioFetch } from "./studioFetch";

const entry = z.object({
  entry_no: z.number().int().positive(),
  reference: z.string(),
  points: z.number().int(),
  balance: z.number().int().nonnegative(),
  created_at: z.string().datetime({ offset: true }),
});
type Entry = z.infer<typeof entry>;
type Card = { programme: string; card: string };
const pageSize = 20;
const control =
  "mt-1 block min-h-11 w-full rounded-lg border bg-background px-3";
const button =
  "min-h-11 rounded-lg border px-4 font-medium disabled:opacity-50";

async function history(card: Card, signal: AbortSignal, before?: number) {
  const params = new URLSearchParams({
    select: "entry_no,reference,points,balance,created_at",
    programme: "eq." + card.programme,
    card: "eq." + card.card,
    order: "entry_no.desc",
    limit: String(pageSize + 1),
  });
  if (before) params.set("entry_no", "lt." + before);
  const response = await studioFetch(
    "/rest/v1/avy_studio_loyalty_entries?" + params,
    { signal },
  );
  if (!response.ok) throw Error();
  return entry
    .array()
    .max(pageSize + 1)
    .parse(await response.json());
}

export default function LoyaltyLedger({
  owner,
  ro,
}: {
  owner: string;
  ro: boolean;
}) {
  const t = (romanian: string, english: string) => (ro ? romanian : english);
  const [selected, setSelected] = useState<Card | null>(null);
  const [rows, setRows] = useState<Entry[]>([]);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  async function run(task: (signal: AbortSignal) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setMessage("");
    try {
      await task(controller.signal);
    } catch {
      if (!controller.signal.aborted)
        setMessage(
          t(
            "Registrul nu a răspuns. Verifică istoricul cardului. Pentru a reîncerca o operațiune folosește aceeași referință.",
            "The register did not respond. Check the card history. Use the same reference when retrying a transaction.",
          ),
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
      active.current = null;
    }
  }

  async function load(card: Card, signal: AbortSignal, append = false) {
    const list = await history(
      card,
      signal,
      append ? rows[rows.length - 1]?.entry_no : undefined,
    );
    if (signal.aborted) return;
    setRows((old) => [...(append ? old : []), ...list.slice(0, pageSize)]);
    setMore(list.length > pageSize);
    setSelected(card);
  }

  function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const delta =
      Number(data.get("points")) * (data.get("action") === "redeem" ? -1 : 1);
    void run(async (signal) => {
      await ensureStudioWorkspace(owner, signal);
      const response = await studioFetch(
        "/rest/v1/rpc/avy_studio_post_loyalty_entry",
        {
          method: "POST",
          signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            programme_name: selected.programme,
            card_code: selected.card,
            operation_ref: String(data.get("reference")).trim(),
            delta,
          }),
        },
      );
      if (!response.ok) {
        const error = z
          .object({ message: z.string() })
          .parse(await response.json());
        if (error.message === "insufficient_points") {
          await load(selected, signal);
          setMessage(
            t(
              "Cardul nu are suficiente puncte pentru această utilizare.",
              "This card has insufficient points for this redemption.",
            ),
          );
          return;
        }
        if (error.message === "loyalty_daily_limit") {
          setMessage(
            t(
              "Ai atins limita de operațiuni pentru ultimele 24 de ore. Soldurile și istoricul pot fi consultate în continuare.",
              "You have reached the transaction limit for the last 24 hours. Balances and history remain available.",
            ),
          );
          return;
        }
        if (error.message === "reference_used") {
          setMessage(
            t(
              "Această referință a fost deja folosită cu alt punctaj. Verifică istoricul.",
              "This reference was used for a different number of points. Check the history.",
            ),
          );
          return;
        }
        throw Error();
      }
      await load(selected, signal);
      if (!signal.aborted) {
        form.reset();
        setMessage(
          t("Operațiunea este înregistrată.", "Transaction recorded."),
        );
      }
    });
  }

  return (
    <section
      className="my-6 grid max-w-3xl gap-5 rounded-2xl border bg-card p-5 sm:p-8"
      aria-label={t("Registrul comerciantului", "Merchant ledger")}
    >
      <h2 className="font-display text-3xl font-bold">
        {t("Puncte de fidelitate", "Loyalty points")}
      </h2>
      {!selected ? (
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void run((signal) =>
              load(
                {
                  programme: String(data.get("programme")).trim(),
                  card: String(data.get("card")).trim(),
                },
                signal,
              ),
            );
          }}
        >
          <label>
            {t("Numele programului", "Programme name")}
            <input
              className={control}
              name="programme"
              required
              maxLength={80}
              pattern=".*\S.*"
            />
          </label>
          <label>
            {t("Codul cardului", "Card code")}
            <input
              className={control}
              name="card"
              required
              maxLength={64}
              pattern="[A-Za-z0-9._\-]+"
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
          <button className={button} disabled={busy}>
            {t("Deschide cardul", "Open card")}
          </button>
        </form>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0 break-words">
              <p>
                {selected.programme} · {selected.card}
              </p>
              <p className="text-xl font-semibold">
                {t("Sold", "Balance")} · {rows[0]?.balance ?? 0}{" "}
                {t("puncte", "points")}
              </p>
            </div>
            <button
              type="button"
              className={button}
              disabled={busy}
              onClick={() => {
                setSelected(null);
                setRows([]);
                setMore(false);
                setMessage("");
              }}
            >
              {t("Schimbă cardul", "Change card")}
            </button>
          </div>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={post}>
            <label>
              {t("Operațiune", "Transaction")}
              <select name="action" className={control}>
                <option value="earn">
                  {t("Acordă puncte", "Award points")}
                </option>
                <option value="redeem">
                  {t("Utilizează puncte", "Redeem points")}
                </option>
              </select>
            </label>
            <label>
              {t("Număr de puncte", "Number of points")}
              <input
                name="points"
                className={control}
                type="number"
                step={1}
                min={1}
                max={99999999}
                required
              />
            </label>
            <label className="sm:col-span-2">
              {t(
                "Referința unică a operațiunii",
                "Unique transaction reference",
              )}
              <input
                name="reference"
                className={control}
                required
                maxLength={80}
                pattern="[A-Za-z0-9._\/\-]+"
                autoCapitalize="none"
                spellCheck={false}
              />
              <span className="text-sm text-muted-foreground">
                {t(
                  "Folosește numărul de bon sau codul intern. Păstrează aceeași referință la reîncercare.",
                  "Use the receipt number or internal reference. Keep the same reference when retrying.",
                )}
              </span>
            </label>
            <button className={button + " justify-self-start"} disabled={busy}>
              {t("Înregistrează operațiunea", "Record transaction")}
            </button>
          </form>
          <div>
            <h3 className="font-semibold">
              {t("Istoricul cardului", "Card history")}
            </h3>
            {rows.length ? (
              <ul className="mt-2 divide-y">
                {rows.map((row) => (
                  <li
                    key={row.entry_no}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <span className="min-w-0 break-all">
                      {row.reference} ·{" "}
                      <time dateTime={row.created_at}>
                        {new Date(row.created_at).toLocaleDateString(
                          ro ? "ro-RO" : "en-GB",
                        )}
                      </time>
                    </span>
                    <strong>
                      {row.points > 0 ? "+" : ""}
                      {row.points}
                    </strong>
                  </li>
                ))}
              </ul>
            ) : (
              <p>
                {t(
                  "Cardul nu are încă operațiuni.",
                  "This card has no transactions yet.",
                )}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className={button}
                disabled={busy}
                onClick={() => void run((signal) => load(selected, signal))}
              >
                {t("Actualizează soldul", "Refresh balance")}
              </button>
              {more && (
                <button
                  type="button"
                  className={button}
                  disabled={busy}
                  onClick={() =>
                    void run((signal) => load(selected, signal, true))
                  }
                >
                  {t("Operațiuni anterioare", "Earlier transactions")}
                </button>
              )}
            </div>
          </div>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
