import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import Nav from "@/components/site/Nav";
import Footer from "@/components/site/Footer";
import { useLang } from "@/i18n/LanguageContext";
import { STUDIO_PATHS as logoEditor } from "@/data/logoStudioCopy";
import { setPageMeta, setJsonLd } from "@/lib/seo";
import { breadcrumbLd } from "@/lib/structuredData";
import { studioCategories, STUDIO_PATH } from "./registry";

export default function Studio() {
  const { lang } = useLang();
  const ro = lang === "ro";
  const logo = studioCategories.find(category => category.id === "logo-profesional")!;
  const intro = ro
    ? "Creează o identitate vizuală pentru afacerea ta. Alege un atelier pentru a configura un logo, a compara variante și a vedea formatele de export disponibile."
    : "Create a visual identity for your business. Choose a workshop to configure a logo, compare designs and check the available export formats.";
  const workshops = [
    { name: ro ? "Logo 2D" : "2D logo", text: ro ? "Pornește de la nume și inițiale, alege fontul și ajustează culorile în editor." : "Start with a name or initials, choose a typeface and adjust colours in the editor.", to: logoEditor[lang] },
    { name: ro ? "Logo 3D" : "3D logo", text: ro ? "Modelează textul sau simbolul, alege materialul și rotește scena pentru previzualizare." : "Shape your text or symbol, choose a material and rotate the scene to preview it.", to: ro ? "/produse/logo/logo-studio-3d" : "/en/products/logo/logo-studio-3d" },
  ];
  useEffect(() => {
    setPageMeta({ title: ro ? "AVY Studio – ateliere pentru logo și identitate vizuală" : "AVY Studio – logo and visual identity workshops",
      description: intro, path: STUDIO_PATH[lang], alternates: STUDIO_PATH, image: "/og/produse/logo-studio-3d.jpg" });
    setJsonLd("studio-breadcrumb", breadcrumbLd([{ name: ro ? "Acasă" : "Home", path: ro ? "/" : "/en" }, { name: "AVY Studio", path: STUDIO_PATH[lang] }]));
  }, [intro, lang, ro]);
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-5xl px-5 pb-20 pt-32">
        <h1 className="font-display text-5xl font-bold tracking-tight">AVY Studio</h1>
        <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{intro}</p>
        <section className="mt-12" aria-labelledby="studio-logo">
          <p className="text-sm font-semibold text-brand">AVY Brand Studio</p>
          <h2 id="studio-logo" className="mt-1 font-display text-3xl font-bold">{logo[lang]}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {workshops.map(workshop => <Link key={workshop.to} to={workshop.to} className="group rounded-2xl border bg-card p-6 shadow-sm focus-visible:ring-2">
              <h3 className="flex items-center justify-between text-xl font-bold">{workshop.name}<ArrowUpRight aria-hidden className="size-5 text-brand" /></h3>
              <p className="mt-3 text-muted-foreground">{workshop.text}</p>
            </Link>)}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
