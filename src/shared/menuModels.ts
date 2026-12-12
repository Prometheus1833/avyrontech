export const menuActivities = {
  dining: ["Restaurant și cafenea", "Restaurant & café"],
  beauty: ["Salon și spa", "Salon & spa"],
  stay: ["Hotel și pensiune", "Hotel & guesthouse"],
  experiences: ["Ateliere și experiențe", "Workshops & experiences"],
} as const;

export type MenuActivity = keyof typeof menuActivities;
type Model = {
  ro: string;
  en: string;
  entries: readonly (readonly [string, string, string])[];
};
export const menuModels: Record<MenuActivity, readonly Model[]> = {
  dining: [
    {
      ro: "Brunch de duminică",
      en: "Sunday brunch",
      entries: [
        ["Ouă poșate", "Poached eggs", "32 lei"],
        ["Toast cu avocado", "Avocado toast", "29 lei"],
        ["Limonadă cu mentă", "Mint lemonade", "16 lei"],
      ],
    },
    {
      ro: "La barul de cafea",
      en: "The coffee bar",
      entries: [
        ["Espresso dublu", "Double espresso", "12 lei"],
        ["Flat white", "Flat white", "17 lei"],
        ["Cold brew", "Cold brew", "18 lei"],
      ],
    },
    {
      ro: "Masa de prânz",
      en: "Lunch table",
      entries: [
        ["Supă de sezon", "Seasonal soup", "18 lei"],
        ["Risotto cu ciuperci", "Mushroom risotto", "36 lei"],
        ["Tartă cu mere", "Apple tart", "19 lei"],
      ],
    },
    {
      ro: "Seara la terasă",
      en: "Terrace evenings",
      entries: [
        ["Bruschete cu roșii", "Tomato bruschetta", "24 lei"],
        ["Platou de brânzeturi", "Cheese board", "45 lei"],
        ["Spritz de soc", "Elderflower spritz", "27 lei"],
      ],
    },
    {
      ro: "Vitrina dulce",
      en: "Pastry counter",
      entries: [
        ["Ecler cu vanilie", "Vanilla éclair", "18 lei"],
        ["Tartă cu lămâie", "Lemon tart", "21 lei"],
        ["Ciocolată caldă", "Hot chocolate", "16 lei"],
      ],
    },
  ],
  beauty: [
    {
      ro: "Ritualuri de spa",
      en: "Spa rituals",
      entries: [
        [
          "Masaj de relaxare · 50 min",
          "Relaxation massage · 50 min",
          "180 lei",
        ],
        ["Ritual cu uleiuri", "Oil ritual", "210 lei"],
        ["Acces saună", "Sauna visit", "60 lei"],
      ],
    },
    {
      ro: "Atelier de coafură",
      en: "Hair studio",
      entries: [
        ["Tuns și aranjat", "Cut and finish", "95 lei"],
        ["Coafat de seară", "Evening styling", "140 lei"],
        ["Tratament hidratant", "Hydrating treatment", "70 lei"],
      ],
    },
    {
      ro: "Barber shop",
      en: "Barber shop",
      entries: [
        ["Tuns clasic", "Classic cut", "65 lei"],
        ["Contur barbă", "Beard trim", "35 lei"],
        ["Pachet complet", "Cut and beard", "90 lei"],
      ],
    },
    {
      ro: "Studio de manichiură",
      en: "Nail studio",
      entries: [
        ["Manichiură clasică", "Classic manicure", "65 lei"],
        ["Ojă semipermanentă", "Gel polish", "95 lei"],
        ["Design minimalist", "Minimal nail art", "25 lei"],
      ],
    },
    {
      ro: "Îngrijire facială",
      en: "Facial care",
      entries: [
        ["Curățare delicată", "Gentle cleansing", "110 lei"],
        ["Ritual hidratant", "Hydration ritual", "145 lei"],
        ["Masaj facial", "Facial massage", "75 lei"],
      ],
    },
  ],
  stay: [
    {
      ro: "Bun venit în cameră",
      en: "In-room welcome",
      entries: [
        ["Coș cu fructe", "Fruit basket", "40 lei"],
        ["Flori în cameră", "Flowers in room", "75 lei"],
        ["Mic dejun în cameră", "Breakfast in bed", "55 lei"],
      ],
    },
    {
      ro: "Concierge",
      en: "Concierge desk",
      entries: [
        ["Transfer gară", "Station transfer", "50 lei"],
        ["Tur privat al orașului", "Private city tour", "160 lei"],
        ["Închiriere bicicletă", "Bike hire", "60 lei"],
      ],
    },
    {
      ro: "Dimineți la pensiune",
      en: "Guesthouse mornings",
      entries: [
        ["Mic dejun local", "Local breakfast", "45 lei"],
        ["Coș de picnic", "Picnic hamper", "85 lei"],
        ["Cafea la termos", "Coffee flask", "20 lei"],
      ],
    },
    {
      ro: "Timp pentru doi",
      en: "Time for two",
      entries: [
        ["Cină pe terasă", "Terrace dinner", "190 lei"],
        ["Degustare locală", "Local tasting", "120 lei"],
        ["Plecare târzie", "Late checkout", "65 lei"],
      ],
    },
    {
      ro: "Servicii pentru oaspeți",
      en: "Guest services",
      entries: [
        ["Spălătorie", "Laundry bag", "45 lei"],
        ["Pat suplimentar", "Extra bed", "70 lei"],
        ["Parcare pe zi", "Daily parking", "30 lei"],
      ],
    },
  ],
  experiences: [
    {
      ro: "Atelier de ceramică",
      en: "Pottery studio",
      entries: [
        ["Modelaj manual", "Hand building", "90 lei"],
        ["Roata olarului", "Potter’s wheel", "140 lei"],
        ["Glazurare", "Glazing session", "65 lei"],
      ],
    },
    {
      ro: "Tururi ghidate",
      en: "Guided walks",
      entries: [
        ["Orașul vechi", "Old town walk", "60 lei"],
        ["Tur fotografic", "Photo walk", "95 lei"],
        ["Plimbare la apus", "Sunset walk", "75 lei"],
      ],
    },
    {
      ro: "Școală de gătit",
      en: "Cooking school",
      entries: [
        ["Paste proaspete", "Fresh pasta", "150 lei"],
        ["Pâine cu maia", "Sourdough bread", "130 lei"],
        ["Degustare de uleiuri", "Olive oil tasting", "65 lei"],
      ],
    },
    {
      ro: "Atelier floral",
      en: "Flower workshop",
      entries: [
        ["Buchet de sezon", "Seasonal bouquet", "110 lei"],
        ["Coroniță de flori", "Flower crown", "85 lei"],
        ["Aranjament de masă", "Table arrangement", "145 lei"],
      ],
    },
    {
      ro: "Aventură în natură",
      en: "Outdoor adventures",
      entries: [
        ["Inițiere în caiac", "Kayak introduction", "100 lei"],
        ["Drumeție ghidată", "Guided hike", "90 lei"],
        ["Orientare în pădure", "Forest navigation", "70 lei"],
      ],
    },
  ],
};

export function menuModelFields(
  activity: MenuActivity,
  index: number,
  en: boolean,
): Record<string, string> {
  const model = menuModels[activity][index];
  return {
    menuActivity: activity,
    menuModel: String(index),
    name: model[en ? "en" : "ro"],
    lines: model.entries
      .map((entry) => entry[en ? 1 : 0] + " · " + entry[2])
      .join("\n"),
  };
}
