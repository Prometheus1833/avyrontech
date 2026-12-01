import FreeExports from "@/features/avyStudio/FreeExports";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { LanguageProvider } from "@/i18n/LanguageContext";
import Studio from "@/features/avyStudio/Studio";
import {
  categoryPaths,
  divisionPaths,
  studioCategories,
} from "@/features/avyStudio/registry";
import { studioDivisions } from "@/features/avyStudio/catalogCopy";

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({user:null,isStaff:false}) }));
vi.mock("@/components/site/Nav", () => ({ default: () => null }));
vi.mock("@/components/site/Footer", () => ({ default: () => null }));
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function open(path: string) {
  window.history.replaceState(null, "", path);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <LanguageProvider>
        <FreeExports><Studio /></FreeExports>
      </LanguageProvider>
    </MemoryRouter>,
  );
}
describe("AVY Studio public catalogue", () => {
  it.each(["ro", "en"] as const)(
    "shows all four divisions on one %s page",
    (lang) => {
      open(lang === "ro" ? "/studio" : "/en/studio");
      const main = within(screen.getByRole("main"));
      expect(main.getAllByRole("article")).toHaveLength(4);
      const links = new Map(
        main
          .getAllByRole("link")
          .map((link) => [link.textContent?.trim(), link.getAttribute("href")]),
      );
      expect(main.getByRole("heading", { level: 1, name: "AVY Studio" })).toBeVisible();
      expect(main.getByRole("heading", { level: 2, name: lang === "ro" ? "Design și identitate vizuală" : "Design and visual identity" })).toBeVisible();
      const hero = within(main.getByRole("heading", { level: 1 }).closest("header")!);
      expect(hero.getByRole("link", { name: lang === "ro" ? "Calculează costurile" : "Calculate costs" })).toHaveAttribute(
        "href", categoryPaths(studioCategories.find(c => c.id === "calculator-costuri")!)[lang],
      );
      expect(document.head.querySelector('meta[property="og:image"]')).toHaveAttribute(
        "content", "https://avyron.ro/images/avy-studio/atelier-social.jpg",
      );
      for (const card of main.getAllByRole("article")) {
        const links = within(card).getAllByRole("link");
        const division = studioDivisions[lang].find(d => card.querySelector("h2")?.textContent === d.name)!;
        const categories = studioCategories.filter(c => c.division === division.id);
        const featured = links.filter(link => categories.some(c => categoryPaths(c)[lang] === link.getAttribute("href")));
        expect(featured).toHaveLength(3);
      }
      for (const division of studioDivisions[lang]) {
        expect(
          links.get(
            (lang === "ro" ? "Explorează " : "Explore ") + division.name,
          ),
        ).toBe(divisionPaths(division.id)[lang]);
      }
      for (const category of studioCategories) {
        expect(links.get(category[lang])).toBe(categoryPaths(category)[lang]);
      }
    },
  );
  it("finds Romanian categories without diacritics and resets an empty result", () => {
    open("/studio");
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "locuintei" },
    });
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    fireEvent.change(screen.getByRole("combobox",{name:"Tip de instrument"}),{target:{value:"sample"}});
    expect(screen.queryAllByRole("listitem")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Resetează filtrele" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(29);
  });
  it.each([["print", "print"], ["smart", "smart"], ["unknown", "print"]])(
    "opens the shared business-card brief with the selected %s format",
    (format, expected) => {
      open("/carte-de-vizita?format=" + format);
      expect(screen.getByLabelText("Formatul cardului")).toHaveValue(expected);
      expect(document.head.querySelector('link[rel="canonical"]')).toHaveAttribute("href", "https://avyron.ro/carte-de-vizita");
    },
  );
  it("requires an account before downloading a completed brief", async () => {
    open("/pasaport-locuinta");
    const create = vi.fn(() => "blob:brief");
    vi.stubGlobal(
      "URL",
      Object.assign(class extends URL {}, {
        createObjectURL: create,
        revokeObjectURL: vi.fn(),
      }),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    fireEvent.change(screen.getByLabelText("Spațiu sau instalație"), {
      target: { value: "Centrală" },
    });
    fireEvent.change(screen.getByLabelText("Lucrări și garanții"), {
      target: { value: "Revizie anuală" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Descarcă fișa/ }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("Export gratuit cu un cont AVYRON");
    expect(create).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
  });
});
