import { ArrowUpRight, Facebook, Instagram, Linkedin } from "lucide-react";
import { SOCIAL_PROFILES } from "@/config/socialProfiles";
import { useLang } from "@/i18n/LanguageContext";

const visual = {
  instagram: {
    Icon: Instagram,
    gradient: "from-[#feda75] via-[#fa7e1e] to-[#d62976]",
    tint: "hover:border-orange-400/60 hover:bg-orange-500/10",
  },
  facebook: {
    Icon: Facebook,
    gradient: "from-[#1877F2] to-[#0a4fb3]",
    tint: "hover:border-blue-400/60 hover:bg-blue-500/10",
  },
  tiktok: {
    Icon: () => (
      <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5.1 20.1a6.34 6.34 0 0 0 10.86-4.43V8.84a8.16 8.16 0 0 0 4.77 1.52V6.91a4.79 4.79 0 0 1-1.14-.22z" />
      </svg>
    ),
    gradient: "from-[#25F4EE] via-[#000] to-[#FE2C55]",
    tint: "hover:border-rose-400/60 hover:bg-rose-500/10",
  },
  linkedin: {
    Icon: Linkedin,
    gradient: "from-[#0A66C2] to-[#004182]",
    tint: "hover:border-sky-400/60 hover:bg-sky-500/10",
  },
} as const;

const Socials = () => {
  const { lang } = useLang();
  return (
    <section id="social" aria-labelledby="home-social-heading" className="bg-secondary/40 py-5 sm:py-7">
      <div className="mx-auto max-w-6xl px-4">
        <div className="grid items-center gap-3 rounded-2xl border border-border/60 bg-card/80 p-3 shadow-soft sm:p-4 lg:grid-cols-[auto_1fr] lg:gap-6">
          <h2 id="home-social-heading" className="px-1 font-display text-lg font-bold">
            {lang === "en" ? "Follow Avyron" : "Urmărește Avyron"}
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {SOCIAL_PROFILES.map(({ id, name, url }) => {
              const { Icon, gradient, tint } = visual[id];
              return (
                <a key={id} href={url} target="_blank" rel="noopener noreferrer"
                  className={`group flex min-h-12 min-w-0 items-center gap-2 rounded-xl border border-border/60 bg-background px-2 py-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${tint}`}>
                  <span className={`grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br text-white ${gradient}`} aria-hidden>
                    <Icon className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1 text-xs font-semibold">{name}</span>
                  <ArrowUpRight size={13} aria-hidden className="shrink-0 text-muted-foreground group-hover:text-foreground" />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default Socials;
