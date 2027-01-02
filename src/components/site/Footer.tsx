import { useEffect, useRef, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, LogIn, Mail, MessageCircle, Phone } from "lucide-react";
import { getLangFromPath, ROUTE_ALTERNATES } from "@/i18n/routes";
import { SERVICE_ROUTES } from "@/data/serviceRoutes";
import { translations } from "@/i18n/translations";
import { useAuth } from "@/hooks/useAuth";
import { COOKIE_SETTINGS_EVENT } from "@/components/site/CookieBanner";
import { trackEvent } from "@/lib/analytics";
import { useCriticalStyles } from "@/lib/useCriticalStyles";
import logo from "@/assets/avyron-logo.webp";
import planet from "@/assets/footer-planet-bg.webp";
import { footerAction } from "./footerActions";
import "./footer.css";
import footerStyles from "./footer.css?inline";

// Original static artwork from the providers' Stripe Newsroom and NETOPIA brand kits.
const paymentBadges = [
  { name: "Powered by Stripe", href: "https://stripe.com/", src: "/powered-by-stripe.svg", width: 150, height: 34 },
  { name: "NETOPIA Payments", href: "https://netopia-payments.com/", src: "/netopia-payments.png", width: 910, height: 219 },
];

export default function Footer({ children, registrationLabel }: { children?: ReactNode; registrationLabel?: string }) {
  useCriticalStyles("avyron-footer-critical", footerStyles);
  const { pathname } = useLocation();
  const { user } = useAuth();
  const footer = useRef<HTMLElement>(null);
  const lang = getLangFromPath(pathname);
  const en = lang === "en";
  const t = translations[lang];
  const path = pathname.replace(/\/+$/, "") || "/";
  const alternateLang = en ? "ro" : "en";
  const alternate = ROUTE_ALTERNATES.find(pair => pair[lang] === path)?.[alternateLang];
  const home = path === "/" || path === "/en";
  const services = path === SERVICE_ROUTES.home[lang];
  const websiteSubscription = path === SERVICE_ROUTES.websiteSubscription[lang];
  const privacy = en ? "/en/privacy" : "/gdpr";
  const cta = footerAction(path, lang);
  // Keep the four rows intact. Replace only one redundant destination,
  // preferring a link already offered by the contextual action.
  const homeSlot = t.footer.navItems.find(({ h }) => h === cta?.to)?.h ?? (services ? null : path);
  const navigation = t.footer.navItems.map(item => item.h === homeSlot
    ? { h: en ? "/en" : "/", l: en ? "Home" : "Acasă" }
    : item);

  useEffect(() => {
    if (!footer.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (entry) document.documentElement.toggleAttribute("data-footer-contact-visible", entry.isIntersecting);
    });
    observer.observe(footer.current);
    return () => {
      observer.disconnect();
      document.documentElement.removeAttribute("data-footer-contact-visible");
    };
  }, []);

  const track = (channel: string) => trackEvent("cta_click", { location: "footer", page: home ? "home" : cta?.page ?? "contact", channel });
  const ctaContent = cta && <><span>{cta.label}<small>{cta.sub}</small></span><ArrowRight size={15} aria-hidden="true" /></>;

  return (
    <footer ref={footer} className="avy-footer">
      <img className="avy-footer-background" src={planet} alt="" aria-hidden="true" loading="lazy" decoding="async" width={1920} height={768} />
      <div className="avy-footer-shell">
        {children}
        <div className="avy-footer-primary" data-testid="footer-primary-row">
          <Link className="avy-footer-brand" to={en ? "/en" : "/"}>
            <img src={logo} width={32} height={32} alt="" aria-hidden="true" loading="lazy" decoding="async" />
            <span><strong>AVYRON</strong><small>Innovate. <em>Develop.</em> Elevate.</small></span>
          </Link>
          <div data-testid="footer-contact-actions" className={`avy-footer-actions${cta ? " avy-footer-actions--context" : ""}`}>
            <a className="avy-footer-action avy-footer-whatsapp" href="https://wa.me/40734605055" target="_blank" rel="noopener noreferrer" onClick={() => track("whatsapp")}>
              <MessageCircle size={15} aria-hidden="true" />WhatsApp
            </a>
            <a className="avy-footer-action avy-footer-phone" href="tel:+40734605055" onClick={() => track("phone")}>
              <Phone size={15} aria-hidden="true" />{en ? "Call us" : "Apelează-ne"}
            </a>
            <a className="avy-footer-action avy-footer-email" href="mailto:contact@avyron.ro" aria-label={en ? "Email AVYRON" : "E-mail AVYRON"} onClick={() => track("email")}>
              <Mail size={17} aria-hidden="true" />
            </a>
            {cta && (cta.to.startsWith("#")
              ? <a className="avy-footer-action avy-footer-cta" href={cta.to} onClick={() => track("project")}>{ctaContent}</a>
              : <Link className="avy-footer-action avy-footer-cta" to={cta.to} onClick={() => track("project")}>{ctaContent}</Link>)}
          </div>
        </div>

        <nav className="avy-footer-navigation" aria-label={t.footer.nav}>
          <div className="avy-footer-pills">
            {navigation.map(({ h, l }) => <Link key={h} to={h} aria-current={h === path ? "page" : undefined}>{l}</Link>)}
            {websiteSubscription && <Link to={en ? "/en" : "/"}>{en ? "Home" : "Acasă"}</Link>}
          </div>
          <div data-testid="footer-legal-row" className="avy-footer-legal">
            <Link to={privacy}>{en ? "Privacy & GDPR" : "Confidențialitate & GDPR"}</Link>
            <button type="button" onClick={() => window.dispatchEvent(new Event(COOKIE_SETTINGS_EVENT))}>{en ? "Cookie settings" : "Setări cookie"}</button>
            <Link to={en ? "/en/terms" : "/termeni"}>{en ? "Terms of use" : "Termeni de utilizare"}</Link>
          </div>
        </nav>

        <div data-testid="footer-utility-row" className={`avy-footer-utility${user ? " avy-footer-utility--single" : ""}`}>
          <a className="avy-footer-sal" href="https://reclamatiisal.anpc.ro/" target="_blank" rel="noopener noreferrer" aria-label={en ? "ANPC alternative dispute resolution (SAL)" : "ANPC — Soluționarea Alternativă a Litigiilor (SAL)"}>
            <img src="/anpc-sal-pictograma.png" alt="ANPC SAL" width={201} height={50} loading="lazy" decoding="async" />
          </a>
          {!user && (
            <Link to={registrationLabel ? "/auth?tab=register" : "/auth"} className="avy-footer-login">
              <LogIn size={16} aria-hidden="true" />{registrationLabel ?? t.auth.loginCta}
            </Link>
          )}
        </div>

        <div className="avy-footer-payments" role="group" aria-label={en ? "Payment providers" : "Procesatori de plată"}>
          {paymentBadges.map(({ name, href, src, width, height }) => (
            <a key={src} href={href} target="_blank" rel="noopener noreferrer">
              <img src={src} alt={name} width={width} height={height} loading="lazy" decoding="async" />
            </a>
          ))}
        </div>

        <div className="avy-footer-copyright">
          <span>{t.footer.copy.replace("{y}", String(new Date().getFullYear()))}</span>
          <span>{t.footer.built}</span>
          {alternate && (
            <Link to={alternate} lang={alternateLang} hrefLang={alternateLang}
              aria-label={en ? "Română – Schimbă limba paginii" : "English – Switch page language"}
              className="inline-flex min-h-6 items-center text-xs underline underline-offset-4">
              {en ? "Română" : "English"}
            </Link>
          )}
        </div>
      </div>
    </footer>
  );
}
