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
    ro: "Scanează codul QR de pe cartea de vizită pentru a salva contactul fără internet. Încearcă fișierul VCF în agenda telefonului sau deschide fișierele SVG pentru față și verso la dimensiunea aleasă. Fișierul HTML este o fișă de contact cu telefon și e-mail.",
    en: "Scan the printed QR code to save a contact offline. Try the VCF in your phone’s contacts or open the front and back SVG files at your selected print size. The HTML contact sheet includes phone and email links.",
    example: () => ({
      name: "Ana Mureșan",
      company: "Atelier Nord",
      email: "ana@example.com",
      phone: "+12025550123",
    }),
  },
  "logo-profesional": {
    ro: "Vezi cum arată un nume de marcă într-un logotip vectorial. Deschide exemplul SVG în browser și mărește-l pentru a verifica literele înainte de a alege atelierul 2D sau 3D.",
    en: "See how a brand name works as a vector wordmark. Open the sample SVG in your browser and zoom in on the lettering before choosing a 2D or 3D workshop.",
    example: () => ({ name: "Nord", color: "#514392" }),
  },
  "meniu-digital": {
    ro: "Testează un meniu cu preparate și prețuri. Deschide fișierul HTML pe telefon sau alege Imprimare în browser pentru meniul de pe masă. Trimite meniul zilei ca text cu fișierul TXT.",
    en: "Try a menu with dishes and prices. Open the HTML on your phone or use Print in your browser to prepare a copy for the table. Use TXT to send the daily menu in a message.",
    example: (en) => ({
      name: en ? "Lunch at Nord" : "Prânz la Nord",
      lines: en
        ? "Roasted pepper soup · 24 lei\nMushroom risotto · 42 lei"
        : "Supă de ardei copți · 24 lei\nRisotto cu ciuperci · 42 lei",
    }),
  },
  "studio-produse": {
    ro: "Deschide catalogul HTML ca să vezi lista de produse așa cum o va citi clientul. Descarcă și versiunea CSV pentru a prelucra denumirile și prețurile într-o foaie de calcul sau JSON pentru importul într-o aplicație.",
    en: "Open the HTML catalogue to see the product list as a customer would. Download the CSV to work with product names and prices in a spreadsheet, or JSON to import the list into an app.",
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
    ro: "Încearcă o invitație pentru un eveniment de o zi. Importă fișierul ICS în calendar ca să verifici data, denumirea și locul înainte de a-l trimite invitaților. Alege TXT pentru invitația prin mesaj.",
    en: "Try a calendar invitation for an all-day event. Import the ICS file into your calendar to check the date, title and venue before sharing it with guests. Choose TXT for a message invitation.",
    example: (en) => ({
      name: en ? "Open studio" : "Atelier deschis",
      location: "Atelier Nord",
      date: "2027-05-15",
    }),
  },
};

export function publicStudioFormats(id:string):readonly string[] {
  if(isStudioQuoteService(id)) return [];
  if(isDocumentService(id)) return ["html","json",documentFormat(id)];
  if(isStudioExport(id))return studioExports[id].formats;
  if(id==="pasaport-produs") return ["html","jsonld"];
  if(id==="jurnal-calatorie") return ["html","json"];
  if(id==="monitorizare-expirari") return ["ics","json"];
  if(id==="calculator-costuri") return ["txt","csv"];
  return [];
}
