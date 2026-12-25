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
  tools?: Record<string, { name: string; description: string }>;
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
    tools: {
      "generator-favicon": { name: "Generatore di favicon", description: "Crea una piccola icona da mostrare nella scheda del browser." },
      "generator-cod-qr": { name: "Generatore di codici QR", description: "Trasforma un indirizzo web in un codice QR da stampare o mostrare sullo schermo." },
      "generator-palete-contrast": { name: "Palette con rapporti di contrasto", description: "Confronta i colori di una palette e individua abbinamenti leggibili." },
      "verificator-contrast": { name: "Verifica del contrasto", description: "Verifica il rapporto di contrasto tra il colore del testo e quello dello sfondo." },
      "optimizator-imagini-webp": { name: "Ottimizzatore di immagini WebP", description: "Riduci il peso delle immagini del sito e salvale in formato WebP." },
      "generator-json-ld": { name: "Generatore JSON-LD", description: "Genera il markup JSON-LD per i dati strutturati di una pagina web." },
      "generator-meta-tag": { name: "Generatore di meta tag", description: "Prepara il titolo e la meta descrizione di una pagina." },
      "convertor-csv-json": { name: "Convertitore CSV in JSON", description: "Converti le righe di una tabella CSV in dati JSON." },
      "validator-iban": { name: "Verifica IBAN", description: "Controlla il formato e le cifre di controllo di un IBAN." },
      "calculator-tva": { name: "Calcolo IVA", description: "Calcola l’IVA a partire dall’imponibile o dal prezzo comprensivo di imposta." },
      "calculator-cost-proiect": { name: "Stima dei costi di progetto", description: "Stima il budget di un progetto digitale in base al lavoro previsto." },
    },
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
    tools: {
      "generator-favicon": { name: "Webhelyikon készítése", description: "Készíts a böngészőlapon megjelenő kis ikont a webhelyedhez." },
      "generator-cod-qr": { name: "QR-kód készítése", description: "Alakíts egy webcímet nyomtatásban vagy képernyőn használható QR-kóddá." },
      "generator-palete-contrast": { name: "Színpaletta kontrasztértékekkel", description: "Hasonlítsd össze a paletta színeit, és válassz jól olvasható párosításokat." },
      "verificator-contrast": { name: "Kontraszt ellenőrzése", description: "Ellenőrizd a kontrasztarányt a szöveg és a háttér színe között." },
      "optimizator-imagini-webp": { name: "WebP-képoptimalizáló", description: "Csökkentsd a webhely képeinek fájlméretét, és mentsd őket WebP-formátumban." },
      "generator-json-ld": { name: "JSON-LD generátor", description: "Állíts elő JSON-LD-jelölést egy weboldal strukturált adataihoz." },
      "generator-meta-tag": { name: "Metacímkék készítése", description: "Írd meg az oldal címét és metaleírását." },
      "convertor-csv-json": { name: "CSV–JSON átalakító", description: "Alakítsd át egy CSV-táblázat sorait JSON-adatokká." },
      "validator-iban": { name: "IBAN ellenőrzése", description: "Ellenőrizd az IBAN formátumát és ellenőrző számjegyeit." },
      "calculator-tva": { name: "Áfakalkulátor", description: "Számítsd ki az áfát a nettó vagy a bruttó összegből a választott adókulccsal." },
      "calculator-cost-proiect": { name: "Projektköltség-becslés", description: "Becsüld meg egy digitális projekt költségét a tervezett feladatok alapján." },
    },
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
    tools: {
      "generator-favicon": { name: "Favicon erstellen", description: "Erstelle ein kleines Symbol für den Browser-Tab deiner Website." },
      "generator-cod-qr": { name: "QR-Code erstellen", description: "Verwandle eine Webadresse in einen QR-Code für Drucksachen oder Bildschirme." },
      "generator-palete-contrast": { name: "Farbpalette mit Kontrastwerten", description: "Vergleiche Farben einer Palette und finde lesbare Kombinationen für Text und Hintergrund." },
      "verificator-contrast": { name: "Kontrast prüfen", description: "Prüfe das Kontrastverhältnis zwischen einer Textfarbe und ihrem Hintergrund." },
      "optimizator-imagini-webp": { name: "WebP-Bilder optimieren", description: "Verkleinere Bilder für deine Website und speichere sie im WebP-Format." },
      "generator-json-ld": { name: "JSON-LD erstellen", description: "Erzeuge JSON-LD-Markup für die strukturierten Daten einer Webseite." },
      "generator-meta-tag": { name: "Meta-Tags erstellen", description: "Bereite Seitentitel und Meta-Beschreibung für eine Webseite vor." },
      "convertor-csv-json": { name: "CSV in JSON umwandeln", description: "Wandle Tabellenzeilen aus einer CSV-Datei in JSON-Daten um." },
      "validator-iban": { name: "IBAN prüfen", description: "Prüfe Format und Prüfziffer einer IBAN, bevor du sie übernimmst." },
      "calculator-tva": { name: "Mehrwertsteuer berechnen", description: "Berechne aus Nettopreis oder Bruttopreis den Steuerbetrag zum gewählten Satz." },
      "calculator-cost-proiect": { name: "Projektkosten schätzen", description: "Schätze das Budget für ein digitales Projekt anhand seines Umfangs." },
    },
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
    tools: {
      "generator-favicon": { name: "Générateur de favicons", description: "Créez une petite icône pour l’onglet de votre site dans le navigateur." },
      "generator-cod-qr": { name: "Générateur de QR codes", description: "Transformez une adresse web en QR code à imprimer ou à afficher à l’écran." },
      "generator-palete-contrast": { name: "Palette avec rapports de contraste", description: "Comparez les couleurs d’une palette et repérez les combinaisons lisibles." },
      "verificator-contrast": { name: "Vérificateur de contraste", description: "Vérifiez le rapport de contraste entre un texte et son arrière-plan." },
      "optimizator-imagini-webp": { name: "Optimisation des images WebP", description: "Réduisez le poids des images de votre site et enregistrez-les au format WebP." },
      "generator-json-ld": { name: "Générateur JSON-LD", description: "Générez le balisage JSON-LD des données structurées d’une page web." },
      "generator-meta-tag": { name: "Générateur de balises meta", description: "Préparez le titre et la méta-description d’une page." },
      "convertor-csv-json": { name: "Conversion CSV en JSON", description: "Convertissez les lignes d’un tableau CSV en données JSON." },
      "validator-iban": { name: "Vérification IBAN", description: "Vérifiez la structure et la clé de contrôle d’un IBAN." },
      "calculator-tva": { name: "Calcul de TVA", description: "Calculez la TVA à partir d’un montant hors taxes ou toutes taxes comprises." },
      "calculator-cost-proiect": { name: "Estimation du coût d’un projet", description: "Estimez le budget d’un projet numérique en fonction de son périmètre." },
    },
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
    tools: {
      "generator-favicon": { name: "Generator favikon", description: "Utwórz małą ikonę witryny wyświetlaną na karcie przeglądarki." },
      "generator-cod-qr": { name: "Generator kodów QR", description: "Zamień adres strony na kod QR do druku lub wyświetlenia na ekranie." },
      "generator-palete-contrast": { name: "Paleta z wartościami kontrastu", description: "Porównaj kolory palety i wybierz czytelne zestawienia tekstu i tła." },
      "verificator-contrast": { name: "Sprawdzanie kontrastu", description: "Sprawdź współczynnik kontrastu między kolorem tekstu a tłem." },
      "optimizator-imagini-webp": { name: "Optymalizacja obrazów WebP", description: "Zmniejsz rozmiar obrazów na stronie i zapisz je w formacie WebP." },
      "generator-json-ld": { name: "Generator JSON-LD", description: "Wygeneruj znaczniki JSON-LD dla danych strukturalnych strony." },
      "generator-meta-tag": { name: "Generator metatagów", description: "Przygotuj tytuł strony i opis meta." },
      "convertor-csv-json": { name: "Konwersja CSV na JSON", description: "Przekształć wiersze tabeli CSV w dane JSON." },
      "validator-iban": { name: "Weryfikacja IBAN", description: "Sprawdź format numeru IBAN i jego cyfry kontrolne." },
      "calculator-tva": { name: "Kalkulator VAT", description: "Oblicz VAT od kwoty netto lub brutto według wybranej stawki." },
      "calculator-cost-proiect": { name: "Szacowanie kosztów projektu", description: "Oszacuj budżet projektu cyfrowego na podstawie zakresu prac." },
    },
  },
};
