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
if (container.querySelector("main[data-studio-section]")) {
  // Keep the prerendered configurator on screen while its route module downloads.
  import("./features/avyStudio/Studio").then(
    ({default: Studio}) => root.render(<App AvyStudio={Studio} />),
    () => root.render(<App />),
  );
} else if (container.querySelector("main[data-tool-directory]")) {
  // Leave the contents of the public directory visible while the controls load.
  import("./features/tools/ToolHub").then(
    ({default: ToolDirectory}) => root.render(<App ToolDirectory={ToolDirectory} />),
    () => root.render(<App />),
  );
} else if (container.querySelector("main[data-website-subscription]")) {
  // Retain the offer and its deep-linked form until the interactive route is ready.
  import("./features/websiteSubscriptions/WebsiteSubscriptionPage").then(
    ({default: WebsiteSubscriptionOffer}) => root.render(<App WebsiteSubscriptionOffer={WebsiteSubscriptionOffer} />),
    () => root.render(<App />),
  );
} else {
  root.render(<App />);
}
