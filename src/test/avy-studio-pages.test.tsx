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
  publicStudioCategories,
  studioCategories,
} from "@/features/avyStudio/registry";
import { decide } from "@/worker/router";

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
      expect(main.getByRole("heading", { level: 1, name: "AVY Studio" })).toBeVisible();
      expect(main.getAllByRole("article")).toHaveLength(4);
      expect(main.getAllByRole("listitem")).toHaveLength(10);

      for (const toggle of main.getAllByRole("button", { expanded: false })) fireEvent.click(toggle);
      expect(main.getAllByRole("listitem")).toHaveLength(17);
      const links = new Set(main.getAllByRole("link").map(link => link.getAttribute("href")));
      for (const category of studioCategories) {
        expect(links.has(categoryPaths(category)[lang])).toBe(publicStudioCategories.some(item => item.id === category.id));
      }
      expect(links.has("#studio-categories")).toBe(true);
    },
  );
  it("retires division URLs and removes development services from routable pages", () => {
    expect(decide(new URL("https://avyron.ro/studio/business?utm_source=old"))).toEqual({ kind: "redirect", status: 301, location: "/studio?utm_source=old" });
    expect(decide(new URL("https://avyron.ro/en/studio/memories"))).toEqual({ kind: "redirect", status: 301, location: "/en/studio" });
    for (const category of studioCategories.filter(category => !publicStudioCategories.some(item => item.id === category.id))) {
      for (const path of Object.values(categoryPaths(category))) expect(decide(new URL("https://avyron.ro" + path))).toEqual({ kind: "static", file: "/404.html", status: 404, noindex: true });
    }
  });
  it("opens and closes the services within the selected division", () => {
    open("/studio");
    const brand = within(screen.getByRole("article", { name: "Design și identitate vizuală" }));
    const packaging = "Studio Ambalaje & Etichete";
    expect(brand.queryByRole("link", { name: packaging })).not.toBeInTheDocument();
    fireEvent.click(brand.getByRole("button", { expanded: false }));
    expect(brand.getByRole("link", { name: packaging })).toBeVisible();
    fireEvent.click(brand.getByRole("button", { expanded: true }));
    expect(brand.queryByRole("link", { name: packaging })).not.toBeInTheDocument();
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
