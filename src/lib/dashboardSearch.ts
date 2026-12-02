import { sectionsFor, type Access, type SectionId } from "./access";
import { dashboardSectionMeta } from "../components/dashboard/dashboardNavigation";
import { SERVICE_PAGES } from "../shared/servicePagePolicy";
export type DashboardCommand = {
  key: string;
  section: SectionId;
  label: string;
  hint: string;
  group: string;
  search: string;
  params?: Record<string, string>;
  href?: string;
};
export const normalizeDashboardSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("ro");
export function dashboardCommands(access: Access): DashboardCommand[] {
  const sections = sectionsFor(access).filter((s) => s.navigation !== false || (access.isStaff && s.id === "studio-pending"));
  const commands: DashboardCommand[] = sections.map((s) => {
    const meta = dashboardSectionMeta(s.id, access.isClient);
    return {
      key: s.id,
      section: s.id,
      label: meta.label,
      hint: meta.hint,
      group: s.group,
      search: normalizeDashboardSearch(
        `${meta.label} ${meta.commandLabel} ${meta.hint} ${access.isClient ? (s.id === "documents" ? "documente contracte oferte facturi proiecte servicii abonamente produse" : s.id === "subscriptions" ? "mentenanta abonamente planuri facturare" : s.keywords.join(" ")) : s.keywords.join(" ")}`,
      ),
    };
  });
  if (access.isStaff && sections.some(s => s.id === "clients")) {
    commands.push({
      key: "clients:registered", section: "clients", group: "relations",
      label: "Conturi înregistrate", hint: "Verificare, ultima autentificare și fișele asociate",
      search: normalizeDashboardSearch("conturi înregistrate utilizatori parteneri verificare ultima autentificare monitorizare"),
      params: { clientView: "registered" },
    });
  }
  if (access.isSuperAdmin && sections.some(s => s.id === "os-centers")) {
    for (const [core,label,hint] of [
      ["integrations","Integrări și sincronizări","Configurarea conexiunilor și verificarea sincronizărilor"],
      ["automations","Automatizări","Configurarea și urmărirea execuțiilor"],
    ] as const) {
      commands.push({key: "os-centers:"+core, section: "os-centers", group: "os", label, hint,
        search: normalizeDashboardSearch(label+" "+hint), params: {core}});
    }
  }
  if (sections.some((s) => s.id === "servicii-avyron"))
    for (const page of SERVICE_PAGES.filter((p) => p.key !== "overview"))
      commands.push({
        key: `service:${page.key}`,
        section: "servicii-avyron",
        label: page.name,
        hint: "Configurarea paginii și ofertei serviciului",
        group: "servicii",
        search: normalizeDashboardSearch(
          `${page.name} serviciu configurare pagina oferta`,
        ),
        params: { service: page.key, serviceGroup: "" },
      });
  return commands;
}
export function rankDashboardCommands(
  commands: DashboardCommand[],
  query: string,
  recent: string[],
  current: SectionId,
) {
  const normalized = normalizeDashboardSearch(query.trim()),
    terms = normalized.split(/\s+/).filter(Boolean);
  const common = [
    "projects",
    "leads",
    "intern",
    "documents",
    "finance",
    "ai-os",
    "clients",
  ];
  const group = commands.find((c) => c.section === current)?.group;
  const score = (c: DashboardCommand) => {
    const title = normalizeDashboardSearch(c.label);
    if (terms.length)
      return (
        (title === normalized ? 1000 : 0) +
        (title.startsWith(normalized) ? 300 : 0) +
        terms.reduce((n, t) => n + (title.includes(t) ? 50 : 10), 0) +
        (recent.includes(c.key) ? 3 : 0)
      );
    const visited = recent.indexOf(c.key),
      preferred = common.indexOf(c.section);
    return (
      (visited >= 0 ? 300 - visited * 10 : 0) +
      (c.group === group ? 20 : 0) +
      (preferred >= 0 ? 100 - preferred * 5 : 0) -
      (c.key === current ? 150 : 0)
    );
  };
  return commands
    .filter((c) => terms.every((t) => c.search.includes(t)))
    .sort((a, b) => score(b) - score(a) || a.label.localeCompare(b.label, "ro"))
    .slice(0, 8);
}
