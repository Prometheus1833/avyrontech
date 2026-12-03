// @vitest-environment node
import { expect, it, vi } from "vitest";
import { guestDigitalRouter } from "../../cloudflare/workers/api/src/guestDigital";
import { studioInDevelopment } from "@/features/avyStudio/registry";

it("keeps all development services out of new direct and assisted purchases", async () => {
  const prepare = vi.fn(() => { throw Error("Hidden items must not query commercial offers"); });
  const env = {
    DB: { prepare },
    GUEST_DIGITAL_SALES_ENABLED: "true",
    GUEST_DELIVERY_SECRET: "x".repeat(32),
    STRIPE_SECRET_KEY: "fixture",
    STRIPE_WEBHOOK_SECRET: "fixture",
    STRIPE_ACCOUNT_ID: "fixture",
    RESEND_API_KEY: "fixture",
  };
  for (const id of studioInDevelopment) {
    for (const key of [id, "service-studio-assisted-" + id]) {
      const response = await guestDigitalRouter.request("/api/public/digital/offers/" + key, {}, env);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({offer: null});
    }
  }
  expect(prepare).not.toHaveBeenCalled();
});
