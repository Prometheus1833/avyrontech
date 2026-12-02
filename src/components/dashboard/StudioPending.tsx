import { studioCategories, studioInDevelopment } from "@/features/avyStudio/registry";
import { studioDivisions } from "@/features/avyStudio/catalogCopy";

export default function StudioPending() {
  const pending = studioCategories.filter(
    (category) => studioInDevelopment.has(category.id),
  );
  return (
    <section className="space-y-4">
      <h1 className="font-display text-2xl font-bold">
        AVY Studio · în dezvoltare
      </h1>
      <p className="text-sm text-slate-400">
        Aceste servicii sunt vizibile intern până la finalizarea lor.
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
                <div
                  key={category.id}
                  className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-2 text-sm"
                >
                  <span>{category.ro}</span>
                  <span className="text-xs text-slate-400">
                    În dezvoltare
                  </span>
                </div>
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}
