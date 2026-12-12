import { menuModelFields } from "@/shared/menuModels";
import { validCardLink } from "@/shared/cardTemplates";
import { useAuth } from "@/hooks/useAuth";
import { studioExports } from "@/shared/digitalExports";
import WorkspaceVersions from "./WorkspaceVersions";
import { designItems, initialCardFields, isDesignService, parseDesignDraft } from "./designDraft";

type Props = {
  service: string;
  fields: Record<string, string>;
  onOpen: (fields: Record<string, string>) => void;
  lang: "ro" | "en";
  busy: boolean;
  lock: (busy: boolean) => void;
};

export default function DesignWorkspace({ service, fields, onOpen, lang, busy, lock }: Props) {
  const { user, isStaff } = useAuth();
  if (!user || isStaff || !isDesignService(service) || !import.meta.env.VITE_STUDIO_PUBLISHABLE_KEY?.startsWith("sb_publishable_")) return null;
  const item = designItems[service];
  const title = fields.name?.trim() || "";
  const initialMenu = service === "meniu-digital" ? menuModelFields("dining",0,lang === "en") : {};
  const pristine = Object.entries(fields).every(([key, value]) => !value || initialMenu[key] === value || (service === "carte-de-vizita" && key === "qrMode" && value === "off") || (item === "carte-de-vizita" && value === initialCardFields[key]));
  return <WorkspaceVersions key={service + user.id} owner={user.id} ro={lang === "ro"}
    prefix={"avy-design--" + service + "--"} sectionId="design-workspace"
    value={{ version: 1, title, service, fields }} canSave={Boolean(title) && (!fields.qrUrl || validCardLink(fields.qrUrl)) && studioExports[item].fields.every(([key]) => (fields[key]?.length ?? 0) <= (key === "lines" ? 4000 : 100))}
    canOpen={pristine} busy={busy} lock={lock} parse={raw => parseDesignDraft(raw, service)}
    onOpen={draft => onOpen(draft.fields)} />;
}
