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
  title: string;
  back: string;
  language: string;
  menu: string;
  search: string;
  clear: string;
  results: string;
  empty: string;
  unavailable: string;
  lead: string;
  groups: string[];
  editors?: string;
  names?: string[];
};
export const TOOL_COPY: Record<ProductHubLocale, HubCopy> = {
  ro: {
    name: "Unelte",
    title: "Unelte online pentru design, SEO și calcule",
    lead: "Creează un cod QR sau un favicon, optimizează imagini, pregătește metadatele site-ului ori calculează TVA-ul direct în browser.",
    back: "Înapoi",
    language: "Limba paginii",
    menu: "Categorii de unelte",
    search: "Caută o unealtă",
    clear: "Șterge căutarea",
    results: "Rezultate găsite: {count}",
    empty: "Nicio unealtă găsită. Încearcă alt termen.",
    unavailable: "Momentan nu sunt unelte publicate.",
    groups: [
      "Design și accesibilitate",
      "Date și vizibilitate",
      "Calcule și verificări",
    ],
  },
  en: {
    name: "Tools",
    title: "Online tools for design, SEO and calculations",
    lead: "Create a QR code or favicon, optimise images, prepare website metadata or calculate VAT right in your browser.",
    back: "Back",
    language: "Page language",
    menu: "Tool categories",
    search: "Search tools",
    clear: "Clear search",
    results: "Results found: {count}",
    empty: "No tools found. Try another term.",
    unavailable: "No tools are currently published.",
    groups: [
      "Design and accessibility",
      "Data and discovery",
      "Calculations and checks",
    ],
  },
  it: {
    name: "Strumenti",
    title: "Strumenti online per design, SEO e calcoli",
    lead: "Crea codici QR e favicon, ottimizza le immagini, prepara i metadati o calcola l’IVA direttamente nel browser.",
    back: "Indietro",
    language: "Lingua della pagina",
    menu: "Categorie di strumenti",
    search: "Cerca uno strumento",
    clear: "Cancella ricerca",
    results: "Risultati trovati: {count}",
    empty: "Nessuno strumento trovato. Prova un altro termine.",
    unavailable: "Al momento non ci sono strumenti pubblicati.",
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
    title: "Online eszközök tervezéshez, SEO-hoz és számításhoz",
    lead: "Készíts QR-kódot vagy webhelyikont, optimalizálj képeket, adj meg metaadatokat, vagy számolj áfát a böngésződben.",
    back: "Vissza",
    language: "Az oldal nyelve",
    menu: "Eszközkategóriák",
    search: "Eszköz keresése",
    clear: "Keresés törlése",
    results: "Találatok: {count}",
    empty: "Nincs találat. Próbálkozz másik kifejezéssel.",
    unavailable: "Jelenleg nincs közzétett eszköz.",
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
    title: "Online-Werkzeuge für Design, SEO und Berechnungen",
    lead: "Erstelle QR-Codes oder Favicons, optimiere Bilder, bereite Metadaten vor oder berechne die Mehrwertsteuer im Browser.",
    back: "Zurück",
    language: "Seitensprache",
    menu: "Werkzeugkategorien",
    search: "Werkzeug suchen",
    clear: "Suche löschen",
    results: "Gefundene Ergebnisse: {count}",
    empty: "Keine Werkzeuge gefunden. Versuche einen anderen Suchbegriff.",
    unavailable: "Derzeit sind keine Werkzeuge veröffentlicht.",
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
    title: "Outils en ligne pour le design, le SEO et les calculs",
    lead: "Créez un QR code ou un favicon, optimisez vos images, préparez les métadonnées de votre site ou calculez la TVA dans votre navigateur.",
    back: "Retour",
    language: "Langue de la page",
    menu: "Catégories d’outils",
    search: "Rechercher un outil",
    clear: "Effacer la recherche",
    results: "Résultats trouvés : {count}",
    empty: "Aucun outil trouvé. Essayez un autre terme.",
    unavailable: "Aucun outil n’est actuellement publié.",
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
    title: "Narzędzia online do projektowania, SEO i obliczeń",
    lead: "Twórz kody QR i favikony, optymalizuj obrazy, przygotuj metadane witryny lub oblicz VAT w przeglądarce.",
    back: "Wstecz",
    language: "Język strony",
    menu: "Kategorie narzędzi",
    search: "Wyszukaj narzędzie",
    clear: "Wyczyść wyszukiwanie",
    results: "Liczba wyników: {count}",
    empty: "Nie znaleziono narzędzi. Spróbuj innego hasła.",
    unavailable: "Obecnie nie ma opublikowanych narzędzi.",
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
