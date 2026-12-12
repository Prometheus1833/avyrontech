import { TOOL_BASE } from "../produse/data/routes";
import type { ProductHubLocale } from "../produse/data/productLocales";

export const TOOL_PATHS: Record<ProductHubLocale, string> = {
  ...TOOL_BASE,
  it: "/it/strumenti",
  hu: "/hu/eszkozok",
  de: "/de/werkzeuge",
  fr: "/fr/outils",
  pl: "/pl/narzedzia",
};

export const TOOL_GROUPS = [
  [
    "generator-favicon",
    "generator-cod-qr",
    "generator-palete-contrast",
    "verificator-contrast",
    "optimizator-imagini-webp",
  ],
  ["generator-json-ld", "generator-meta-tag", "convertor-csv-json"],
  ["validator-iban", "calculator-tva", "calculator-cost-proiect"],
];

type HubCopy = {
  name: string;
  lead: string;
  groups: string[];
  editors: string;
  names?: string[];
};
export const TOOL_COPY: Record<ProductHubLocale, HubCopy> = {
  ro: {
    name: "Unelte",
    lead: "De la primul favicon la estimarea unui proiect. Alege ce vrei să creezi, să verifici sau să calculezi și lucrează direct în browser.",
    groups: [
      "Design și accesibilitate",
      "Date și vizibilitate",
      "Calcule și verificări",
    ],
    editors: "Deschide unealta",
  },
  en: {
    name: "Tools",
    lead: "From your first favicon to a project estimate. Choose what you want to create, check or calculate and work directly in your browser.",
    groups: [
      "Design and accessibility",
      "Data and discovery",
      "Calculations and checks",
    ],
    editors: "Open tool",
  },
  it: {
    name: "Strumenti",
    lead: "Dalla prima favicon al preventivo di un progetto. Scegli cosa creare, verificare o calcolare e lavora direttamente nel browser.",
    groups: [
      "Design e accessibilità",
      "Dati e visibilità",
      "Calcoli e verifiche",
    ],
    editors: "Apri in inglese",
    names: [
      "Generatore di favicon",
      "Generatore di codici QR",
      "Palette con rapporti di contrasto",
      "Verifica del contrasto",
      "Ottimizzatore di immagini WebP",
      "Generatore JSON-LD",
      "Generatore di meta tag",
      "Convertitore CSV in JSON",
      "Verifica IBAN",
      "Calcolo IVA",
      "Stima dei costi di progetto",
    ],
  },
  hu: {
    name: "Eszközök",
    lead: "A webhelyikon elkészítésétől a projekt költségeinek becsléséig. Válassz feladatot, és dolgozz közvetlenül a böngésződben.",
    groups: [
      "Tervezés és akadálymentesség",
      "Adatok és kereshetőség",
      "Számítás és ellenőrzés",
    ],
    editors: "Megnyitás angolul",
    names: [
      "Webhelyikon készítése",
      "QR-kód készítése",
      "Színpaletta kontrasztértékekkel",
      "Kontraszt ellenőrzése",
      "WebP-képoptimalizáló",
      "JSON-LD generátor",
      "Metacímkék készítése",
      "CSV–JSON átalakító",
      "IBAN ellenőrzése",
      "Áfakalkulátor",
      "Projektköltség-becslés",
    ],
  },
  de: {
    name: "Werkzeuge",
    lead: "Vom ersten Favicon bis zur Projektkalkulation. Wähle eine Aufgabe und gestalte, prüfe oder berechne das Ergebnis direkt im Browser.",
    groups: [
      "Design und Barrierefreiheit",
      "Daten und Auffindbarkeit",
      "Berechnungen und Prüfungen",
    ],
    editors: "Auf Englisch öffnen",
    names: [
      "Favicon erstellen",
      "QR-Code erstellen",
      "Farbpalette mit Kontrastwerten",
      "Kontrast prüfen",
      "WebP-Bilder optimieren",
      "JSON-LD erstellen",
      "Meta-Tags erstellen",
      "CSV in JSON umwandeln",
      "IBAN prüfen",
      "Mehrwertsteuer berechnen",
      "Projektkosten schätzen",
    ],
  },
  fr: {
    name: "Outils",
    lead: "Du premier favicon à l’estimation d’un projet. Choisissez ce que vous souhaitez créer, vérifier ou calculer directement dans votre navigateur.",
    groups: [
      "Design et accessibilité",
      "Données et référencement",
      "Calculs et vérifications",
    ],
    editors: "Ouvrir en anglais",
    names: [
      "Générateur de favicons",
      "Générateur de QR codes",
      "Palette avec rapports de contraste",
      "Vérificateur de contraste",
      "Optimisation des images WebP",
      "Générateur JSON-LD",
      "Générateur de balises meta",
      "Conversion CSV en JSON",
      "Vérification IBAN",
      "Calcul de TVA",
      "Estimation du coût d’un projet",
    ],
  },
  pl: {
    name: "Narzędzia",
    lead: "Od pierwszej favikony po wycenę projektu. Wybierz, co chcesz utworzyć, sprawdzić lub obliczyć, i pracuj bezpośrednio w przeglądarce.",
    groups: [
      "Projektowanie i dostępność",
      "Dane i widoczność",
      "Obliczenia i weryfikacja",
    ],
    editors: "Otwórz po angielsku",
    names: [
      "Generator favikon",
      "Generator kodów QR",
      "Paleta z wartościami kontrastu",
      "Sprawdzanie kontrastu",
      "Optymalizacja obrazów WebP",
      "Generator JSON-LD",
      "Generator metatagów",
      "Konwersja CSV na JSON",
      "Weryfikacja IBAN",
      "Kalkulator VAT",
      "Szacowanie kosztów projektu",
    ],
  },
};
