import { useState } from "react";
import {
  blankMenuItem, menuLimits, menuLines, parseMenuComposition, readMenuComposition,
  type MenuComposition, type MenuItem, type MenuPage,
} from "@/shared/menuComposition";

const control = "min-h-11 w-full min-w-0 rounded-lg border bg-background px-3 py-2";
const action = "min-h-10 rounded-lg border px-3 text-xs font-semibold hover:bg-muted disabled:opacity-50";

export default function MenuContent({ fields, onChange, en }: {
  fields: Record<string, string>;
  onChange: (value: Record<string, string>) => void;
  en: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const [limitReached, setLimitReached] = useState(false);
  const composition = readMenuComposition(fields);
  const { pages } = composition;
  const index = Math.min(selected, pages.length - 1);
  const page = pages[index];
  const count = pages.reduce((sum, entry) => sum + entry.items.length, 0);
  const form = "purchase-meniu-digital";

  function save(next: MenuComposition, nextPage = index) {
    const menuComposition = JSON.stringify(next);
    if (!parseMenuComposition(menuComposition)) {
      setLimitReached(true);
      return;
    }
    setLimitReached(false);
    onChange({ ...fields, lines: menuLines(next), menuComposition });
    setSelected(nextPage);
  }

  const editPage = (next: MenuPage) => save({
    ...composition, pages: pages.map((entry, i) => i === index ? next : entry),
  });
  const editItem = (position: number, patch: Partial<MenuItem>) => editPage({
    ...page, items: page.items.map((item, i) => i === position ? { ...item, ...patch } : item),
  });
  const movePage = (step: -1 | 1) => {
    const next = [...pages];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    save({ ...composition, pages: next }, index + step);
  };
  const supplemental = [
    { field: "description", ro: "Descriere", en: "Description" },
    { field: "portion", ro: "Porție / durată", en: "Portion / duration" },
    { field: "allergens", ro: "Alergeni declarați", en: "Declared allergens" },
  ] as const;

  return (
    <div className="grid gap-4">
      <input type="hidden" form={form} name="lines" value={fields.lines || ""} />
      {fields.menuComposition && <input type="hidden" form={form} name="menuComposition" value={fields.menuComposition} />}
      <fieldset className="grid min-w-0 gap-3 rounded-xl border p-3.5">
        <legend className="px-1 font-semibold">{en ? "Pages and items" : "Pagini și poziții"}</legend>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <label className="grid gap-1 text-sm">{en ? "Page to edit" : "Pagina editată"}
            <select className={control} value={index} onChange={event => setSelected(Number(event.target.value))}>
              {pages.map((item, i) => <option value={i} key={i}>
                {en ? "Page" : "Pagina"} {i + 1}{item.title && " · " + item.title}
              </option>)}
            </select>
          </label>
          <button type="button" className={action} disabled={pages.length >= menuLimits.pages || count >= menuLimits.items}
            onClick={() => save({ ...composition, pages: [...pages, { title: "", items: [blankMenuItem()] }] }, pages.length)}>
            {en ? "Add a page" : "Adaugă o pagină"}
          </button>
        </div>
        {pages.length > 1 && <div className="flex flex-wrap gap-1.5">
          <button type="button" className={action} disabled={index === 0} onClick={() => movePage(-1)}>
            {en ? "Move page earlier" : "Mută pagina înainte"}
          </button>
          <button type="button" className={action} disabled={index === pages.length - 1} onClick={() => movePage(1)}>
            {en ? "Move page later" : "Mută pagina după"}
          </button>
          <button type="button" className={action} onClick={() => save({ ...composition, pages: pages.filter((_, i) => i !== index) }, Math.max(0, index - 1))}>
            {en ? "Remove page" : "Elimină pagina"}
          </button>
        </div>}
        <label className="grid gap-1 text-sm">{en ? "Page or section title" : "Titlu pagină sau secțiune"}
          <input className={control} value={page.title} maxLength={menuLimits.pageTitle} onChange={event => editPage({ ...page, title: event.target.value })} />
        </label>
        <p className="text-xs text-muted-foreground">
          {en ? "Long sections continue on another printed page. Enter prices with your currency." : "Secțiunile lungi continuă pe încă o pagină la tipărire. Scrie prețurile împreună cu moneda."}
        </p>
        <div className="grid gap-2.5">
          {page.items.map((item, position) => (
            <div key={index + ":" + position} className="min-w-0 rounded-lg border p-2.5">
              <div className="grid grid-cols-[minmax(0,1fr)_minmax(5rem,.5fr)] gap-2">
                <label className="grid min-w-0 gap-1 text-sm">{en ? "Item" : "Poziție"} {position + 1}
                  <input form={form} className={control} required pattern={".*\\S.*"} value={item.name} maxLength={menuLimits.name}
                    onChange={event => editItem(position, { name: event.target.value })} />
                </label>
                <label className="grid min-w-0 gap-1 text-sm">{en ? "Price" : "Preț"} {position + 1}
                  <input form={form} className={control} required pattern={".*\\S.*"} value={item.price} maxLength={menuLimits.price}
                    onChange={event => editItem(position, { price: event.target.value })} />
                </label>
              </div>
              <details className="mt-1.5 text-sm">
                <summary className="cursor-pointer py-1.5 font-medium">{en ? "Description, portion and allergens" : "Descriere, porție și alergeni"}</summary>
                <div className="mt-1 grid gap-2">
                  {supplemental.map(({ field, ro, en: english }) => <label key={field} className="grid gap-1">
                    {en ? english : ro}
                    <input className={control} value={item[field]} maxLength={menuLimits[field]}
                      onChange={event => editItem(position, { [field]: event.target.value })} />
                  </label>)}
                </div>
              </details>
              {page.items.length > 1 && <div className="flex flex-wrap gap-1.5">
                {position > 0 && <button type="button" className={action} onClick={() => {
                  const items = [...page.items];
                  [items[position - 1], items[position]] = [items[position], items[position - 1]];
                  editPage({ ...page, items });
                }}>{en ? "Move up" : "Mută mai sus"}</button>}
                <button type="button" className={action} onClick={() => editPage({ ...page, items: page.items.filter((_, i) => i !== position) })}>
                  {en ? "Remove" : "Elimină"} {position + 1}
                </button>
              </div>}
            </div>
          ))}
        </div>
        <button type="button" className={action + " justify-self-start"} disabled={count >= menuLimits.items}
          onClick={() => editPage({ ...page, items: [...page.items, blankMenuItem()] })}>
          {en ? "Add an item" : "Adaugă o poziție"}
        </button>
      </fieldset>
      <fieldset className="grid min-w-0 gap-2 rounded-xl border p-3.5">
        <legend className="px-1 font-semibold">{en ? "Covers and footer" : "Coperte și subsol"}</legend>
        <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={composition.front}
          onChange={event => save({ ...composition, front: event.target.checked })} />
          {en ? "Add a front cover" : "Adaugă copertă față"}
        </label>
        {composition.front && <div className="grid gap-2 sm:grid-cols-2">
          <label className="grid gap-1 text-sm">{en ? "Cover title" : "Titlu copertă"}
            <input className={control} value={composition.coverTitle} maxLength={menuLimits.coverTitle} placeholder={fields.name}
              onChange={event => save({ ...composition, coverTitle: event.target.value })} />
          </label>
          <label className="grid gap-1 text-sm">{en ? "Cover subtitle" : "Subtitlu copertă"}
            <input className={control} value={composition.coverSubtitle} maxLength={menuLimits.coverSubtitle}
              onChange={event => save({ ...composition, coverSubtitle: event.target.value })} />
          </label>
        </div>}
        <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={composition.back}
          onChange={event => save({ ...composition, back: event.target.checked })} />
          {en ? "Add a back cover" : "Adaugă copertă verso"}
        </label>
        {composition.back && <label className="grid gap-1 text-sm">{en ? "Back cover text" : "Text copertă verso"}
          <input className={control} value={composition.backText} maxLength={menuLimits.footer}
            onChange={event => save({ ...composition, backText: event.target.value })} />
        </label>}
        <label className="grid gap-1 text-sm">{en ? "Footer on content pages" : "Subsol pe paginile de conținut"}
          <input className={control} value={composition.footer} maxLength={menuLimits.footer}
            placeholder={en ? "e.g. Contact or a note about prices" : "De exemplu, contact sau informații despre prețuri"}
            onChange={event => save({ ...composition, footer: event.target.value })} />
        </label>
      </fieldset>
      {limitReached && <p role="status" className="text-sm text-destructive">
        {en ? "This menu has reached its text limit. Shorten descriptions to add more." : "Meniul a atins limita de text. Scurtează descrierile pentru a adăuga mai mult."}
      </p>}
    </div>
  );
}
