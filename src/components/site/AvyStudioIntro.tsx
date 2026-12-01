import { rememberStudioOrigin, useStudioOrigin } from "@/features/avyStudio/catalogNavigation";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import RegistrationBenefit from "@/features/avyStudio/RegistrationBenefit";
import {
  categoryPaths,
  publicStudioCategories,
  STUDIO_PATH,
} from "@/features/avyStudio/registry";

const slides = [
  {
    image: "logo",
    id: "logo-profesional",
    title: ["Logo profesional", "Professional logo"],
    copy: [
      "Pornește de la inițialele mărcii și alege o direcție în 2D sau 3D.",
      "Start with your brand’s initials and explore a 2D or 3D direction.",
    ],
    action: ["Alege atelierul", "Choose a workshop"],
  },
  {
    image: "business-card",
    id: "carte-de-vizita",
    format: "print",
    title: ["Carte de vizită", "Business card"],
    copy: [
      "Pregătește pentru tipar numele, rolul și datele de contact pe care le lași după o întâlnire.",
      "Choose the name, role and contact details to print on the card you leave after a meeting.",
    ],
    action: ["Pregătește fișa", "Prepare a brief"],
  },
  {
    image: "smart-card",
    id: "carte-de-vizita",
    format: "smart",
    title: ["Smart card", "Smart card"],
    copy: [
      "Planifică ce se deschide pe telefon când cineva îți scanează cardul.",
      "Plan what opens on a phone when someone scans your card.",
    ],
    action: ["Pregătește fișa", "Prepare a brief"],
  },
  {
    image: "bistro-menu",
    id: "meniu-digital",
    title: ["Meniu digital", "Digital menu"],
    copy: ["Organizează preparatele și prețurile într-un meniu pentru telefon sau tipar.", "Organise dishes and prices in a menu for phones or print."],
    action: ["Configurează meniul", "Design your menu"],
  },
  {
    image: "scenes/ambalaje-personalizate",
    id: "ambalaje-personalizate",
    title: ["Ambalaje și etichete", "Packaging and labels"],
    copy: ["Pregătește dimensiunile, informațiile și finisajele pentru următorul produs.", "Prepare dimensions, information and finishes for your next product."],
    action: ["Configurează proiectul", "Configure your project"],
  },
] as const;

export default function AvyStudioIntro() {
  const { lang } = useLang();
  const ro = lang === "ro",
    i = ro ? 0 : 1;
  const { key: locationKey } = useLocation();
  useStudioOrigin("studio-showcase");
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () =>
      setEdges({
        start: el.scrollLeft < 2,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
      });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(el);
    return () => {
      resize.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, []);
  function advance(direction: number) {
    const el = track.current;
    if (!el || el.children.length < 2) return;
    const distance =
      el.children[1].getBoundingClientRect().left -
      el.children[0].getBoundingClientRect().left;
    el.scrollBy({
      left: direction * distance,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const control =
    "inline-grid size-11 place-items-center rounded-full border border-white/35 text-white hover:bg-white/10 disabled:opacity-30";
  return (
    <div id="logo-studio" className="scroll-mt-24">
      <section
        id="avy-studio"
        aria-labelledby="home-studio-title"
        className="scroll-mt-24 bg-[#07111e] py-10 text-white sm:py-16"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-7">
          <header className="flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-2xl">
              <h2
                id="home-studio-title"
                className="font-display text-4xl font-extrabold tracking-tight sm:text-6xl"
              >
                AVY Studio
              </h2>
              <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-300">
                {ro
                  ? "De la semnul de pe o carte de vizită la povestea unui produs. Alege un atelier, încearcă un instrument sau pregătește fișa următorului proiect."
                  : "From the mark on a business card to the story behind a product. Choose a workshop, try a tool or prepare a brief for your next project."}
              </p>
            </div>
            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-cyan-100 px-5 font-semibold text-slate-950 hover:bg-white"
              to={STUDIO_PATH[lang]}
            >
              {ro ? "Explorează AVY Studio" : "Explore AVY Studio"}
              <ArrowUpRight size={17} />
            </Link>
          </header>
          <div
            id="studio-showcase"
            ref={track}
            aria-label={ro ? "Servicii AVY Studio" : "AVY Studio services"}
            role="region"
            aria-roledescription={ro ? "carusel" : "carousel"}
            className="mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2"
          >
            {slides.map((slide) => {
              const category = publicStudioCategories.find((c) => c.id === slide.id)!;
              const url =
                categoryPaths(category)[lang] +
                ("format" in slide ? "?format=" + slide.format : "");
              return (
                <article
                  key={slide.image}
                  className="flex w-[86%] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101e30] sm:w-[47%] lg:w-[calc((100%-2rem)/3)]"
                >
                  <img
                    width="720"
                    height="480"
                    loading="lazy"
                    decoding="async"
                    src={"/images/avy-studio/" + slide.image + ".webp"}
                    alt=""
                    className="aspect-[3/2] w-full object-cover"
                  />
                  <div className="flex flex-1 flex-col items-start p-5">
                    <h3 className="font-display text-xl font-bold">
                      {slide.title[i]}
                    </h3>
                    <p className="mb-3 mt-2 text-sm leading-relaxed text-slate-300">
                      {slide.copy[i]}
                    </p>
                    <Link
                      to={url}
                      id={"studio-showcase-" + slide.image}
                      state={{ studioOrigin: true }}
                      onClick={event => {
                        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey)
                          rememberStudioOrigin(locationKey, { trackX: track.current?.scrollLeft, focus: "studio-showcase-" + slide.image });
                      }}
                      aria-label={slide.action[i] + " · " + slide.title[i]}
                      className="mt-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-white/25 px-4 text-sm font-semibold text-cyan-100 hover:bg-white/10"
                    >
                      {slide.action[i]} <ArrowRight size={15} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap-reverse items-center justify-between gap-3">
            <RegistrationBenefit ro={ro} />
            <div className="ml-auto flex gap-2">
              {[-1, 1].map((d) => (
                <button
                  type="button"
                  className={control}
                  key={d}
                  disabled={d < 0 ? edges.start : edges.end}
                  aria-controls="studio-showcase"
                  aria-label={
                    d < 0
                      ? ro
                        ? "Serviciul anterior"
                        : "Previous service"
                      : ro
                        ? "Serviciul următor"
                        : "Next service"
                  }
                  onClick={() => advance(d)}
                >
                  {d < 0 ? <ArrowLeft size={18} /> : <ArrowRight size={18} />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
