import { describe, expect, it } from "vitest";
import { DEFAULT_DISPLAY_CURRENCY } from "@/hooks/useCurrency";
import { getService } from "@/data/services";
import {
  DEFAULT_WEBSITE_ESTIMATOR_SELECTION,
  WEBSITE_BASE_PRICE_EUR,
  WEBSITE_BASE_PRICE_RON,
  calculateWebsiteEstimate,
  fixedWebsiteEur,
} from "@/data/websiteEstimator";
import { categoryByKey } from "@/data/subscriptionPlans";

describe("website pricing and estimator", () => {
  it("starts with RON and keeps a fixed rounded EUR counterpart", () => {
    const website = getService("premium-website");

    expect(DEFAULT_DISPLAY_CURRENCY).toBe("RON");
    expect(website.priceRon).toBe(1450);
    expect(website.priceEur).toBe(280);
    expect(WEBSITE_BASE_PRICE_RON).toBe(1450);
    expect(WEBSITE_BASE_PRICE_EUR).toBe(280);
    expect(fixedWebsiteEur(1450)).toBe(280);
  });

  it("uses the 1,450 RON package as the minimum estimate", () => {
    expect(calculateWebsiteEstimate(DEFAULT_WEBSITE_ESTIMATOR_SELECTION)).toEqual({
      lowRon: 1450,
      highRon: 1580,
      subtotalRon: 1450,
      discountRon: 0,
      daysMin: 3,
      daysMax: 5,
      profile: "essential",
    });
  });

  it("raises budget, delivery and recommendation from the selected scope", () => {
    const result = calculateWebsiteEstimate({
      pages: "extended",
      content: "complete",
      addons: ["bilingual", "booking", "catalog", "motion", "integrations"],
    });

    expect(result.lowRon).toBe(4_450);
    expect(result.highRon).toBe(5_070);
    expect(result.daysMin).toBe(16);
    expect(result.daysMax).toBe(18);
    expect(result.profile).toBe("signature");
  });

  it("prices custom email accounts and stacks the two 10% discounts", () => {
    const result = calculateWebsiteEstimate({
      pages: "compact",
      content: "ready",
      addons: ["bilingual"],
      emailAccounts: 4,
      discounts: ["avyron-credit", "nonprofit"],
    });

    expect(result.subtotalRon).toBe(1_750);
    expect(result.discountRon).toBe(350);
    expect(result.lowRon).toBe(1_400);
  });

  it("uses the requested 50, 100 and 200 RON website maintenance tiers", () => {
    const sitePlans = categoryByKey("site");
    expect(sitePlans?.plans.map((plan) => plan.priceCents)).toEqual([5_000, 10_000, 20_000]);
    expect(sitePlans?.plans[1]?.recommended).toBe(true);
    for (const plan of sitePlans?.plans ?? []) {
      expect(plan.copy.ro.features.join(" ")).toMatch(/Hosting.*mentenanță/i);
    }
  });
});
