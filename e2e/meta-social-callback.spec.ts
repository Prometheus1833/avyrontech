import { expect, test } from "@playwright/test";
import { staffFixture } from "./staff-fixtures";

test("the protected project consumes the Meta callback once after session restoration", async ({
  page,
}) => {
  await staffFixture(page);
  let releaseSession!: () => void;
  const gate = new Promise<void>((resolve) => {
    releaseSession = resolve;
  });
  await page.route("**/api/auth/refresh", async (route) => {
    await gate;
    await route.fallback();
  });
  const calls: unknown[] = [];
  const connection = {
    configured: true,
    canConnect: true,
    channels: [
      {
        channel: "facebook",
        accountId: "123",
        label: "AVYRON test",
        verifiedAt: 1,
        ready: true,
      },
      {
        channel: "instagram",
        accountId: null,
        label: null,
        verifiedAt: null,
        ready: false,
      },
    ],
  };
  await page.route("**/api/ai-projects/avyron-web", (route) =>
    route.fulfill({
      json: {
        project: {
          id: "aip_avyron_web",
          slug: "avyron-web",
          name: "AVYRON test",
          primary_objective: "visibility",
          status: "active",
        },
        content: [],
        channels: [],
        socialTools: [],
        permission: {
          role: "platform_owner",
          canConnect: true,
          canManage: true,
        },
      },
    }),
  );
  await page.route(
    "**/api/ai-projects/aip_avyron_web/social-manager/meta-connection",
    (route) => route.fulfill({ json: connection }),
  );
  await page.route(
    "**/api/ai-projects/aip_avyron_web/social-manager/meta-connection/complete",
    (route) => {
      expect(route.request().headers().authorization).toBe(
        "Bearer synthetic-local",
      );
      calls.push(route.request().postDataJSON());
      return route.fulfill({ json: connection });
    },
  );
  const refreshing = page.waitForRequest("**/api/auth/refresh");
  await page.goto(
    "/intern/ai-projects/avyron-web?code=fixture-code&state=fixture-state&error_description=",
    { waitUntil: "commit" },
  );
  await refreshing;
  expect(calls).toHaveLength(0);
  releaseSession();
  await expect(page).toHaveURL(
    /\/intern\/ai-projects\/avyron-web\?section=channels$/,
  );
  await expect(
    page.getByText("Conexiune verificată pentru publicare"),
  ).toBeVisible();
  await expect(page.getByText("Publicare indisponibilă")).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Conexiune verificată pentru publicare"),
  ).toBeVisible();
  expect(calls).toEqual([{ code: "fixture-code", state: "fixture-state" }]);
});
