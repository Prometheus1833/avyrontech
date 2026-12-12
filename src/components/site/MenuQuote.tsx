export default function MenuQuote({ lang }: { lang: "ro" | "en" }) {
  return (
    <p className="mx-1 mb-2 border-b border-foreground/10 px-2 py-3 font-serif text-base italic leading-snug text-foreground">
      {lang === "ro"
        ? "„O idee prinde formă prin grija pentru detalii.”"
        : "“An idea takes shape through attention to detail.”"}
    </p>
  );
}
