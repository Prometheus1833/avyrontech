import { ArrowUpRight, ArrowRight, BookOpen } from "lucide-react";
import { modules, wm, type Lang } from "@/shared/webmetry";
import { guides, topics, guidePath, type Topic } from "@/shared/webmetryGuides";
import { Logo } from "./Brand";
export function Lesson({
  topic,
  lang,
  standalone = false,
}: {
  topic: Topic;
  lang: Lang;
  standalone?: boolean;
}) {
  const entry = guides[topic],
    ro = lang === "ro";
  const [, title, lead, ...text] = entry[lang];
  const labels = ro
    ? [
        "Ce înseamnă",
        "De ce contează",
        "Ce verifici",
        "Exemplu practic",
        "Cum interpretezi dovezile",
      ]
    : [
        "What it means",
        "Why it matters",
        "What to check",
        "A practical example",
        "Interpreting the evidence",
      ];
  const Subheading = standalone ? "h2" : "h3";
  const Heading = standalone ? "h1" : "h2";
  return (
    <article className="lesson">
      <small>
        <BookOpen size={16} /> {ro ? "Ghid practic" : "Practical guide"} ·{" "}
        {modules[topic][ro ? 0 : 1]}
      </small>
      <Heading>{title}</Heading>
      <p className="lead">{lead}</p>
      {text.map((p, i) => (
        <section key={i}>
          <Subheading>{labels[i]}</Subheading>
          <p>{p}</p>
        </section>
      ))}
      <a
        className="source"
        href={entry.reference}
        target="_blank"
        rel="noreferrer"
      >
        {entry.source}
        <ArrowUpRight />
      </a>
      {!standalone && (
        <a
          className="action"
          href={guidePath(lang, topic)}
          target="_blank"
          rel="noreferrer"
        >
          {ro ? "Deschide ghidul separat" : "Open full guide"}
          <ArrowUpRight />
        </a>
      )}
    </article>
  );
}
export function Library({ lang, omit }: { lang: Lang; omit?: Topic }) {
  const ro = lang === "ro";
  return (
    <section className="library" id="guides">
      <div>
        <small>Webmetry / {ro ? "Bibliotecă" : "Library"}</small>
        <h2>
          {omit
            ? ro
              ? "Alte ghiduri"
              : "Related guides"
            : ro
              ? "Cum interpretezi un audit web"
              : "How to read a website audit"}
        </h2>
        <p>
          {ro
            ? "De la primul răspuns al paginii până la trimiterea unei cereri, află ce poți verifica și când ai nevoie de date suplimentare."
            : "From the first page response to a submitted request, learn what to check and when you need more evidence."}
        </p>
      </div>
      <div>
        {topics
          .filter((k) => k !== omit)
          .map((k, i) => (
            <a href={guidePath(lang, k)} key={k}>
              <small>0{i + 1}</small>
              {guides[k][lang][1]}
              <ArrowUpRight />
            </a>
          ))}
      </div>
    </section>
  );
}
export function Article({ topic, lang }: { topic: Topic; lang: Lang }) {
  const ro = lang === "ro",
    other = ro ? "en" : "ro";
  return (
    <>
      <header className="wrap">
        <a href={wm.paths[lang]}>
          <Logo />
        </a>
        <a href={guidePath(other, topic)} hrefLang={other} lang={other}>
          {other.toUpperCase()}
        </a>
      </header>
      <main className="wrap reading">
        <a className="back" href={wm.paths[lang] + "#guides"}>
          Webmetry / {ro ? "Ghiduri" : "Guides"}
        </a>
        <Lesson lang={lang} topic={topic} standalone />
        <a className="primary action" href={wm.paths[lang] + "#audit-scan"}>
          {ro ? "Analizează o pagină" : "Audit a page"}
          <ArrowRight />
        </a>
        <Library lang={lang} omit={topic} />
      </main>
    </>
  );
}
