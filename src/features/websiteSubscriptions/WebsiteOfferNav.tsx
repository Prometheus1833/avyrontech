import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Menu, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import logo from "@/assets/avyron-logo.webp";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import LangSwitch from "@/components/site/LangSwitch";
import PageBackLink from "@/components/site/PageBackLink";

const sections = [
  { id: "website-benefits", ro: "Ce include site-ul", en: "What’s included" },
  { id: "website-connections", ro: "Cum funcționează", en: "How it works" },
  { id: "website-plans", ro: "Compară pachetele", en: "Compare plans" },
  { id: "website-brief", ro: "Formularul de ofertă", en: "Quote form" },
  { id: "website-faq", ro: "Întrebări frecvente", en: "Frequently asked questions" },
] as const;

export default function WebsiteOfferNav({ ro, signedIn }: { ro: boolean; signedIn: boolean }) {
  const trigger = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLSpanElement>(null);
  const destination = useRef<HTMLElement | null>(null);
  const [compact, setCompact] = useState(false);
  const home = ro ? "/" : "/en";
  const quote = ro ? "Cere o ofertă" : "Request a quote";
  const menu = ro ? "Meniul paginii" : "Page menu";

  useEffect(() => {
    const hero = trigger.current?.closest(".ws-page")?.querySelector(".ws-hero");
    if (!hero || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      setCompact(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const bar = progress.current;
    if (!bar) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const root = document.scrollingElement;
      if (!root) return;
      const range = root.scrollHeight - root.clientHeight;
      const position = range > 0 ? Math.min(1, Math.max(0, root.scrollTop / range)) : 0;
      bar.style.transform = `scaleX(${position})`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const page = bar.closest(".ws-page");
    const resize = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(schedule);
    if (page) resize?.observe(page);
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <div className="ws-nav-slot" ref={trigger}>
      <header className="ws-top" data-compact={compact || undefined}>
        <div className="ws-top-start">
          <PageBackLink to={home} label={ro ? "Înapoi" : "Back"} inverse className="ws-back" />
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger type="button" className="ws-menu-trigger" aria-label={menu} title={menu}>
              <Menu size={17} aria-hidden="true" />
              <span>{ro ? "Meniu" : "Menu"}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="ws-menu-content" align="start" sideOffset={8} collisionPadding={12}
              onCloseAutoFocus={event => {
                if (!destination.current) return;
                event.preventDefault();
                destination.current.focus({ preventScroll: true });
                destination.current = null;
              }}>
              {sections.map(section => (
                <DropdownMenuItem asChild key={section.id}>
                  <a href={`#${section.id}`} onClick={() => { destination.current = document.getElementById(section.id); }}>
                    {section[ro ? "ro" : "en"]}
                  </a>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to={signedIn ? "/profil" : "/auth"}>
                  <UserRound size={16} aria-hidden="true" />
                  {signedIn ? (ro ? "Contul meu" : "My account") : (ro ? "Conectează-te" : "Sign in")}
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <Link to={home} className="ws-wordmark" aria-label={ro ? "Avyron, pagina principală" : "Avyron, homepage"}>
          <img src={logo} alt="" width={24} height={24} />
          AVYRON<span> / WEB</span>
        </Link>
        <div className="ws-top-actions">
          <LangSwitch className="ws-language" otherLanguageOnly />
          <a className="ws-top-quote" href="#website-brief" aria-label={quote} title={quote}>
            <span>{quote}</span>
            <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </div>
        <span className="ws-reading-track" aria-hidden="true"><span ref={progress} /></span>
      </header>
    </div>
  );
}
