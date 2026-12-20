/** Instructions injected before the first generation, per requested destination. */
const brief = {
  facebook: {
    feed: "Scrie pentru cititorul paginii. Deschide cu o situație recognoscibilă, explică soluția într-un exemplu verificat și încheie cu o singură acțiune. Folosește o fotografie contextuală numai dacă aduce dovadă.",
    reel: "Filmează vertical. Deschide cu rezultatul vizibil, arată acțiunea care îl produce și încheie cu utilitatea pentru privitor. Livrează subtitrări în imagine și o descriere scurtă proprie Paginii.",
    story:
      "Compune vertical un singur cadru cu mesajul lizibil în zona centrală sau o secvență foarte scurtă. Integrează textul în fotografie ori video înainte de export. Verifică lizibilitatea fără sunet.",
    carousel:
      "Pregătește o serie de cadre în ordine narativă, fiecare cu idee proprie. Verifică disponibilitatea formatului înainte de programare.",
  },
  instagram: {
    feed: "Alege o imagine principală cu punct focal clar și compoziție care rezistă decupării în grilă. Prima frază adaugă context imaginii. Încheie cu o acțiune utilă și scrie separat textul alternativ descriptiv.",
    carousel:
      "Construiește o copertă care promite un rezultat concret, un pas pe fiecare slide și o concluzie de salvat. Păstrează același raport de aspect, margini și ordine la export.",
    reel: "Proiectează vertical 9:16. Fă primul cadru inteligibil fără sunet, arată procesul prin schimbări vizibile și pregătește coperta și subtitrările. Folosește doar audio propriu sau licențiat.",
    story:
      "Livrează vertical 9:16. Pune întrebarea ori mesajul în asset și lasă libere zonele acoperite de interfață. Un sticker, sondaj sau piesă din biblioteca aplicației cere finalizare nativă dacă nu există câmp API implementat.",
  },
  threads: {
    feed: "Scrie ca într-o conversație profesională. Deschide cu o observație concretă, oferă un detaliu util și, dacă aduce răspunsuri relevante, încheie cu o întrebare precisă. Maximum 500 de caractere pentru textul standard. Evită șirurile de hashtaguri. Atașează imagine sau video numai dacă explică ideea. Propune restricții de răspuns numai dacă obiectivul editorial le justifică.",
    carousel:
      "Ordonează imaginile sau clipurile ca dovezi pentru o singură observație. Textul scurt introduce discuția. Verifică dacă publicatorul acceptă caruselul înainte de programare.",
    reel: "Pentru Threads concepe un post video de sine stătător, cu text conversațional propriu și context în primul cadru. Pregătește-l separat pentru aprobarea ca post video.",
    story:
      "Threads nu are plasamentul Story în acest flux. Propune separat un post scurt de actualitate pentru o nouă aprobare.",
  },
} as const;

export function platformCreativeBrief(channels: string[], format: string) {
  const placement =
    format === "reel" || format === "story" || format === "carousel"
      ? format
      : "feed";
  return channels
    .flatMap((channel) =>
      Object.prototype.hasOwnProperty.call(brief, channel)
        ? [
            channel +
              " · " +
              placement +
              " — " +
              brief[channel as keyof typeof brief][placement],
          ]
        : [],
    )
    .join("\n");
}
