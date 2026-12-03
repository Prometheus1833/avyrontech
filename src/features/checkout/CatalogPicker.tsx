import { useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";
import {
  categoryPaths,
  publicStudioCategories,
} from "@/features/avyStudio/registry";
import type { Choice } from "./catalog";

const sections = ["Servicii", "Produse Development", "AVY Studio"] as const;
export default function CatalogPicker({
  choices,
  full,
  add,
}: {
  choices: Choice[];
  full: boolean;
  add: (c: Choice) => void;
}) {
  const [section, setSection] = useState<(typeof sections)[number]>("Servicii");
  const [choice, setChoice] = useState(""),
    [studio, setStudio] = useState<string>(publicStudioCategories[0].id);
  const items = choices.filter((i) =>
    section === "Servicii" ? !i.productSlug : !!i.productSlug,
  );
  const selected = items.find((i) => i.key === choice) ?? items[0];
  const editor =
    publicStudioCategories.find((c) => c.id === studio) ??
    publicStudioCategories[0];
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <div className="ck-catalog">
      <div
        role="group"
        aria-label="Categorii de catalog"
        className="ck-categories"
      >
        {sections.map((s) => (
          <button
            type="button"
            key={s}
            aria-pressed={section === s}
            onClick={() => {
              setSection(s);
              setChoice("");
            }}
          >
            {s}
          </button>
        ))}
      </div>
      {section === "AVY Studio" ? (
        <div className="ck-picker">
          <label>
            Atelier AVY Studio
            <select value={studio} onChange={(e) => setStudio(e.target.value)}>
              {publicStudioCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.ro}
                </option>
              ))}
            </select>
          </label>
          <Link className="ck-action" to={categoryPaths(editor).ro}>
            Configurează în studio ↗
          </Link>
        </div>
      ) : (
        <form
          className="ck-picker"
          onSubmit={(e) => {
            e.preventDefault();
            if (selected && !selected.configure) add(selected);
          }}
        >
          <label>
            Adaugă din catalog
            <select
              disabled={!items.length}
              value={selected?.key || ""}
              onChange={(e) => setChoice(e.target.value)}
            >
              {!items.length && (
                <option value="">Niciun articol disponibil</option>
              )}
              {groups.map((g) => (
                <optgroup label={g} key={g}>
                  {items
                    .filter((i) => i.group === g)
                    .map((i) => (
                      <option key={i.key} value={i.key}>
                        {i.name} · {i.price}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          {selected?.configure ? (
            <Link className="ck-action" to={selected.configure}>
              Configurează ↗
            </Link>
          ) : (
            <button
              aria-label="Adaugă articolul selectat"
              disabled={!selected || full}
            >
              <Plus size={16} /> Adaugă
            </button>
          )}
        </form>
      )}
      {section !== "AVY Studio" && selected && (
        <p className="ck-catalog-meta">
          <code>
            {selected.sku === "custom-request" ? "La cerere" : selected.sku}
          </code>
          <span>{selected.price}</span>
        </p>
      )}
    </div>
  );
}
