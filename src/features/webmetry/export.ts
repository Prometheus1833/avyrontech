import { loopback } from "./transport";
import { csv, type Lang, type DocumentView } from "@/shared/webmetry";
import { rules } from "@/shared/webmetryRules";
import { statusText, type Text } from "./content";
type Props = { doc: DocumentView; lang: Lang; t: Text };
export function download({ doc, lang, t }: Props) {
  const rows = [
    [
      t("Pagină", "Page"),
      t("Mediu", "Environment"),
      t("Regulă", "Rule"),
      t("Stare", "Status"),
      t("Dovadă", "Evidence"),
      t("Destinație", "Target"),
      t("Remediere", "Fix"),
    ],
    ...doc.checks.map((x) => [
      x.url,
      loopback()
        ? t("Simulare locală", "Local simulation")
        : t("Raport", "Report"),
      x.rule,
      statusText(x.state, t),
      x.evidence,
      x.target || "",
      rules[x.rule].fix[lang],
    ]),
  ];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "report.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
