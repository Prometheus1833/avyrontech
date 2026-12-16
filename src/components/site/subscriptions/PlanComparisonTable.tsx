import type { ReactNode } from "react";

type ComparisonCell = { name: string; price: string; secondary?: string };
export type ComparisonRow = {
  id: string;
  title: string;
  icon: ReactNode;
  cells: (ComparisonCell | null)[];
};

type Props = {
  caption: string;
  categoryLabel: string;
  tiers: string[];
  rows: ComparisonRow[];
};

export default function PlanComparisonTable({ caption, categoryLabel, tiers, rows }: Props) {
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-foreground/10 bg-card sm:mt-4">
      <table role="table" className="block w-full text-sm sm:table sm:table-fixed sm:border-collapse">
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup" className="sr-only bg-foreground/[0.04] sm:not-sr-only sm:table-header-group">
          <tr role="row">
            <th scope="col" role="columnheader" className="w-[30%] px-3 py-2 text-left text-xs">{categoryLabel}</th>
            {tiers.map(tier => <th key={tier} scope="col" role="columnheader" className="px-2 py-2 text-center text-xs">{tier}</th>)}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block sm:table-row-group">
          {rows.map(row => (
            <tr key={row.id} role="row" className="grid grid-cols-3 border-t border-foreground/10 sm:table-row">
              <th scope="row" role="rowheader" className="col-span-3 bg-foreground/[0.035] px-2.5 py-1.5 text-left text-xs font-semibold sm:bg-transparent sm:px-3 sm:py-2.5 sm:text-sm">
                <a href={`#${row.id}`} className="inline-flex items-center gap-1.5 hover:underline">{row.icon}{row.title}</a>
              </th>
              {row.cells.map((cell, index) => (
                <td key={tiers[index]} role="cell" className="min-w-0 border-l border-foreground/10 p-1.5 text-center first-of-type:border-l-0 sm:border-l-0 sm:px-2 sm:py-2">
                  {cell ? <>
                    <span className="block break-words text-[11px] leading-tight text-foreground/75">{cell.name}</span>
                    <span className="mt-0.5 block text-xs font-bold leading-tight tabular-nums sm:text-sm">{cell.price}</span>
                    {cell.secondary && <span className="mt-0.5 block text-[10px] leading-tight tabular-nums text-foreground/70">{cell.secondary}</span>}
                  </> : "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
