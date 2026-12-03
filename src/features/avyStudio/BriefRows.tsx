import { useId } from "react";

type Props = {
  assessment: boolean;
  value: string;
  onChange: (value: string) => void;
  ro: boolean;
};
const divider = " · ";
export default function BriefRows({ assessment, value, onChange, ro }: Props) {
  const titleId = useId();
  const t = (a: string, b: string) => (ro ? a : b);
  const rows = value.split("\n").map((line) => {
    const index = line.indexOf(divider);
    return index === -1
      ? [line, ""]
      : [line.slice(0, index), line.slice(index + divider.length)];
  });
  const write = (next: string[][]) =>
    onChange(next.map((pair) => pair.join(divider)).join("\n"));
  const label = assessment ? t("Întrebare", "Question") : t("Etapă", "Stage");
  const name = assessment
    ? t("Întrebări și punctaj", "Questions and marks")
    : t("Etape și responsabili", "Stages and owners");
  return (
    <fieldset aria-labelledby={titleId} className="min-w-0 space-y-3">
      <legend id={titleId} className="font-medium">
        {name}
      </legend>
      {rows.map(([entry, detail], i) => (
        <div
          className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2"
          key={i}
        >
          <label className="grid gap-1">
            {label} {i + 1}
            <input
              required
              value={entry}
              maxLength={70}
              pattern={".*\\S.*"}
              className="min-h-11 rounded border bg-background px-2"
              onChange={(e) =>
                write(
                  rows.map((pair, j) =>
                    i === j
                      ? [e.target.value.split(divider).join(" – "), detail]
                      : pair,
                  ),
                )
              }
            />
          </label>
          <label className="grid gap-1">
            {assessment
              ? t("Punctaj maxim", "Available marks")
              : t("Responsabil", "Owner")}{" "}
            {i + 1}
            <input
              required
              type={assessment ? "number" : "text"}
              min={assessment ? 1 : undefined}
              max={assessment ? 100 : undefined}
              step={assessment ? 1 : undefined}
              maxLength={40}
              value={detail}
              className="min-h-11 rounded border bg-background px-2"
              onChange={(e) =>
                write(
                  rows.map((pair, j) =>
                    i === j ? [entry, e.target.value.split(divider).join(" – ")] : pair,
                  ),
                )
              }
            />
          </label>
          <div className="flex flex-wrap gap-3 text-sm sm:col-span-2">
            {i > 0 && (
              <button
                type="button"
                className="min-h-11 underline"
                onClick={() => {
                  const next = [...rows];
                  [next[i], next[i - 1]] = [next[i - 1], next[i]];
                  write(next);
                }}
              >
                {t("Mută mai sus", "Move up")} · {i + 1}
              </button>
            )}
            {rows.length > 1 && (
              <button
                type="button"
                className="min-h-11 underline"
                onClick={() => write(rows.filter((_, j) => j !== i))}
              >
                {t("Elimină", "Remove")} · {i + 1}
              </button>
            )}
          </div>
        </div>
      ))}
      {assessment && (
        <output className="block text-sm">
          {t("Punctaj total", "Total marks")} ·{" "}
          {rows.reduce(
            (n, [, v]) => n + (/^([1-9]\d?|100)$/.test(v) ? Number(v) : 0),
            0,
          )}
        </output>
      )}
      <button
        type="button"
        disabled={rows.length >= 8}
        className="min-h-11 underline"
        onClick={() => write([...rows, ["", ""]])}
      >
        {assessment
          ? t("Adaugă o întrebare", "Add a question")
          : t("Adaugă o etapă", "Add a stage")}
      </button>
    </fieldset>
  );
}
