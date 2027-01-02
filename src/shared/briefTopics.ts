// Only fixed topics may reach the quote form. Never copy a query value into a lead.
export const briefTopics = {
  website: [
    "Business website",
    "What should a buyer understand on the first visit?",
    "Which services need their own pages?",
    "What should visitors do next?",
    "Who can supply copy and photography?",
  ],
  subscription: [
    "Website subscription",
    "Plan the launch and the work you need each month.",
    "Which pages do you need at launch?",
    "How often will the offer change?",
    "Which domain and mailboxes must stay in service?",
  ],
  ecommerce: [
    "Online store",
    "Follow a product from the catalogue to fulfilment.",
    "How many products and variants do you manage?",
    "Where do stock levels and prices come from?",
    "Which payment, shipping and invoicing services do you use?",
  ],
  application: [
    "Web and mobile apps",
    "Define one workflow for the first release.",
    "Who uses the app and what must each role see?",
    "Which task should they complete first?",
    "Which systems need to exchange data?",
  ],
  ai: [
    "AI agents and automation",
    "Choose a repeatable task with a clear handover to a person.",
    "Which request takes up the most time?",
    "Which sources may the assistant use?",
    "What decisions require human approval?",
  ],
  ads: [
    "Digital advertising",
    "Connect campaign spend to a measurable customer action.",
    "Which offer and market are you targeting?",
    "What makes a lead valuable to your team?",
    "Which conversion can you already measure?",
  ],
  logo3d: [
    "3D logo design",
    "Plan how your mark will work in motion and in print.",
    "What name should appear?",
    "Where will the logo be used?",
    "Which flat, animated or 3D files do you need?",
  ],
  branding: [
    "Brand identity",
    "Build a visual direction across the channels your customers use.",
    "Which brand elements must stay?",
    "Which audiences should recognise the brand?",
    "Which materials will you need first?",
  ],
  blog: [
    "Professional blog",
    "Set an editorial focus and a publishing workflow.",
    "What do customers ask before buying?",
    "Who writes and approves articles?",
    "Which existing posts and links must be kept?",
  ],
  qa: [
    "Web and mobile testing",
    "Put the most important user journeys first.",
    "Which tasks must work before release?",
    "Which browsers and devices matter most?",
    "What should happen when a step fails?",
  ],
  audit: [
    "Website audit",
    "Describe the public page and the problem you can reproduce.",
    "Which public URL should we review?",
    "What do you expect a visitor to do?",
    "Where does the journey break down?",
  ],
  maintenance: [
    "Website maintenance",
    "Identify what needs routine updates and what needs urgent attention.",
    "What platform is the website built on?",
    "Which issues recur?",
    "Who approves changes and when can they go live?",
  ],
} as const;

export function briefPrompt(id: string | null) {
  if (!id || !Object.prototype.hasOwnProperty.call(briefTopics, id)) return "";
  const [service, , ...questions] = briefTopics[id as keyof typeof briefTopics];
  return service + "\n\n" + questions.join("\n\n");
}
