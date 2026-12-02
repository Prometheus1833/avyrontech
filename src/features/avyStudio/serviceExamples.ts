import type { studioCategories } from "./registry";

type Example = {
  ro: readonly [subject: string, details: string];
  en: readonly [subject: string, details: string];
};

export const serviceExamples = {
  "logo-profesional": {
    ro: ["Monogramă pentru un atelier de ceramică", "Inițialele AN trebuie să rămână lizibile și pe o ștampilă de 20 mm. Începe cu o singură culoare."],
    en: ["Monogram for a pottery studio", "The initials AN need to read clearly on a 20 mm stamp. Start with a single colour."],
  },
  "carte-de-vizita": {
    ro: ["Ana Mureșan · designer", "Alege o orientare orizontală. Verifică numele, e-mailul și contactul inclus în codul QR înainte de tipărire."],
    en: ["Ana Mureșan · designer", "Choose landscape orientation. Check the name, email and the contact encoded in the QR code before printing."],
  },
  "ambalaje-personalizate": {
    ro: ["Etichetă pentru un borcan de miere", "Borcan de 350 g, etichetă de hârtie de 80 × 45 mm. Rezervă pe verso loc pentru lot și datele producătorului."],
    en: ["Label for a jar of honey", "A 350 g jar with an 80 × 45 mm paper label. Leave space on the reverse for the batch and maker details."],
  },
  "materiale-publicitare": {
    ro: ["Stand la un târg de design", "Un afiș A2 pentru intrare, trei etichete de raft și un pliant A5 cu programul demonstrațiilor."],
    en: ["Stand at a design fair", "An A2 entrance poster, three shelf labels and an A5 leaflet listing the demonstration times."],
  },
  "meniu-digital": {
    ro: ["Prânzul de sâmbătă", "Supă de roșii — 24 lei. Paste cu busuioc — 38 lei. Verifică prețurile și ingredientele înainte de tipărire."],
    en: ["Saturday lunch menu", "Tomato soup — 24 lei. Basil pasta — 38 lei. Check prices and ingredients before printing."],
  },
  "colantari-auto-design": {
    ro: ["Două furgonete pentru livrări", "Logo pe portiere, adresă web pe spate. Măsoară fiecare panou și notează poziția mânerelor înainte de machetare."],
    en: ["Two delivery vans", "Logo on the doors and a web address on the rear. Measure each panel and mark the handles before laying out the artwork."],
  },
  "studio-produse": {
    ro: ["Colecție de căni din ceramică", "Câte o fotografie frontală, capacitatea în mililitri, codul și prețul pentru fiecare finisaj."],
    en: ["Stoneware mug collection", "One front photograph, capacity in millilitres, item code and price for each glaze."],
  },
  "identitate-documentara": {
    ro: ["Semnătură pentru echipa de proiect", "Numele și funcția pe primul rând. Folosește aceeași denumire a firmei și aceeași adresă web în toate semnăturile."],
    en: ["Signature for a project team", "Name and role on the first line. Use the same company name and website address in every signature."],
  },
  "pasaport-produs": {
    ro: ["Cană din gresie ceramică, lot C-24", "Atelier din Brașov, finisaj glazurat. Fișa care însoțește cana indică materialul și recomandarea de spălare manuală."],
    en: ["Stoneware mug, batch C-24", "Made in a Brașov studio with a glazed finish. The accompanying sheet identifies the material and recommends hand washing."],
  },
  "pasaport-locuinta": {
    ro: ["Instalația de încălzire din apartament", "Păstrează împreună modelul centralei, data montajului, garanția și ultima intervenție."],
    en: ["Apartment heating system", "Keep the boiler model, installation date, warranty and most recent service together."],
  },
  "pasaport-auto": {
    ro: ["Autoutilitară de livrare", "La 72.000 km s-au schimbat uleiul și filtrele. Adaugă data, atelierul și referința facturii pentru următoarea revizie."],
    en: ["Delivery van", "Oil and filters changed at 72,000 km. Record the date, workshop and invoice reference for the next service."],
  },
  "pasaport-lucrare": {
    ro: ["Predarea unei terase renovate", "Notează materialul pardoselii, data recepției și remedierea convenită pentru rostul de lângă intrare."],
    en: ["Handover of a renovated terrace", "Record the flooring material, acceptance date and agreed repair to the joint beside the entrance."],
  },
  "identificare-animale": {
    ro: ["Mira, pisică tigrată", "Lăbuța stângă din față este albă. Pentru fișa de identificare, alege un contact pe care proprietarul acceptă să îl comunice."],
    en: ["Mira, a tabby cat", "Her left front paw is white. Choose a contact the owner is comfortable sharing on the identification sheet."],
  },
  "identificare-plante": {
    ro: ["Monstera de lângă fereastra estică", "Lumină indirectă dimineața. Notează ultima udare și verifică pământul înainte de următoarea."],
    en: ["Monstera beside the east window", "Indirect morning light. Record the last watering and check the soil before watering again."],
  },
  "card-digital-urgenta": {
    ro: ["Schimb de contacte după o întâlnire", "Ana trimite cardul pe telefon. Destinatarul salvează numărul și e-mailul direct în agendă."],
    en: ["Exchange contacts after a meeting", "Ana shares her card by phone. The recipient saves her number and email directly to their address book."],
  },
  "arhiva-familiei": {
    ro: ["Fotografiile bunicilor din anii ’70", "Pentru fiecare fotografie, notează localitatea, anul aproximativ și cine a identificat persoanele din imagine."],
    en: ["Grandparents’ photographs from the 1970s", "For each photograph, record the town, approximate year and who identified the people pictured."],
  },
  "carti-personalizate-copii": {
    ro: ["Lina și harta grădinii", "Poveste pentru un cititor de șase ani. Lina găsește trei frunze diferite, iar copilul le desenează la final."],
    en: ["Lina and the garden map", "A story for a six-year-old reader. Lina finds three different leaves for the child to draw at the end."],
  },
  "evenimente-digitale": {
    ro: ["Ziua porților deschise", "15 mai, la atelier. Verifică data și numele locului în fișierul de calendar înainte de a-l distribui."],
    en: ["Studio open day", "15 May at the workshop. Check the date and venue in the calendar file before sharing it."],
  },
  "jurnal-calatorie": {
    ro: ["Trei zile pe traseul Brașov–Sighișoara", "Pentru fiecare oprire, alege o fotografie și notează cheltuielile. Include în albumul trimis familiei doar etapele selectate."],
    en: ["Three days from Brașov to Sighișoara", "Choose a photo and record expenses at each stop. Include only selected stops in the album you send to family."],
  },
  "cadouri-digitale": {
    ro: ["O aniversare povestită de trei prieteni", "Fiecare prieten alege o fotografie și scrie câteva rânduri despre ea. Ultimul mesaj dezvăluie invitația la cină."],
    en: ["A birthday told by three friends", "Each friend picks a photograph and writes a few lines about it. The last message reveals a dinner invitation."],
  },
  "pagini-comemorative": {
    ro: ["Amintiri din atelierul bunicului", "Un portret, anii în care a lucrat și câteva mărturii. Stabiliți în familie ce imagini și nume pot fi împărtășite."],
    en: ["Memories of grandfather’s workshop", "A portrait, his years at the workshop and a few recollections. Agree as a family which names and images can be shared."],
  },
  "monitorizare-expirari": {
    ro: ["Reînnoirea unui contract de mentenanță", "Termen pe 30 septembrie. Alege un memento cu 30 de zile înainte, apoi importă evenimentul în calendarul responsabilului."],
    en: ["Maintenance contract renewal", "Due on 30 September. Set a reminder 30 days ahead, then import the event into the owner's calendar."],
  },
  "manager-rezervari": {
    ro: ["Închiriere de biciclete pentru o jumătate de zi", "Patru biciclete, două intervale pe zi și 30 de minute între rezervări pentru verificarea echipamentului."],
    en: ["Half-day bicycle hire", "Four bicycles, two slots a day and 30 minutes between bookings to check the equipment."],
  },
  "carduri-fidelitate": {
    ro: ["Card de fidelitate pentru o cafenea", "O ștampilă pentru fiecare cafea eligibilă. La șase ștampile, clientul alege o cafea din selecția zilei."],
    en: ["Loyalty card for a café", "One stamp per eligible coffee. After six stamps, the customer chooses a coffee from the day's selection."],
  },
  "obiecte-pierdute-gasite": {
    ro: ["Husă de vioară uitată la repetiție", "Predare la recepția sălii. Păstrează un semn distinctiv pentru verificarea persoanei care o revendică."],
    en: ["Violin case left at rehearsal", "Hand it to the venue reception. Keep one distinguishing feature private to verify the claimant."],
  },
  "manager-fluxuri": {
    ro: ["Aprobarea unei mostre de țesătură", "Designerul propune mostra, clientul confirmă nuanța, apoi responsabilul de producție aprobă comanda."],
    en: ["Fabric sample approval", "The designer proposes a swatch, the client confirms the shade and the production lead approves the order."],
  },
  "colectare-documente": {
    ro: ["Dosar pentru înscrierea unui expozant", "Solicită formularul semnat, lista produselor și schița standului. Stabilește cine verifică fiecare document."],
    en: ["Exhibitor registration file", "Request the signed form, product list and stand plan. Assign someone to review each document."],
  },
  "calculator-costuri": {
    ro: ["Lot de 40 de lumânări", "Introdu costul cerii, al recipientelor și timpul de lucru. Compară costul pe bucată pentru loturi de mărimi diferite."],
    en: ["Batch of 40 candles", "Enter the wax, containers and labour. Compare the unit cost across different batch sizes."],
  },
  "teste-profesionale": {
    ro: ["Evaluarea unui operator nou", "Pornește de la trei situații întâlnite în prima săptămână. Pentru fiecare, descrie răspunsul așteptat și punctajul."],
    en: ["Assessment for a new operator", "Start with three situations from the first working week. For each, describe the expected response and its score."],
  },
} satisfies Record<(typeof studioCategories)[number]["id"], Example>;
