import { isStudioQuoteService } from "@/shared/studioQuoteServices";
import { documentFormat, isDocumentService } from "./serviceDocuments";
import { studioExports, isStudioExport, type StudioExportKey } from "@/shared/digitalExports";

type Guide = {
  ro: string;
  en: string;
  example: (en: boolean) => Record<string, string>;
};
export const exportGuides: Record<StudioExportKey, Guide> = {
  "carte-de-vizita": {
    ro: "Încearcă să adaugi contactul în telefon. Dacă pregătești cardul pentru tipar, poți verifica fața și versoul la dimensiunea aleasă.",
    en: "Try adding the contact to your phone. If you are preparing the card for print, check the front and back at the size you selected.",
    example: () => ({
      name: "Ana Mureșan",
      company: "Atelier Nord",
      email: "ana@example.com",
      phone: "+12025550123",
    }),
  },
  "logo-profesional": {
    ro: "Deschide logo-ul în browser și mărește-l ca să vezi cum rămân contururile literelor la orice dimensiune.",
    en: "Open the logo in a browser and zoom in to see how the letter outlines scale.",
    example: () => ({ name: "Nord", color: "#514392" }),
  },
  "meniu-digital": {
    ro: "Deschide exemplul pe telefon și vezi dacă preparatele și prețurile se citesc ușor. Poți încerca și versiunea pentru un mesaj.",
    en: "Open the example on your phone and see how easily you can read dishes and prices. You can also try the version for a message.",
    example: (en) => ({
      name: en ? "Lunch at Nord" : "Prânz la Nord",
      lines: en
        ? "Roasted pepper soup · 24 lei\nMushroom risotto · 42 lei"
        : "Supă de ardei copți · 24 lei\nRisotto cu ciuperci · 42 lei",
    }),
  },
  "studio-produse": {
    ro: "Privește catalogul așa cum îl vede clientul. Poți descărca aceeași listă și pentru Excel sau pentru import într-o aplicație.",
    en: "See the catalogue as a customer would. You can download the same list for a spreadsheet or to import into an app.",
    example: (en) => ({
      name: "Atelier Nord",
      lines: en
        ? "Stoneware cup|45 RON\nLinen napkin|28 RON"
        : "Cană din gresie ceramică|45 RON\nȘervet de in|28 RON",
    }),
  },
  "identitate-documentara": {
    ro: "Compară cele două versiuni ale unei semnături de e-mail. Copiază semnătura din pagina HTML în editorul de semnături sau folosește fișierul TXT pentru mesaje în text simplu.",
    en: "Compare two versions of an email signature. Copy the rendered HTML into your signature editor or use the TXT file for plain-text messages.",
    example: () => ({
      name: "Ana Mureșan",
      company: "Atelier Nord",
      email: "ana@example.com",
    }),
  },
  "evenimente-digitale": {
    ro: "Adaugă invitația demonstrativă în calendar și verifică numele, data și locul. Pentru invitația prin mesaj, alege versiunea text.",
    en: "Add the example invitation to your calendar and check its name, date and venue. To send an invitation in a message, choose the text version.",
    example: (en) => ({
      name: en ? "Open studio" : "Atelier deschis",
      location: "Atelier Nord",
      date: "2027-05-15",
    }),
  },
};

export function publicStudioFormats(id:string):readonly string[] {
  if(isStudioQuoteService(id)) return [];
  if (id === "card-digital-urgenta") return ["vcf", "html", "json"];
  if(isDocumentService(id)) return ["html","json",documentFormat(id)];
  if(isStudioExport(id))return studioExports[id].formats;
  if(id==="pasaport-produs") return ["html","jsonld"];
  if(id==="jurnal-calatorie") return ["html","json"];
  if(id==="monitorizare-expirari") return ["ics","json"];
  if(id==="calculator-costuri") return ["txt","csv"];
  return [];
}
