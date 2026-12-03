import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

type Language = "ro" | "en";
type Brand = {
  name: string;
  logo: string;
  role: Record<Language, string>;
  href?: string;
};

const brands: Brand[] = [
  { name: "Cloudflare", logo: "cloudflare.webp", role: { ro: "Livrare globală și protecție", en: "Global delivery and protection" } },
  { name: "Benvora Grup", logo: "benvora.webp", href: "https://masajlabirou.com/", role: { ro: "Masaj la birou", en: "Workplace massage" } },
  { name: "GitHub", logo: "github.svg", role: { ro: "Versiuni, verificări și livrare", en: "Version control and delivery" } },
  { name: "Hostico", logo: "hostico.svg", role: { ro: "Domenii și infrastructură locală", en: "Domains and local infrastructure" } },
  { name: "Three.js", logo: "three.svg", role: { ro: "Experiențe 3D interactive", en: "Interactive 3D experiences" } },
  { name: "TDG Resurse Umane", logo: "tdg.webp", href: "https://demo9.avyron.eu/", role: { ro: "Recrutare și resurse umane", en: "Recruitment and HR" } },
  { name: "GSAP", logo: "gsap.svg", role: { ro: "Animații și tranziții", en: "Animation and transitions" } },
  { name: "Poimandres", logo: "poimandres.webp", role: { ro: "Post-procesare pentru scene 3D", en: "Post-processing for 3D scenes" } },
  { name: "CSS", logo: "css.svg", role: { ro: "Interfețe adaptive", en: "Responsive interfaces" } },
  { name: "Cutiuța Magică", logo: "cutiuta-magica.svg", href: "https://cutiutamagica.eu/", role: { ro: "Magazin de cutiuțe muzicale", en: "Music box shop" } },
  { name: "React", logo: "react.svg", role: { ro: "Interfețe bazate pe componente", en: "Component-based interfaces" } },
  { name: "TypeScript", logo: "typescript.svg", role: { ro: "Tipizare și verificare a codului", en: "Type checking and code validation" } },
  { name: "Flawless Studio", logo: "flawless.webp", href: "https://www.flawlesstudio.ro/", role: { ro: "Estetică și îngrijire", en: "Beauty and skincare" } },
  { name: "Vite", logo: "vite.svg", role: { ro: "Build și dezvoltare frontend", en: "Frontend development and builds" } },
];

function advance(track: HTMLDivElement, direction: -1 | 1) {
  const max = track.scrollWidth - track.clientWidth;
  const step = track.children[1].getBoundingClientRect().left - track.children[0].getBoundingClientRect().left;
  let left = Math.round(track.scrollLeft / step + direction) * step;
  if (direction === 1 && track.scrollLeft >= max - 2) left = 0;
  if (direction === -1 && track.scrollLeft <= 2) left = max;
  track.scrollTo({ left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}

export default function TechnologyPartnersCarousel({ lang }: { lang: Language }) {
  const track = useRef<HTMLDivElement>(null);
  const [ordered, setOrdered] = useState(brands);
  const [paused, setPaused] = useState(false);
  const ro = lang === "ro";

  useEffect(() => {
    const shuffled = [...brands];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setOrdered(shuffled);
  }, []);

  useEffect(() => {
    const lane = track.current;
    if (!lane || paused || typeof IntersectionObserver === "undefined") return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    let visible = false;
    function schedule() {
      window.clearInterval(timer);
      if (!lane || !visible || document.hidden || motion.matches) return;
      const element = lane;
      timer = window.setInterval(() => {
        if (!element.parentElement?.matches(":hover, :focus-within, :active")) advance(element, 1);
      }, 5200);
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); });
    observer.observe(lane);
    motion.addEventListener("change", schedule);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", schedule);
      document.removeEventListener("visibilitychange", schedule);
      window.clearInterval(timer);
    };
  }, [paused]);

  return (
    <section className="brand-gallery" aria-labelledby="technology-partners-title">
      <header className="brand-gallery-heading">
        <div>
          <p className="partner-kicker">{ro ? "Tehnologii și parteneri" : "Technology and partners"}</p>
          <h2 id="technology-partners-title">{ro ? "Un ecosistem ales pentru performanță" : "An ecosystem chosen for performance"}</h2>
          <p>{ro ? "Partenerii cu care lucrăm și tehnologiile pe care le alegem pentru fiecare proiect." : "The partners we work with and the technologies we choose for each project."}</p>
        </div>
        <div className="brand-gallery-controls">
          <Button variant="outline" size="icon" onClick={() => track.current && advance(track.current, -1)} aria-label={ro ? "Înapoi" : "Previous"}><ChevronLeft aria-hidden /></Button>
          <Button variant="outline" size="icon" className="motion-reduce:hidden" onClick={() => setPaused(v => !v)} aria-label={paused ? (ro ? "Reia derularea" : "Resume scrolling") : (ro ? "Oprește derularea" : "Pause scrolling")}>{paused ? <Play aria-hidden /> : <Pause aria-hidden />}</Button>
          <Button variant="outline" size="icon" onClick={() => track.current && advance(track.current, 1)} aria-label={ro ? "Înainte" : "Next"}><ChevronRight aria-hidden /></Button>
        </div>
      </header>
      <div ref={track} className="brand-gallery-track" tabIndex={0} role="region" aria-labelledby="technology-partners-title" data-testid="technology-partners-carousel">
        {ordered.map(item => (
          <article className="brand-tile" data-brand={item.logo.split(".")[0]} key={item.name}>
            <div className="brand-tile-art" aria-hidden="true">
              <img src={"/images/partners/" + item.logo} alt="" width="160" height="80" loading="lazy" decoding="async" />
            </div>
            <div className="brand-tile-caption">
              <h3>{item.href ? <a href={item.href} target="_blank" rel="noopener noreferrer">{item.name}<ArrowUpRight size={17} aria-hidden /></a> : item.name}</h3>
              <p>{item.role[lang]}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
