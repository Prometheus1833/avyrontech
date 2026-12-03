import type { StudioQuoteService } from "@/shared/studioQuoteServices";

type Copy = readonly [ro: string, en: string];
type Field = { key: string; rows?: "workflow" | "assessment"; label: Copy; options?: readonly Copy[]; optional?: boolean };

export const quoteOptions: Record<StudioQuoteService, { action: Copy; fields: readonly Field[] }> = {
  "ambalaje-personalizate": {
    action: ["Configurează ambalajul", "Configure your packaging"],
    fields: [
      { key: "type", label: ["Ce pregătim?", "What are we designing?"], options: [["Etichetă", "Label"], ["Cutie", "Box"], ["Manșon", "Sleeve"]] },
      { key: "product", label: ["Produsul și recipientul", "Product and container"] },
      { key: "dimensions", label: ["Dimensiuni în mm", "Dimensions in mm"] },
      { key: "material", label: ["Material", "Material"], options: [["Hârtie", "Paper"], ["Folie", "Film"], ["Carton", "Cardboard"], ["Am nevoie de recomandare", "I need a recommendation"]] },
    ],
  },
  "materiale-publicitare": {
    action: ["Alege materialele", "Choose your materials"],
    fields: [
      { key: "type", label: ["Format publicitar", "Promotional format"], options: [["Flyer", "Flyer"], ["Afiș", "Poster"], ["Banner", "Banner"], ["Roll-up", "Roll-up"]] },
      { key: "placement", label: ["Unde va fi folosit?", "Where will it be used?"] },
      { key: "size", label: ["Format sau dimensiuni", "Size or dimensions"] },
    ],
  },
  "colantari-auto-design": {
    action: ["Configurează colantarea", "Configure vehicle graphics"],
    fields: [
      { key: "vehicle", label: ["Marcă, model și an", "Make, model and year"] },
      { key: "coverage", label: ["Suprafață", "Coverage"], options: [["Siglă și contact", "Logo and contact details"], ["Colantare parțială", "Partial wrap"], ["Colantare integrală", "Full wrap"]] },
      { key: "town", label: ["Localitatea pentru măsurători și montaj", "Town for measurement and fitting"] },
    ],
  },
  "manager-fluxuri": {
    action: ["Definește fluxul", "Define your workflow"],
    fields: [
      { key: "type", label: ["Ce vrei să urmărești?", "What do you need to track?"], options: [["Aprobări interne", "Internal approvals"], ["Lucrări în desfășurare", "Jobs in progress"], ["Aprobări și lucrări", "Approvals and jobs"]] },
      { key: "stages", rows:"workflow", label: ["Etapele fluxului", "Workflow stages"] },
      { key: "roles", optional:true, label: ["Condiția de aprobare finală", "Final approval condition"] },
    ],
  },
  "teste-profesionale": {
    action: ["Configurează evaluarea", "Configure your assessment"],
    fields: [
      { key: "topic", label: ["Domeniul evaluării", "Assessment topic"] },
      { key: "format", label: ["Tipul întrebărilor", "Question format"], options: [["Grilă", "Multiple choice"], ["Răspuns liber", "Open response"], ["Mixt", "Mixed"]] },
      { key: "audience", label: ["Participanți și nivel", "Participants and level"] },
      { key: "questions", rows:"assessment", label:["Întrebări și punctaj","Questions and marks"] },
      { key: "scoring", label: ["Reguli de punctare", "Scoring rules"], optional: true },
    ],
  },
};
