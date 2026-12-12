import { ArrowUpRight, BookOpen, Layers, PenTool, ShoppingBag, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { TOOL_BASE } from "@/features/produse/data/routes";
import { STUDIO_PATH } from "@/features/avyStudio/registry";
import { useLang } from "@/i18n/LanguageContext";

export default function HomepageQuickLinks() {
  const { lang } = useLang();
  const ro = lang === "ro";
  const cards = [
    {
      to: ro ? "/servicii" : "/en/services",
      title: ro ? "Servicii" : "Services",
      detail: ro ? "Site-uri, aplicații și automatizări" : "Websites, apps and automation",
      icon: Layers,
      testId: "services-examples-card",
      tone: "text-cyan-700 dark:text-cyan-300",
    },
    {
      to: STUDIO_PATH[lang],
      title: "AVY Studio",
      detail: ro ? "Logo, carduri și meniuri digitale" : "Logos, cards and digital menus",
      icon: PenTool,
      testId: "studio-card",
      tone: "text-violet-700 dark:text-violet-300",
    },
    {
      to: ro ? "/produse" : "/en/products",
      title: ro ? "Produse" : "Products",
      detail: ro ? "Logo Studio și identitate vizuală" : "Logo Studio and visual identity",
      icon: ShoppingBag,
      testId: "products-card",
      tone: "text-emerald-700 dark:text-emerald-300",
    },
    {
      to: TOOL_BASE[lang],
      title: ro ? "Unelte" : "Tools",
      detail: ro ? "Design, calcule și verificări" : "Design, calculators and checks",
      icon: Wrench,
      testId: "tools-card",
      tone: "text-fuchsia-700 dark:text-fuchsia-300",
    },
    {
      to: ro ? "/blog" : "/en/blog",
      title: "Blog Avyron",
      detail: ro ? "Ghiduri și idei practice" : "Practical guides and ideas",
      icon: BookOpen,
      testId: "blog-card",
      tone: "text-rose-700 dark:text-rose-300",
    },
  ];

  return (
    <section id="descopera-avyron" aria-label={ro ? "Descoperă Avyron" : "Discover Avyron"} className="pb-3 pt-6">
      <div className="mx-auto grid max-w-6xl gap-2 px-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map(({ to, title, detail, icon: Icon, testId, tone }) => (
          <Link key={to} to={to} data-testid={testId}
            className="group flex min-h-14 min-w-0 items-center gap-2 rounded-xl border border-border/70 bg-card/80 px-2.5 py-2 transition-colors hover:border-brand/40 hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
            <span className={`grid size-8 shrink-0 place-items-center rounded-lg border border-current/20 bg-background/70 ${tone}`}>
              <Icon size={16} aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-sm font-bold text-foreground">{title}</span>
              <span className="block text-[11px] leading-snug text-muted-foreground">{detail}</span>
            </span>
            <ArrowUpRight size={14} aria-hidden className="shrink-0 text-muted-foreground group-hover:text-brand" />
          </Link>
        ))}
      </div>
    </section>
  );
}
