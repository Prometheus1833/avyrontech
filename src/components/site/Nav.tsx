import { portfolioAndPartnerLinks } from "./publicMenuLinks";
import MenuQuote from "@/components/site/MenuQuote";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import { Phone, Mail, MessageCircle, Wrench, ArrowUpRight, Boxes, Menu, X, LogIn, Newspaper, ShoppingBag, UsersRound, PenTool, Repeat, UserRound } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useLang } from "@/i18n/LanguageContext";
import { useAuth } from "@/hooks/useAuth";
import LangSwitch from "./LangSwitch";
import ThemeToggle from "./ThemeToggle";
import CurrencySwitch from "./CurrencySwitch";
import NavDate from "./NavDate";
import { STUDIO_PATH } from "@/features/avyStudio/registry";
import logo from "@/assets/avyron-logo.webp";

const UserMenu = lazyWithRetry(() => import("@/components/auth/UserMenu"));
const StaffHeader = lazyWithRetry(() => import("./StaffHeader"));
const ClientChatButton=lazyWithRetry(()=>import("./ClientChatButton"));

// Routes where prices are shown — the currency toggle belongs in the nav cluster there.
const CURRENCY_ROUTES = /^\/(en\/)?(servicii|services|produse|products)/;

export type NavLinkDef = { label: string; href?: string; to?: string; icon?: typeof Newspaper; highlight?: boolean; isRoute?: boolean };
export type NavCta = { label: string; sub: string; href: string };

/**
 * Bara de sus a site-ului. Paginile cu navigare proprie (ex. Produse Avyron)
 * își pot trimite legăturile și CTA-ul; restul site-ului o folosește neschimbată.
 */
const Nav = ({ links: customLinks, cta: customCta, homepage = false }: {
  links?: NavLinkDef[]; cta?: NavCta | null; homepage?: boolean;
} = {}) => {
  const [open, setOpen] = useState(false);
  const [scrollLift, setScrollLift] = useState(0);
  const [pastServiceHeading, setPastServiceHeading] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const mobileMenuTriggerRef = useRef<HTMLButtonElement>(null);
  const { t, lang } = useLang();
  const { user, isStaff, loading } = useAuth();
  const isRo = lang === "ro";
  const homePath = isRo ? "/" : "/en";
  const { pathname } = useLocation();
  const showCurrency = CURRENCY_ROUTES.test(pathname);
  const homepageLinks: NavLinkDef[] = [
    { label: isRo ? "Servicii" : "Services", to: isRo ? "/servicii" : "/en/services", icon: ShoppingBag, isRoute: true },
    { label: "Studio", to: STUDIO_PATH[lang], icon: PenTool, isRoute: true },
    { label: isRo ? "Produse" : "Products", to: isRo ? "/produse" : "/en/products", icon: Boxes, isRoute: true },
    { label: isRo ? "Abonamente" : "Subscriptions", to: isRo ? "/mentenanta-si-colaborari" : "/en/maintenance-and-partnerships", icon: Repeat, isRoute: true },
    { label: isRo ? "Unelte" : "Tools", to: isRo ? "/unelte" : "/en/tools", icon: Wrench, isRoute: true },
    { label: isRo ? "Despre noi" : "About us", to: isRo ? "/despre-noi" : "/en/about", icon: UsersRound, isRoute: true },
    { label: "Blog", to: isRo ? "/blog" : "/en/blog", icon: Newspaper, isRoute: true },
  ];
  const defaultLinks = [
    { label: t.nav.news, to: lang === "en" ? "/en/blog" : "/blog", icon: Newspaper, isRoute: true },
    { label: isRo ? "Servicii" : "Services", to: isRo ? "/servicii" : "/en/services", icon: ShoppingBag, isRoute: true },
    { label: isRo ? "Produse" : "Products", to: isRo ? "/produse" : "/en/products", icon: Boxes, isRoute: true },
    { label: isRo ? "Unelte" : "Tools", to: isRo ? "/unelte" : "/en/tools", icon: Wrench, isRoute: true },
    { label: isRo ? "Despre noi" : "About us", to: isRo ? "/despre-noi" : "/en/about", icon: UsersRound, isRoute: true },
    { label: t.nav.process, href: `${homePath}#proces` },
  ] as NavLinkDef[];
  const links = customLinks ?? (homepage ? homepageLinks : defaultLinks);
  const destinations = portfolioAndPartnerLinks(lang);
  const visitorLinks: NavLinkDef[] = [
    ...links.filter(link => !destinations.some(item => item.to === (link.to ?? link.href))),
    ...destinations,
  ];
  const menuLabel = homepage ? (isRo ? "Meniu utilizator" : "User menu") : t.nav.menu;
  const hideHomeHeader = homepage && pastServiceHeading && !open;
  const ctaHref = customCta?.href ?? `${homePath}#cta`;
  const ctaLabel = customCta?.label ?? t.nav.cta;
  const ctaSub = customCta?.sub ?? t.nav.ctaSub;

  const visitorLogin = (
    <>
      <Link
        to="/auth"
        onClick={() => setOpen(false)}
        className={`inline-flex w-full items-center justify-center bg-brand px-4 py-2 text-sm font-medium text-brand-foreground transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${homepage ? "mt-2 min-h-11 rounded-xl" : "h-10 rounded-full"}`}
      >
        <LogIn className="mr-1.5 size-4" aria-hidden="true" />
        {t.auth.loginCta}
      </Link>
      <div role="group" aria-label={isRo ? "Contact direct" : "Direct contact"} className="mt-1.5 grid grid-cols-3 gap-1">
        {[
          { label: isRo ? "Apel" : "Call", href: "tel:+40734605055", icon: Phone },
          { label: "Email", href: "mailto:contact@avyron.ro", icon: Mail },
          { label: "WhatsApp", href: "https://wa.me/40734605055", icon: MessageCircle },
        ].map(({ label, href, icon: Icon }) => (
          <a key={href} href={href} onClick={() => setOpen(false)}
            target={href.startsWith("https:") ? "_blank" : undefined} rel={href.startsWith("https:") ? "noopener noreferrer" : undefined}
            className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border border-border bg-muted/35 text-xs font-semibold hover:bg-brand/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand">
            <Icon size={14} aria-hidden />{label}
          </a>
        ))}
      </div>
    </>
  );

  useEffect(() => {
    if (!open) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (mobileMenuRef.current?.contains(target) || mobileMenuTriggerRef.current?.contains(target)) return;
      setOpen(false);
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        if (!homepage || !pastServiceHeading) mobileMenuTriggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer, true);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer, true);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, homepage, pastServiceHeading]);

  useEffect(() => {
    let frame = 0;
    const cutoff = homepage ? document.getElementById("home-nav-stop") : null;
    const update = () => {
      frame = 0;
      setScrollLift(Math.min(10, window.scrollY * 0.035));
      if (cutoff) setPastServiceHeading(window.scrollY > 0 && cutoff.getBoundingClientRect().top <= 114);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [homepage]);

  useEffect(() => {
    if (headerRef.current) headerRef.current.inert = hideHomeHeader;
  }, [hideHomeHeader]);

  if(!loading&&user&&isStaff)return <Suspense fallback={<header className="fixed inset-x-0 top-0 z-50 p-4"><span className="rounded-full bg-background px-4 py-3">INTERN OS</span></header>}><StaffHeader scrollLift={scrollLift}/></Suspense>;

  return (
    <header
      data-home-header={homepage || undefined}
      data-home-header-hidden={homepage ? hideHomeHeader : undefined}
      ref={headerRef}
      className={`fixed inset-x-0 top-0 z-50 transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none ${hideHomeHeader ? "pointer-events-none opacity-0" : "opacity-100"}`}
      style={{ transform: `translate3d(0, ${hideHomeHeader ? scrollLift - 12 : scrollLift}px, 0)` }}
    >
      <div className="mx-auto max-w-7xl px-3 sm:px-4 mt-3">
        <nav aria-label={isRo ? "Navigație principală" : "Main navigation"} className={`flex items-center justify-between gap-2 rounded-full border pl-3 pr-2 py-2 backdrop-blur-2xl transition-[background-color,border-color,box-shadow] duration-500 ${scrollLift > 2 ? "border-white/20 bg-background/[0.72] shadow-[0_18px_55px_-25px_rgba(15,23,42,0.65),inset_0_1px_0_rgba(255,255,255,0.18)]" : "glass border-white/10 shadow-soft"}`}>
          <div className={user ? "flex shrink-0 items-center gap-1 sm:gap-2" : "flex shrink-0 items-center gap-2 sm:gap-3"}>
            <a href={`${homePath}#hero`} aria-label={user ? "Avyron Web — Acasă" : "AVYRON"} className="flex items-center gap-2">
              <img src={logo} alt="" aria-hidden="true" width={22} height={22} className="size-[1.4rem] rounded-md object-cover" />
              <span
                className={`text-sm sm:text-base md:text-lg font-bold uppercase tracking-[0.18em] bg-gradient-to-r from-foreground to-brand bg-clip-text text-transparent ${user ? "!text-sm max-[359px]:!text-xs !normal-case !tracking-normal" : ""}`}
                style={{ fontFamily: '"Times New Roman", Times, serif' }}
              >
                {user ? "Avyron Web" : "AVYRON"}
              </span>
            </a>
            {!loading && user && <Link to="/profil?tab=overview" aria-label="Deschide Avy Cont" className="inline-flex min-h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-violet-400/25 bg-violet-500/10 px-2 sm:px-3 text-xs font-semibold text-foreground transition hover:bg-violet-500/20">Avy Cont</Link>}
            <NavDate className={user ? "hidden xl:inline-flex" : "max-[359px]:hidden"} />
            {!loading&&user&&!isStaff&&<span className="hidden sm:inline-flex"><Suspense fallback={null}><ClientChatButton/></Suspense></span>}
            <div className="hidden xl:inline-flex items-center gap-1.5">
              {showCurrency && <CurrencySwitch compact showDetails={false} />}
              <LangSwitch />
              <ThemeToggle />
            </div>
          </div>

          <ul className={`hidden min-w-0 items-center gap-1.5 text-sm font-medium 2xl:gap-3 ${homepage && !user ? "2xl:flex" : "xl:flex"}`}>
            {links.map((l) => (
              <li key={l.href ?? l.to} className="shrink-0">
                {l.isRoute && l.to ? (
                  <Link
                    to={l.to}
                    title={l.label}
                    className="group inline-flex items-center gap-1.5 whitespace-nowrap px-2 2xl:px-3 py-1.5 rounded-full text-foreground/80 transition-all duration-200 ease-out hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    {l.icon && (
                      <l.icon
                        aria-hidden="true"
                        focusable="false"
                        className="size-4 text-foreground/60 transition-all duration-200 ease-out group-hover:text-brand group-hover:scale-110 group-focus-visible:text-brand"
                      />
                    )}
                    {l.label}
                  </Link>
                ) : (
                  <a
                    href={l.href}
                    className={
                      l.highlight
                        ? "inline-flex items-center gap-1.5 whitespace-nowrap px-2 2xl:px-3 py-1.5 rounded-full bg-brand text-brand-foreground hover:opacity-90 transition-opacity shadow-elev"
                        : "inline-flex items-center whitespace-nowrap px-2 2xl:px-3 py-1.5 rounded-full text-foreground/70 transition-all duration-200 ease-out hover:text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    }
                  >
                    {l.label}
                  </a>
                )}
              </li>
            ))}
          </ul>
          <div className="hidden xl:flex shrink-0 items-center gap-2">
            {customCta !== null && !user && !homepage && <a
              href={ctaHref}
              title={ctaLabel}
              className="inline-flex h-11 min-w-[9.5rem] shrink-0 items-center justify-center whitespace-nowrap rounded-full bg-foreground px-4 py-1.5 text-sm font-medium text-background transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <span className="flex flex-col items-center leading-tight">
                <span className="whitespace-nowrap">{ctaLabel}</span>
                <span className="mt-0.5 text-[9px] font-normal opacity-70">{ctaSub}</span>
              </span>
            </a>}
            {!loading && (user ? (
              <Suspense fallback={<span className="size-10" aria-hidden />}><UserMenu homepage={homepage} /></Suspense>
            ) : !homepage && (
              <Link
                to="/auth"
                title={t.auth.login}
                className="group inline-flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-input bg-background px-3 2xl:px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <LogIn className="size-4 mr-1.5 transition-transform duration-200 ease-out group-hover:translate-x-0.5" aria-hidden="true" focusable="false" />{t.auth.login}
              </Link>
            ))}
          </div>
          <div className={`flex shrink-0 items-center gap-1.5 ${homepage && !user ? "" : "xl:hidden"}`}>
            {homepage && !user && <a href={ctaHref} className="hidden min-h-9 items-center rounded-full bg-foreground px-3 text-xs font-semibold text-background hover:bg-foreground/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 xl:inline-flex">
              {ctaLabel}
            </a>}
            <div className={user ? "hidden items-center gap-1.5 md:flex xl:hidden" : "flex items-center gap-1.5 xl:hidden"}>{showCurrency && <CurrencySwitch compact showDetails={false} />}
            <LangSwitch />
            <ThemeToggle /></div>
            {!loading && user ? (
              <Suspense fallback={<span className="size-10" aria-hidden />}><UserMenu homepage={homepage} /></Suspense>
            ) : (
              <button
                ref={mobileMenuTriggerRef}
                onClick={() => setOpen(!open)}
                className={`size-11 grid place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background ${homepage ? "border border-brand/30 bg-brand/10 text-foreground hover:bg-brand/20" : "hover:bg-muted"}`}
                aria-label={open ? (isRo ? "Închide meniul" : "Close menu") : t.nav.menu}
                aria-controls={open ? "visitor-navigation" : undefined}
                aria-expanded={open}
                title={menuLabel}
              >
                {open ? <X className="size-5" aria-hidden="true" /> : homepage
                  ? <><Menu className="size-5 xl:hidden" aria-hidden="true" /><UserRound className="hidden size-5 xl:block" aria-hidden="true" /></>
                  : <Menu className="size-5" aria-hidden="true" />}
              </button>
            )}
          </div>
        </nav>
        {open && !user && (
          <div id="visitor-navigation" ref={mobileMenuRef} data-testid="mobile-nav-menu"
            className={`mt-2 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain rounded-3xl p-3 ${homepage ? "avy-menu-glass relative ml-auto w-full max-w-[20rem] border border-brand/25 shadow-[0_24px_70px_-18px_hsl(var(--foreground)/.24)]" : "glass shadow-soft space-y-2 xl:hidden"}`}>
            {homepage && <MenuQuote lang={lang} />}
            {!homepage && visitorLogin}
            <div className={homepage ? "grid grid-cols-1 gap-1.5" : undefined}>
              {visitorLinks.map((l) =>
                l.isRoute && l.to ? (
                  <Link
                    key={l.to}
                    to={l.to}
                    onClick={() => setOpen(false)}
                    className={homepage
                      ? "group flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-border bg-muted/35 px-2.5 py-2 text-sm font-semibold hover:border-brand/50 hover:bg-brand/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
                      : "flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"}
                  >
                    {homepage && l.icon && <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand"><l.icon size={16} aria-hidden="true" /></span>}
                    <span className="min-w-0 flex-1 leading-tight">{l.label}</span>
                    {homepage && <ArrowUpRight size={14} aria-hidden="true" className="hidden shrink-0 text-muted-foreground group-hover:text-brand min-[375px]:block" />}
                  </Link>
                ) : (
                  <a
                    key={l.href}
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={`block px-3 py-2 rounded-xl text-sm font-medium ${
                      l.highlight ? "bg-brand text-brand-foreground" : "hover:bg-muted"
                    }`}
                  >
                    {l.label}
                  </a>
                )
              )}
            </div>
            {!homepage && customCta !== null && <a
              href={ctaHref}
              onClick={() => setOpen(false)}
              className={`items-center justify-center rounded-full bg-foreground text-background transition-colors hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${homepage ? "mx-auto mt-2 flex w-fit min-h-9 px-3 py-1.5 text-xs font-semibold" : "inline-flex h-12 w-full px-4 py-2 text-sm font-medium"}`}
            >
              <span className="flex flex-col items-center leading-tight">
                <span className="whitespace-nowrap">{ctaLabel}</span>
                <span className="mt-0.5 text-[9px] font-normal opacity-70">{ctaSub}</span>
              </span>
            </a>}
            {homepage && visitorLogin}
          </div>
        )}
      </div>
    </header>
  );
};

export default Nav;
