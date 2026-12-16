const messages = {
  ro: [
    "Activitatea ta merită o prezență online pe măsura calității serviciilor tale.",
    "Clienții te caută pe Google și întreabă ChatGPT despre tine. Fă-te găsit cu o identitate online profesionistă.",
  ],
  en: [
    "Your work deserves an online presence that reflects the quality of your services.",
    "Customers search for you on Google and ask ChatGPT about you. Help them find your business with a professional online presence.",
  ],
};

export default function WebsiteOfferMessages({ ro }: { ro: boolean }) {
  return (
    <section id="website-identity-messages" className="ws-wrap ws-messages"
      aria-label={ro ? "Prezența ta online" : "Your online presence"}>
      {messages[ro ? "ro" : "en"].map(message => (
        <p className="ws-message-row" key={message}>{message}</p>
      ))}
    </section>
  );
}
