import type { StudioQuoteService } from "@/shared/studioQuoteServices";

type Copy = readonly [ro: string, en: string];
type Field = { key: string; label: Copy; placeholder?: Copy; options?: readonly Copy[]; optional?: boolean };

export const quoteOptions: Record<StudioQuoteService, { action: Copy; fields: readonly Field[] }> = {
  "ambalaje-personalizate": {
    action: ["Configurează ambalajul", "Configure your packaging"],
    fields: [
      { key: "type", label: ["Ce pregătim?", "What are we designing?"], options: [["Etichetă", "Label"], ["Cutie", "Box"], ["Manșon", "Sleeve"]] },
      { key: "product", label: ["Produsul și recipientul", "Product and container"], placeholder: ["Ex. miere de tei, borcan de 350 g", "E.g. honey in a 350 g jar"] },
      { key: "dimensions", label: ["Dimensiuni în mm", "Dimensions in mm"], placeholder: ["Ex. 70 × 45 pentru etichetă sau L × l × h pentru cutie", "E.g. 70 × 45 for a label or L × W × H for a box"] },
      { key: "material", label: ["Material", "Material"], options: [["Hârtie", "Paper"], ["Folie", "Film"], ["Carton", "Cardboard"], ["Am nevoie de recomandare", "I need a recommendation"]] },
    ],
  },
  "materiale-publicitare": {
    action: ["Alege materialele", "Choose your materials"],
    fields: [
      { key: "type", label: ["Format publicitar", "Promotional format"], options: [["Flyer", "Flyer"], ["Afiș", "Poster"], ["Banner", "Banner"], ["Roll-up", "Roll-up"]] },
      { key: "placement", label: ["Unde va fi folosit?", "Where will it be used?"], placeholder: ["Ex. stand interior sau distribuție la eveniment", "E.g. indoor stand or event handout"] },
      { key: "size", label: ["Format sau dimensiuni", "Size or dimensions"], placeholder: ["Ex. A5 pentru flyer, 85 × 200 cm pentru roll-up", "E.g. A5 flyer, 85 × 200 cm roll-up"] },
    ],
  },
  "colantari-auto-design": {
    action: ["Configurează colantarea", "Configure vehicle graphics"],
    fields: [
      { key: "vehicle", label: ["Marcă, model și an", "Make, model and year"], placeholder: ["Ex. Ford Transit Custom 2023", "E.g. Ford Transit Custom 2023"] },
      { key: "coverage", label: ["Suprafață", "Coverage"], options: [["Siglă și contact", "Logo and contact details"], ["Colantare parțială", "Partial wrap"], ["Colantare integrală", "Full wrap"]] },
      { key: "town", label: ["Localitatea pentru măsurători și montaj", "Town for measurement and fitting"] },
    ],
  },
  "manager-fluxuri": {
    action: ["Definește fluxul", "Define your workflow"],
    fields: [
      { key: "type", label: ["Ce vrei să urmărești?", "What do you need to track?"], options: [["Aprobări interne", "Internal approvals"], ["Lucrări în desfășurare", "Jobs in progress"], ["Aprobări și lucrări", "Approvals and jobs"]] },
      { key: "stages", label: ["Etapele fluxului", "Workflow stages"], placeholder: ["Ex. cerere → verificare → aprobare → predare", "E.g. request → review → approval → handover"] },
      { key: "roles", label: ["Cine lucrează și cine aprobă?", "Who does the work and who approves it?"], placeholder: ["Ex. tehnician, coordonator, client", "E.g. technician, supervisor, client"] },
    ],
  },
  "teste-profesionale": {
    action: ["Configurează evaluarea", "Configure your assessment"],
    fields: [
      { key: "topic", label: ["Domeniul evaluării", "Assessment topic"], placeholder: ["Ex. proceduri de lucru pentru echipa de suport", "E.g. operating procedures for a support team"] },
      { key: "format", label: ["Tipul întrebărilor", "Question format"], options: [["Grilă", "Multiple choice"], ["Răspuns liber", "Open response"], ["Mixt", "Mixed"]] },
      { key: "audience", label: ["Participanți și nivel", "Participants and level"], placeholder: ["Ex. 12 colegi noi, nivel introductiv", "E.g. 12 new team members, introductory level"] },
      { key: "scoring", label: ["Reguli de punctare", "Scoring rules"], placeholder: ["Ex. prag de promovare 80%", "E.g. 80% pass mark"], optional: true },
    ],
  },
};
