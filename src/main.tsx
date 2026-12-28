import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Apply theme as early as possible to avoid FOUC
(() => {
  try {
    const saved = localStorage.getItem("theme") || "system";
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    const resolved =
      saved === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : saved;
    root.classList.add(resolved);

    if (saved === "system" && window.matchMedia) {
      window
        .matchMedia("(prefers-color-scheme: dark)")
        .addEventListener("change", (e) => {
          if ((localStorage.getItem("theme") || "system") !== "system") return;
          root.classList.remove("light", "dark");
          root.classList.add(e.matches ? "dark" : "light");
        });
    }
  } catch {
    // Theme initialization is best effort when storage is unavailable.
  }
})();

const container = document.getElementById("root")!;
const root = createRoot(container);
// Keep the initial document visible while route code downloads. A failed
// import falls back to the router's existing chunk recovery and error boundary.
const fallback = () => root.render(<App />);
const initialRoute = container.querySelector<HTMLElement>("[data-initial-route]")?.dataset.initialRoute;
if (initialRoute === "ServicePage") {
  import("./pages/services/ServicePage").then(
    ({ default: ServiceDetail }) => root.render(<App ServiceDetail={ServiceDetail} />), fallback,
  );
} else if (initialRoute === "GrowthServicePage") {
  import("./pages/services/GrowthServicePage").then(
    ({ default: GrowthService }) => root.render(<App GrowthService={GrowthService} />), fallback,
  );
} else if (initialRoute === "ProduseApp") {
  // Loading the shell alone would replace the visible catalogue by a second fallback.
  Promise.all([import("./features/produse/ProduseApp"), import("./features/produse/pages/Home")]).then(
    ([{ default: Products }, { default: Home }]) => {
      const Catalogue = () => <Products Home={Home} />;
      root.render(<App ProduseApp={Catalogue} />);
    }, fallback,
  );
} else if (initialRoute === "InternationalHome") {
  import("./features/produse/pages/InternationalHome").then(
    ({ default: InternationalHome }) => root.render(<App InternationalProductsHome={InternationalHome} />), fallback,
  );
} else if (container.querySelector("main[data-studio-section]")) {
  // Keep the prerendered configurator on screen while its route module downloads.
  import("./features/avyStudio/Studio").then(
    ({default: Studio}) => root.render(<App AvyStudio={Studio} />),
    fallback,
  );
} else if (container.querySelector("main[data-tool-directory]")) {
  // Leave the contents of the public directory visible while the controls load.
  import("./features/tools/ToolHub").then(
    ({default: ToolDirectory}) => root.render(<App ToolDirectory={ToolDirectory} />),
    fallback,
  );
} else if (container.querySelector("main[data-website-subscription]")) {
  // Retain the offer and its deep-linked form until the interactive route is ready.
  import("./features/websiteSubscriptions/WebsiteSubscriptionPage").then(
    ({default: WebsiteSubscriptionOffer}) => root.render(<App WebsiteSubscriptionOffer={WebsiteSubscriptionOffer} />),
    fallback,
  );
} else {
  fallback();
}
