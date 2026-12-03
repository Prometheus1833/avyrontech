import { LIBRARY_SECTIONS } from "../src/data/bibliotecaCatalog";
import type { Page } from "@playwright/test";
export async function registerStudioSession(page:Page) {
  await page.route("**/api/library/catalog", route => route.fulfill({ json: LIBRARY_SECTIONS }));
  const user={id:"studio-reader",email:"reader@example.test",roles:["user"]};
  await page.route("**/api/auth/refresh",route=>route.fulfill({json:{user,access_token:"test-session",expires_in:900}}));
  await page.route("**/api/auth/me",route=>route.fulfill({json:{user,profile:{},roles:user.roles}}));
}
export async function confirmFile(page:Page) {
  await page.getByRole("dialog").getByRole("button",{name:/Descarcă fișierul|Download file|Am intrat în cont|I signed in/}).click();
}

export async function prepareStudioContact(page: Page) {
  await page.addInitScript(() => {
    window.turnstile = {
      render: (_element, options) => {
        expectAction(options.action);
        queueMicrotask(() => (options.callback as (value: string) => void)("playwright-quote"));
        return "quote-widget";
      },
      remove: () => undefined,
      reset: () => undefined,
    };
    function expectAction(action: unknown) {
      if (action !== "contact-demo") throw new Error("Unexpected test widget action");
    }
  });
}
