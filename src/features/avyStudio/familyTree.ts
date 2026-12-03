import { z } from "zod";

const ancestor = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(100),
  birthYear: z.string().regex(/^(?:[1-9]\d{3})?$/),
  parents: z.array(z.string().uuid()).max(2),
}).strict();
export type FamilyMember = z.infer<typeof ancestor>;

export function familyGenerations(people: readonly FamilyMember[]) {
  const members = new Map(people.map(person => [person.id, person]));
  if (members.size !== people.length) throw Error("duplicate_family_member");
  const levels = new Map<string, number>();
  const visiting = new Set<string>();
  function visit(id: string): number {
    const known = levels.get(id);
    if (known !== undefined) return known;
    const person = members.get(id);
    if (!person || visiting.has(id) || new Set(person.parents).size !== person.parents.length) throw Error("invalid_family_relationship");
    visiting.add(id);
    const level = 1 + Math.max(0, ...person.parents.map(visit));
    visiting.delete(id);
    levels.set(id, level);
    return level;
  }
  for (const person of people) visit(person.id);
  return levels;
}

export function parseFamilyTree(data: unknown): FamilyMember[] {
  const people = z.array(ancestor).max(100).parse(data);
  familyGenerations(people);
  return people;
}

export function familyRecords(people: readonly FamilyMember[], ro: boolean) {
  const levels = familyGenerations(people);
  const names = new Map(people.map(person => [person.id, person.name]));
  return [...people].sort((a, b) => levels.get(a.id)! - levels.get(b.id)! ||
    (a.birthYear || "9999").localeCompare(b.birthYear || "9999") || a.name.localeCompare(b.name, ro ? "ro" : "en"))
    .map(person => ({
      person,
      title: person.name + (person.birthYear ? " (" + person.birthYear + ")" : ""),
      parents: person.parents.map(id => names.get(id)!).join(", "),
      generation: levels.get(person.id)!,
    }));
}
