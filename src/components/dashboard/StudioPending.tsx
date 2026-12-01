import { studioCategories, categoryPaths } from "@/features/avyStudio/registry";
import { studioDivisions } from "@/features/avyStudio/catalogCopy";
import { publicSiteHref } from "@/lib/appHost";

export default function StudioPending() {
  // Logo already has dedicated 2D and 3D operations. Keep its controls there.
  const pending = studioCategories.filter(
    (category) => category.id !== "logo-profesional",
  );
  return (
    <section className="space-y-4">
      <h1 className="font-display text-2xl font-bold">
        AVY Studio · fără flux intern
      </h1>
      <p className="text-sm text-slate-400">
        Alege o divizie pentru a consulta instrumentele publice. Comenzile de pregătire asistată se gestionează în Financiar, la Încasări și plăți.
      </p>
      {studioDivisions.ro.map((division) => {
        const categories = pending.filter(
          (category) => category.division === division.id,
        );
        if (!categories.length) return null;
        return (
          <details
            key={division.id}
            className="rounded-xl border border-white/10 p-4"
          >
            <summary className="cursor-pointer font-semibold">
              {division.name} ({categories.length})
            </summary>
            <div className="mt-2 divide-y divide-white/10">
              {categories.map((category) => (
                <a
                  key={category.id}
                  href={publicSiteHref(categoryPaths(category).ro)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2 text-sm hover:underline"
                >
                  <span>{category.ro}</span>
                  <span className="text-xs text-slate-400">
                    {category.stage === "local-tool" || category.stage === "document-editor"
                      ? "Deschide instrumentul"
                      : "Consultă fișa"}
                  </span>
                </a>
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}
