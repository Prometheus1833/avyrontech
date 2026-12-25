import { rememberStudioOrigin, useStudioOrigin } from "@/features/avyStudio/catalogNavigation";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import {
  categoryPaths,
  publicStudioCategories,
  STUDIO_PATH,
} from "@/features/avyStudio/registry";

const slides = [
  {
    image: "logo",
    alt: ["Simbol albastru în relief lângă schița sa în creion.", "A blue dimensional mark beside its pencil sketch."],
    id: "logo-profesional",
    title: ["Logo profesional", "Professional logo"],
    copy: [
      "Explorează forme, culori și litere pentru marca ta.",
      "Explore shapes, colours and lettering for your brand.",
    ],
    action: ["Creează un logo", "Create a logo"],
  },
  {
    image: "business-card",
    alt: ["Cărți de vizită crem cu sigla imprimată în albastru.", "Cream business cards with a blue printed logo."],
    id: "carte-de-vizita",
    format: "print",
    title: ["Carte de vizită", "Business card"],
    copy: [
      "Pregătește pentru tipar numele, rolul și datele de contact pe care le lași după o întâlnire.",
      "Choose the name, role and contact details to print on the card you leave after a meeting.",
    ],
    action: ["Configurează cardul", "Set up your card"],
  },
  {
    image: "smart-card",
    alt: ["Un client scanează cu telefonul codul QR de pe ecranul altui telefon.", "A customer scans a QR code displayed on another phone."],
    id: "card-digital-urgenta",
    title: ["Card Digital", "Digital Card"],
    copy: [
      "Alege un Smart Card pentru contacte sau un card cu persoane de apelat în caz de urgență.",
      "Choose a smart contact card or a card with people to call in an emergency.",
    ],
    action: ["Configurează cardul", "Set up your card"],
  },
  {
    image: "bistro-menu",
    alt: ["Meniu tipărit pe o masă, lângă o ceașcă de cafea.", "A printed menu on a table beside a cup of coffee."],
    id: "meniu-digital",
    title: ["Meniu digital", "Digital menu"],
    copy: ["Organizează preparatele și prețurile într-un meniu pentru telefon sau tipar.", "Organise dishes and prices in a menu for phones or print."],
    action: ["Configurează meniul", "Design your menu"],
  },
  {
    image: "scenes/ambalaje-personalizate",
    alt: ["O cutie de parfum din carton cu ilustrație botanică.", "A cardboard perfume box with a botanical illustration."],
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
        className="scroll-mt-24 bg-[#07111e] py-5 text-white sm:py-7"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-7">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="max-w-2xl">
              <h2
                id="home-studio-title"
                className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl"
              >
                AVY Studio
              </h2>
              <p className="mt-1 max-w-xl text-sm leading-snug text-slate-300">
                {ro
                  ? "Construiește identitatea vizuală a afacerii tale, de la logo la cartea de vizită inteligentă pe care o dai mai departe."
                  : "Build a visual identity for your business, from your logo to the smart business card you share with clients."}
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
            className="mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2"
          >
            {slides.map((slide) => {
              const category = publicStudioCategories.find((c) => c.id === slide.id)!;
              const url =
                categoryPaths(category)[lang] +
                ("format" in slide ? "?format=" + slide.format : "");
              return (
                <article
                  key={slide.image}
                  className="flex w-[86%] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#101e30] sm:w-[47%] lg:w-[calc((100%-2.25rem)/4)]"
                >
                  <img
                    width="720"
                    height="480"
                    loading="lazy"
                    decoding="async"
                    src={"/images/avy-studio/" + slide.image + ".webp"}
                    alt={slide.alt[i]}
                    className="h-24 w-full object-cover sm:h-28"
                  />
                  <div className="flex flex-1 flex-col items-start px-3 pt-2 pb-1">
                    <h3 className="font-display text-base font-bold">
                      {slide.title[i]}
                    </h3>
                    <p className="mb-1 mt-1 text-xs leading-snug text-slate-300">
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
                      className="mt-auto inline-flex min-h-11 items-center gap-2 rounded-lg text-xs font-semibold text-cyan-100 hover:bg-white/10"
                    >
                      {slide.action[i]} <ArrowRight size={15} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="mt-1 flex justify-end gap-2">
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
      </section>
    </div>
  );
}
