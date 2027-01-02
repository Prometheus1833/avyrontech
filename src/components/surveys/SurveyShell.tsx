import logo from "@/assets/avyron-logo.webp";
import {
  ArrowUpRight,
  Mail,
  MessageCircle,
  Phone,
  Sparkles,
} from "lucide-react";
import type { ReactNode } from "react";
import { SURVEY_CONTACT as contact } from "@/shared/surveys/templates";
import "@/pages/surveys/surveys.css";
export function ContactLinks({ compact = false }: { compact?: boolean }) {
  return (
    <aside
      className={`survey-contact ${compact ? "compact" : ""}`}
      aria-label="Contact direct AVYRON"
    >
      <div>
        <span className="survey-eyebrow">Oameni, înainte de formulare</span>
        <h2>Preferi să discutăm direct?</h2>
        <p>
          Suntem aici pentru întrebări, idei sau un proiect pe care încă îl
          conturezi.
        </p>
      </div>
      <div className="survey-contact-links">
        <a href={`tel:${contact.phone}`}>
          <Phone size={18} />
          <span>{contact.phoneLabel}</span>
        </a>
        <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer">
          <MessageCircle size={18} />
          WhatsApp
          <ArrowUpRight size={14} />
        </a>
        <a href={`mailto:${contact.email}`}>
          <Mail size={18} />
          {contact.email}
        </a>
      </div>
    </aside>
  );
}
export default function SurveyShell({
  children,
  landing = false,
  en = false,
}: {
  children: ReactNode;
  landing?: boolean;
  en?: boolean;
}) {
  return (
    <div className="survey-app">
      <div className="survey-ambient" aria-hidden="true" />
      <header className="survey-header">
        <a
          href={en ? "/en" : "/"}
          className="survey-brand"
          aria-label={en ? "AVYRON home" : "Acasă AVYRON"}
        >
          <img
            width="36"
            height="36"
            className="rounded-lg"
            src={logo}
            alt=""
          />
          AVYRON
        </a>
        <span className="survey-header-label">
          <Sparkles size={14} /> SMART SURVEYS
        </span>
        <a
          className="survey-header-contact"
          href={en ? "/en/services" : landing ? "/servicii" : "/surveys"}
        >
          {en
            ? "All services"
            : landing
              ? "Toate serviciile"
              : "Toate chestionarele"}
          <ArrowUpRight size={16} />
        </a>
      </header>
      {children}
      {!landing && (
        <footer className="survey-footer">
          <span>AVYRON · Brief privat</span>
          <nav aria-label="Informații">
            <a href="/gdpr" target="_blank" rel="noopener noreferrer">
              Confidențialitate
            </a>
            <a href="/termeni" target="_blank" rel="noopener noreferrer">
              Termeni
            </a>
          </nav>
        </footer>
      )}
    </div>
  );
}
