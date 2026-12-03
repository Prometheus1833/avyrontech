import { useEffect, useState, type CSSProperties } from "react";

type Language = "ro" | "en";
type Brand = {
  name: string;
  logo?: string;
  tint: string;
  href?: string;
};

const partners: Brand[] = [
  {
    name: "Benvora Grup",
    logo: "benvora.webp",
    tint: "#dfecfa",
    href: "https://masajlabirou.com/",
  },
  {
    name: "Flawless Studio",
    logo: "flawless.webp",
    tint: "#fceacf",
    href: "https://www.flawlesstudio.ro/",
  },
  {
    name: "Retuvo",
    logo: "retuvo.webp",
    tint: "#e1f3eb",
    href: "https://retuvo.ro/",
  },
  {
    name: "înuz.ro",
    logo: "inuz.webp",
    tint: "#e0eaff",
    href: "https://inuz.ro/",
  },
  {
    name: "GOTRONIC",
    logo: "gotronic.svg",
    tint: "#fae5cb",
    href: "https://gotronic.ro/",
  },
  {
    name: "CLAR Lumânări",
    logo: "clarlumanari.webp",
    tint: "#f5e3cd",
    href: "https://clarlumanari.ro/",
  },
  { name: "Cabana Perla Suceviței", tint: "#dce9df" },
  {
    name: "TDG Resurse Umane",
    logo: "tdg.webp",
    tint: "#f3ead4",
    href: "https://demo9.avyron.eu/",
  },
  {
    name: "Cutiuța Magică",
    logo: "cutiuta-magica.svg",
    tint: "#efdfc6",
    href: "https://cutiutamagica.eu/",
  },
];

const technologies: Brand[] = [
  { name: "GitHub", logo: "github.svg", tint: "#e4e6ed" },
  { name: "Gmail", logo: "gmail.webp", tint: "#f5e4de" },
  { name: "Webmail · Roundcube", logo: "roundcube.svg", tint: "#dbeef6" },
  { name: "HTML5", logo: "html.svg", tint: "#ffe6da" },
  { name: "CSS", logo: "css.svg", tint: "#eee2f7" },
  { name: "Tailwind CSS", logo: "tailwind.svg", tint: "#d6f1f8" },
  { name: "Cloudflare", logo: "cloudflare.webp", tint: "#ffecd5" },
  { name: "Hostico", logo: "hostico.svg", tint: "#fae6e5" },
  { name: "Three.js", logo: "three.svg", tint: "#dee5e9" },
  { name: "GSAP", logo: "gsap.svg", tint: "#e4f6d2" },
  { name: "Poimandres", logo: "poimandres.webp", tint: "#e1e3e7" },
  { name: "React", logo: "react.svg", tint: "#d5edf7" },
  { name: "TypeScript", logo: "typescript.svg", tint: "#daeafb" },
  { name: "Vite", logo: "vite.svg", tint: "#eae1fa" },
];

function shuffled(brands: Brand[]) {
  const result = [...brands];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function BrandLane({
  brands,
  title,
  id,
}: {
  brands: Brand[];
  title: string;
  id: string;
}) {
  // Keep the prerender and first client render identical. Both visual copies always share the same order.
  const [ordered, setOrdered] = useState(brands);
  useEffect(() => setOrdered(shuffled(brands)), [brands]);

  return (
    <section className="brand-lane" aria-labelledby={id}>
      <h3 id={id}>{title}</h3>
      {/* Keyboard and screen reader users get one stable list in the same order as the rail. */}
      <ul className="brand-directory">
        {ordered.map(({ name, href }) => (
          <li key={name}>
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {name}
              </a>
            ) : (
              name
            )}
          </li>
        ))}
      </ul>
      <div className="brand-window" aria-hidden="true">
        <div className="brand-belt">
          {[0, 1].map((copy) => (
            <div className="brand-sequence" key={copy}>
              {ordered.map(({ name, logo, tint, href }) => {
                const content = (
                  <>
                    {logo && (
                      <img
                        src={"/images/partners/" + logo}
                        alt=""
                        width="58"
                        height="34"
                        loading="lazy"
                        decoding="async"
                        draggable={false}
                      />
                    )}
                    <span>{name}</span>
                  </>
                );
                return (
                  <div
                    key={name}
                    className={
                      logo ? "brand-chip" : "brand-chip brand-wordmark"
                    }
                    style={{ "--brand-tint": tint } as CSSProperties}
                  >
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={-1}
                        draggable={false}
                      >
                        {content}
                      </a>
                    ) : (
                      <div>{content}</div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function TechnologyPartnersCarousel({
  lang,
}: {
  lang: Language;
}) {
  const ro = lang === "ro";
  return (
    <section
      className="brand-gallery"
      aria-labelledby="technology-partners-title"
    >
      <h2 id="technology-partners-title">
        {ro ? "Tehnologii și parteneri" : "Technology and partners"}
      </h2>
      <BrandLane
        id="partner-brands"
        title={ro ? "Parteneri și clienți" : "Partners and clients"}
        brands={partners}
      />
      <BrandLane
        id="technology-brands"
        title={ro ? "Tehnologii" : "Technologies"}
        brands={technologies}
      />
    </section>
  );
}
