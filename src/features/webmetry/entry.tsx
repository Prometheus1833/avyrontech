import { hydrateRoot, createRoot } from "react-dom/client";
import { Product } from "./Product";
import { Article } from "./Guides";
import { Footer } from "./Navigation";
import { routeTopic } from "@/shared/webmetryGuides";
import "./style.css";
const root = document.getElementById("root")!;
const lang = document.documentElement.lang === "en" ? "en" : "ro";
const topic = routeTopic(location.pathname);
const page = topic ? (
  <>
    <Article topic={topic} lang={lang} />
    <Footer lang={lang} t={(a, b) => (lang === "ro" ? a : b)} />
  </>
) : (
  <Product initial={lang} />
);
if (root.hasChildNodes()) hydrateRoot(root, page);
else createRoot(root).render(page);
