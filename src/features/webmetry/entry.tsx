import { hydrateRoot, createRoot } from "react-dom/client";
import { Product } from "./Product";
import "./style.css";
const root = document.getElementById("root")!;
const product = (
  <Product initial={document.documentElement.lang === "en" ? "en" : "ro"} />
);
if (root.hasChildNodes()) hydrateRoot(root, product);
else createRoot(root).render(product);
