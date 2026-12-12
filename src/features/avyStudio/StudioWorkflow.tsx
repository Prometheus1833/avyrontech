import type { PublicStudioService } from "./registry";

type Guide = Record<"ro" | "en", readonly [title: string, input: string, result: string]>;

const guide: Partial<Record<PublicStudioService, Guide>> = {
  "logo-profesional": {
    ro: ["Unde va apărea logo-ul?", "Pentru ambalaje, documente și site, începe cu o identitate vectorială. Pentru un intro video, explorează atelierul 3D.", "Verifică dacă numele se citește la dimensiuni mici și pe fundaluri deschise și închise."],
    en: ["Where will your logo appear?", "Start with a vector identity for packaging, documents and your website. Explore the 3D workshop for a video intro.", "Check that the name reads at small sizes on both light and dark backgrounds."],
  },
  "carte-de-vizita": {
    ro: ["De la design la tipar", "Alege dimensiunea potrivită portofelului, apoi configurează fața, versoul și codul QR.", "Scanează codul din previzualizare și verifică datele. Pentru producție, confirmă cerințele de margine și tăiere cu tipografia."],
    en: ["From artwork to print", "Pick a size that fits your wallet, then set the front, back and QR code.", "Scan the preview and verify your contact details. Confirm bleed and cutting requirements with your printer."],
  },
  "meniu-digital": {
    ro: ["Din configurator în locație", "Alege un model pentru activitatea ta și verifică fiecare denumire și preț. Începe cu denumiri pe care clienții le recunosc ușor.", "Alege HTML pentru browser și tipar sau TXT pentru un mesaj. Poți configura și un link QR din cont, când opțiunea este disponibilă."],
    en: ["From editor to venue", "Choose a model for your activity and review each item and price. Start with names your guests will recognise.", "Choose HTML for browsers and print or TXT for a message. Set up a QR link from your account when available."],
  },
  "materiale-publicitare": {
    ro: ["Pregătește materialele pentru locul lor", "Alege afiș, flyer, roll-up sau alt format din configurator. Notează dimensiunea la care va fi folosit și tirajul.", "În rezumat verifici formatul, termenul și cerințele. Trimite cererea ca să primești o ofertă pentru configurația aleasă."],
    en: ["Plan for the venue", "Choose a poster, flyer, roll-up or another format. Add the size it will be used at and the print run.", "Check the format, deadline and requirements in the summary, then request a quote for your choices."],
  },
  "colantari-auto-design": {
    ro: ["Începe cu vehiculul real", "Notează marca, modelul, anul și zonele pe care vrei să apară grafica. Pentru flotă, precizează câte vehicule au aceeași caroserie.", "Primești o ofertă în funcție de suprafața utilă, numărul de vehicule și localitatea de montaj."],
    en: ["Start with the vehicle", "Enter the make, model, year and panels you want to cover. For a fleet, state how many vehicles share the same body.", "Your quote reflects the artwork area, number of vehicles and fitting location."],
  },
  "ambalaje-personalizate": {
    ro: ["Măsoară produsul înainte să alegi formatul", "Pentru etichete, măsoară suprafața utilă. Pentru cutii și manșoane, începe cu dimensiunile ambalajului și materialul dorit.", "Revizuiește tirajul și destinația înainte de cerere. Specificațiile de tipar și livrare se confirmă în ofertă."],
    en: ["Measure the product first", "For labels, measure the usable surface. For boxes and sleeves, start with the package dimensions and preferred material.", "Review quantity and delivery before requesting a quote. Print and delivery specifications are confirmed in the quote."],
  },
  "studio-produse": {
    ro: ["Aceeași listă, două utilizări", "Completează fiecare produs pe un rând și verifică prețul în previzualizare. Folosește denumiri consistente între variante.", "Distribuie catalogul în HTML sau descarcă CSV pentru actualizări într-un tabel."],
    en: ["One product list, two uses", "Enter one product per row and check the prices in the preview. Keep naming consistent across variants.", "Share the HTML catalogue or download CSV to manage prices in a spreadsheet."],
  },
  "pasaport-locuinta": {
    ro: ["Găsește garanția când ai nevoie de ea", "Introdu câte o rubrică pentru fiecare echipament. Notează modelul, termenul de garanție și datele pentru service.", "Păstrează JSON pentru modificări și HTML pentru citire sau tipar. Distribuie copia doar persoanelor care au nevoie de ea."],
    en: ["Find a warranty when you need it", "Create one entry per item. Record the model, warranty date and service details.", "Keep JSON for editing and HTML for reading or printing. Share copies with the people who need them."],
  },
  "identificare-animale": {
    ro: ["Ce poate confirma persoana care îl găsește?", "Adaugă specia, culoarea și un semn ușor de recunoscut. Folosește un telefon pe care poți fi contactat.", "Revizuiește fișa înainte de distribuire. Păstrează adresa de domiciliu și datele sensibile în evidența privată."],
    en: ["What can a finder confirm?", "Add the species, colour and an easy-to-recognise mark. Provide a number where you can be reached.", "Review the profile before sharing. Keep your home address and sensitive information in private records."],
  },
};

const cards: Record<"smart" | "emergency", Guide> = {
  smart: {
    ro: ["Date pentru agenda telefonului", "Completează numele și contactele pe care vrei să le distribui. Verifică rezultatul pe telefon înainte să îl trimiți.", "VCF se importă în agendă. Dacă activezi un link QR din cont, apar doar datele pe care le publici."],
    en: ["Contact details for a phone address book", "Fill in the name and contact details you want to share. Check the result on a phone before sending.", "VCF imports into an address book. If you publish a QR link from your account, it displays the information you publish."],
  },
  emergency: {
    ro: ["Persoane de apelat în ordine", "Adaugă contactul principal și o rezervă, cu acordul lor. Verifică numerele și limba de comunicare.", "Păstrează VCF în telefon și HTML pentru tipărire. Evită să incluzi documente sau detalii medicale."],
    en: ["People to call, in order", "Add a primary and backup contact with their permission. Check their numbers and the language to use.", "Keep VCF on a phone and HTML for printing. Avoid including documents or medical details."],
  },
};

export default function StudioWorkflow({ service, lang, cardType }: {
  service: PublicStudioService;
  lang: "ro" | "en";
  cardType: "smart" | "emergency";
}) {
  const copy = service === "card-digital-urgenta" ? cards[cardType] : guide[service];
  if (!copy) return null;
  const [title, input, result] = copy[lang];
  return (
    <section aria-labelledby="studio-workflow-title" className="my-8 grid gap-3 border-y py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-8 sm:py-7">
      <h2 id="studio-workflow-title" className="font-display text-xl font-bold tracking-tight sm:text-2xl">{title}</h2>
      <div className="space-y-2 text-sm leading-6 text-muted-foreground">
        <p>{input}</p>
        <p>{result}</p>
      </div>
    </section>
  );
}
