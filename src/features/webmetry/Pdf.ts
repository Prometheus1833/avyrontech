import pdfMake, { type Content } from "pdfmake/build/pdfmake";
import fonts from "pdfmake/build/vfs_fonts";
import { type Lang, type DocumentView } from "@/shared/webmetry";
import { rules, rank } from "@/shared/webmetryRules";
import { statusText, type Text } from "./content";
import { loopback } from "./transport";
pdfMake.addVirtualFileSystem(fonts);
export async function exportPdf(
  doc: DocumentView,
  lang: Lang,
  t: Text,
  client?: string,
) {
  const title = doc.full
    ? t("Raport complet", "Full report")
    : t("Rezumat gratuit", "Free summary");
  const label = client || "Webmetry by AVYRON";
  const body: Content[] = [];
  const line = (text: string, style = "body") =>
    body.push({ text: text.replace(/(\S{55})/gu, "$1\u200b"), style });
  line(label, "label");
  line(title, "title");
  line(
    [
      new Date(doc.at).toLocaleString(lang),
      "v" + doc.version,
      t("Reguli", "Rules") + " " + doc.revision,
      doc.pages.length + " URL",
    ].join("   /   "),
  );
  if (loopback())
    line(
      t("Simulare locală cu date de test", "Local simulation with test data"),
      "label",
    );
  line(t("Priorități de remediere", "Fix priorities"), "section");
  const priorities = rank(doc.checks, doc.overrides);
  if (!priorities.length)
    line(
      t(
        "Verifică manual aspectele pentru care lipsesc date.",
        "Check items with missing data manually.",
      ),
    );
  for (const [i, group] of priorities.entries()) {
    const id = group[0].rule,
      r = rules[id];
    line(i + 1 + ". " + (doc.overrides?.[id]?.[lang] || r[lang]), "strong");
    line(r.fix[lang]);
    line([...new Set(group.map((x) => x.url))].join(" · "), "detail");
  }
  for (const p of doc.pages) {
    line(p.url, "section");
    line(
      [
        p.status && "HTTP " + p.status,
        p.reason,
        p.title,
        p.final,
        p.canonical && "Canonical " + p.canonical,
        p.robots,
      ]
        .filter(Boolean)
        .join(" · "),
    );
    for (const d of ["mobile", "desktop"] as const) {
      const lab = p.lab?.[d],
        field = p.field?.[d];
      const value = (n?: number, unit = "") =>
        n == null ? "—" : n.toLocaleString(lang) + unit;
      if (lab)
        line(
          d +
            " · Lighthouse · LCP " +
            value(lab.lcp, " ms") +
            " · CLS " +
            value(lab.cls) +
            " · TBT " +
            value(lab.tbt, " ms") +
            " · FCP " +
            value(lab.fcp, " ms"),
        );
      if (field)
        line(
          d +
            " · CrUX · " +
            field.level +
            " · " +
            field.from +
            " – " +
            field.to +
            " · LCP " +
            value(field.lcp, " ms") +
            " · INP " +
            value(field.inp, " ms") +
            " · CLS " +
            value(field.cls),
        );
    }
    for (const check of doc.checks.filter((x) => x.url === p.url)) {
      const r = rules[check.rule];
      line(
        [
          statusText(check.state, t),
          doc.overrides?.[check.rule]?.[lang] || r[lang],
          check.device,
        ]
          .filter(Boolean)
          .join(" · "),
        "strong",
      );
      line(
        [r.method, check.evidence, check.target].filter(Boolean).join(" · "),
        "detail",
      );
      if (!["pass", "na"].includes(check.state)) line(r.fix[lang]);
    }
  }
  line(
    t(
      "Confirmă manual rezultatele și repetă analiza după modificări. Acest document nu certifică conformitatea.",
      "Verify findings manually and repeat the audit after changes. This document does not certify compliance.",
    ),
    "detail",
  );
  await pdfMake
    .createPdf({
      pageSize: "A4",
      pageMargins: [44, 45, 44, 55],
      info: { title, author: label },
      defaultStyle: { fontSize: 10, lineHeight: 1.24, color: "#153343" },
      styles: {
        title: { fontSize: 27, bold: true, margin: [0, 5, 0, 9] },
        section: {
          fontSize: 15,
          bold: true,
          color: "#056659",
          margin: [0, 17, 0, 5],
        },
        label: {
          fontSize: 11,
          bold: true,
          color: "#056659",
          margin: [0, 4, 0, 6],
        },
        strong: { bold: true, margin: [0, 8, 0, 2] },
        detail: { fontSize: 9, color: "#465e6a", margin: [0, 3, 0, 4] },
        body: { margin: [0, 2, 0, 2] },
      },
      footer: (i, n) => ({
        text: title + "     /     " + i + " · " + n,
        alignment: "right",
        fontSize: 9,
        margin: [44, 12, 44, 0],
      }),
      content: body,
    })
    .download((doc.full ? "report" : "summary") + "-" + lang + ".pdf");
}
