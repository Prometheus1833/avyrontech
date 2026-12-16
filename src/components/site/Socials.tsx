import { ArrowUpRight, Facebook, Instagram, Linkedin } from "lucide-react";
import { SOCIAL_PROFILES } from "@/config/socialProfiles";
import { useLang } from "@/i18n/LanguageContext";
import "./socials.css";

function TikTok() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5.1 20.1a6.34 6.34 0 0 0 10.86-4.43V8.84a8.16 8.16 0 0 0 4.77 1.52V6.91a4.79 4.79 0 0 1-1.14-.22z" />
    </svg>
  );
}

const icons = { instagram: Instagram, facebook: Facebook, tiktok: TikTok, linkedin: Linkedin };

const Socials = () => {
  const { lang } = useLang();
  return (
    <section id="social" className="avy-social" aria-labelledby="home-social-heading">
      <h2 id="home-social-heading">
        {lang === "en" ? "Follow AVYRON" : "Urmărește AVYRON"}
      </h2>
      <div className="avy-social-grid">
        {SOCIAL_PROFILES.map(({ id, name, handle, url }) => {
          const Icon = icons[id];
          return (
            <a key={id} className="avy-social-card" data-network={id} href={url} target="_blank" rel="noopener noreferrer">
              <span className="avy-social-icon" aria-hidden="true"><Icon /></span>
              <ArrowUpRight className="avy-social-arrow" size={16} aria-hidden="true" />
              <strong>{name}</strong>
              <span className="avy-social-handle">{handle}</span>
            </a>
          );
        })}
      </div>
    </section>
  );
};

export default Socials;
