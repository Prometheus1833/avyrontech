import { useState } from "react";
import { familyRecords, parseFamilyTree, type FamilyMember } from "./familyTree";

const blank = { name: "", birthYear: "", parents: [] as string[] };
export default function FamilyTreeEditor({ people, onChange, ro }: {
  people: FamilyMember[]; onChange: (people: FamilyMember[]) => void; ro: boolean;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState(blank);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const t = (romanian: string, english: string) => ro ? romanian : english;
  const control = "min-h-11 rounded-lg border bg-background px-3";
  const records = familyRecords(people, ro);
  function reset() { setEditing(null); setDraft(blank); setError(""); }
  function save() {
    const person = { ...draft, id: editing || crypto.randomUUID() };
    try {
      onChange(parseFamilyTree(editing ? people.map(item => item.id === editing ? person : item) : [...people, person]));
      reset();
    } catch { setError(t("Verifică numele, anul și părinții selectați. O persoană nu poate fi propriul strămoș.", "Check the name, year and parents. A person cannot be their own ancestor.")); }
  }
  return <section aria-label={t("Arbore genealogic", "Family tree")} className="grid gap-3 border-y py-4">
    <h3 className="text-xl font-semibold">{t("Arbore genealogic", "Family tree")}</h3>
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="grid gap-1">{t("Numele persoanei", "Person’s name")}
        <input className={control} maxLength={100} value={draft.name} onChange={event => setDraft({...draft, name:event.target.value})} />
      </label>
      <label className="grid gap-1">{t("Anul nașterii (opțional)", "Birth year (optional)")}
        <input className={control} inputMode="numeric" maxLength={4} value={draft.birthYear} onChange={event => setDraft({...draft, birthYear:event.target.value})} />
      </label>
      {people.some(person => person.id !== editing) && [0,1].map(index => <label key={index} className="grid gap-1">
        {t("Părinte", "Parent")} {index + 1}
        <select className={control} value={draft.parents[index] || ""} onChange={event => {
          const parents = [...draft.parents]; parents[index] = event.target.value;
          setDraft({...draft, parents:parents.filter(Boolean)});
        }}>
          <option value="">{t("Nespecificat", "Unspecified")}</option>
          {people.filter(person => person.id !== editing && !draft.parents.some((id,i) => i !== index && id === person.id)).map(person =>
            <option key={person.id} value={person.id}>{person.name}{person.birthYear && " (" + person.birthYear + ")"}</option>)}
        </select>
      </label>)}
    </div>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={control} disabled={!draft.name.trim() || (!editing && people.length >= 100)} onClick={save}>
        {editing ? t("Salvează persoana", "Save person") : t("Adaugă persoana", "Add person")}
      </button>
      {editing && <button type="button" className={control} onClick={reset}>{t("Anulează editarea", "Cancel editing")}</button>}
    </div>
    {error && <p role="alert">{error}</p>}
    {people.length > 0 && <>
      <label className="grid gap-1">{t("Caută în arbore", "Search family tree")}
        <input type="search" className={control} value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <ul className="divide-y">{records.filter(record => record.title.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).map(({person,title,parents,generation}) =>
        <li key={person.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
          <div><strong>{title}</strong><p>{t("Generația", "Generation")} {generation}{parents && " · " + t("Părinți", "Parents") + " · " + parents}</p></div>
          <div className="flex gap-2">
            <button type="button" className={control} onClick={() => {setEditing(person.id); setDraft(person); setError("");}}>
              {t("Editează", "Edit")}<span className="sr-only"> {title}</span>
            </button>
            <button type="button" className={control} disabled={people.some(item => item.parents.includes(person.id))} onClick={() => {
              onChange(people.filter(item => item.id !== person.id)); if (editing === person.id) reset();
              else setDraft({...draft, parents:draft.parents.filter(id => id !== person.id)});
            }}>{t("Elimină", "Remove")}<span className="sr-only"> {title}</span></button>
          </div>
        </li>)}</ul>
    </>}
  </section>;
}
