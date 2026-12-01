type SearchEntry = [title: string, question: string, answer: string];
export const studioSearchCopy: Partial<Record<string, Record<"ro" | "en", SearchEntry>>> = {
  "carte-de-vizita": {
    ro: ["Carte de vizită cu cod QR și smart card digital", "Cum salvează clientul contactul pe telefon?", "Codul QR de pe cartea tipărită conține datele de contact. Pentru un schimb la distanță, trimite fișierul VCF, care se importă în agenda telefonului."],
    en: ["QR business card and digital contact card", "How does someone save my contact details?", "The printed QR code contains your contact details. To share them remotely, send the VCF file for import into a phone address book."],
  },
  "meniu-digital": {
    ro: ["Meniu digital pentru restaurant și meniul zilei", "Cum trimit meniul zilei unui client?", "Exportă preparatele și prețurile în TXT pentru un mesaj pe WhatsApp. Pentru afișare pe telefon sau imprimare la restaurant, deschide versiunea HTML."],
    en: ["Digital restaurant menu and daily specials", "How do I share today's menu?", "Export dishes and prices as plain text for a WhatsApp message. Open the HTML menu to display it on a phone or print a copy for a table."],
  },
  "studio-produse": {
    ro: ["Catalog digital de produse cu prețuri", "Ce format aleg pentru catalogul de produse?", "Trimite catalogul HTML clienților care vor să consulte oferta. Pentru actualizarea prețurilor într-o foaie de calcul, alege CSV."],
    en: ["Digital product catalogue with prices", "Which catalogue format should I use?", "Share the HTML catalogue with customers browsing your range. Choose CSV to update prices in a spreadsheet."],
  },
  "pasaport-produs": {
    ro: ["Pașaport digital de produs și fișă de identificare", "Cum refolosesc datele din fișa produsului?", "Exportă datele în JSON-LD pentru a le transmite unei aplicații. Verifică identificatorul și denumirea produsului înainte de distribuire."],
    en: ["Digital product passport and identification sheet", "How can I reuse my product details?", "Export the details as JSON-LD to pass them to an application. Check the identifier and product name before sharing."],
  },
  "carti-personalizate-copii": {
    ro: ["Carte personalizată pentru copii în format EPUB", "Cum citesc povestea pe o tabletă?", "Deschide cartea EPUB într-o aplicație de lectură. Verifică ordinea capitolelor și numele personajelor înainte de a trimite povestea familiei."],
    en: ["Personalised children's book in EPUB format", "How can my family read the story on a tablet?", "Open the EPUB book in a reading app. Check the chapter order and character names before sharing it with family."],
  },
  "jurnal-calatorie": {
    ro: ["Jurnal de călătorie digital cu traseu pe zile", "Cum continui jurnalul după ce închid pagina?", "Salvează jurnalul complet în JSON și redeschide copia la următoarea etapă. Poți alege separat opririle care apar în album."],
    en: ["Digital travel journal and day-by-day itinerary", "How do I continue my journal after closing the page?", "Save the full journal as JSON and reopen that copy at the next stop. Choose separately which stops to include in the album."],
  },
  "monitorizare-expirari": {
    ro: ["Calendar de expirare a documentelor cu mementouri", "Cum primesc un memento înainte să expire un document?", "Alege termenul și intervalul de avertizare, apoi importă fișierul ICS în aplicația ta de calendar. Verifică permisiunea de notificare în acea aplicație."],
    en: ["Document expiry calendar with reminders", "How do I get a reminder before a document expires?", "Set the due date and reminder interval, then import the ICS file into your calendar. Check notification permissions in that app."],
  },
  "calculator-costuri": {
    ro: ["Calculator cost pe produs și profit pe lot", "Ce preț pe unitate îmi acoperă costurile?", "Introdu costurile întregului lot și numărul de unități vandabile. Calculatorul ține cont de pierderi și comisioane și afișează prețul minim pe unitate."],
    en: ["Product unit cost and batch profit calculator", "What unit price covers my costs?", "Enter the total batch costs and the number of units produced. The calculator accounts for losses and fees to show the break-even unit price."],
  },
};
