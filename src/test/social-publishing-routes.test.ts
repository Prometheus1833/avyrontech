import { describe, expect, it, vi } from "vitest";
import {
  metricoolHandoff,
  publishingRoutes,
} from "../../cloudflare/workers/api/src/socialPublishingRoutes";
import { socialOperator } from "../../scripts/social-editorial-operator.mjs";
import type { Env } from "../../cloudflare/workers/api/src/types";

describe("AVYRON agent publishing routes", () => {
  it("reserves the Free handoff for eligible unintegrated social networks", () => {
    const { channels, metricool } = publishingRoutes([
      {
        provider: "threads",
        purpose: "publishing",
        connection_status: "paused",
        account_label: "AVYRON",
      },
    ]);
    expect(
      channels
        .filter((row) => row.route === "metricool_free_handoff")
        .map((row) => row.channel),
    ).toEqual(["tiktok"]);
    expect(
      channels
        .filter((row) => row.route === "meta_api")
        .map((row) => row.channel),
    ).toEqual(["facebook", "instagram"]);
    expect(channels.find((row) => row.channel === "threads")?.route).toBe(
      "existing_connection",
    );
    expect(metricool).toEqual({ monthlyLimit: 20, remaining: null });
  });

  it("requires a matching platform variant and reconciles ambiguous attempts before handoff", async () => {
    const first = vi.fn();
    const env = {
      DB: { prepare: () => ({ bind: () => ({ first }) }) },
    } as unknown as Pick<Env, "DB">;
    const variant = {
      channel: "threads",
      account: "@avy",
      placement: "feed",
      caption: "Exact caption",
    };
    const run = (metadata: unknown) => {
      first
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          source_metadata_json: JSON.stringify(metadata),
        });
      return metricoolHandoff(
        env,
        "aip_avyron_web",
        "content",
        5,
        "threads",
        "@avy",
        "feed",
      );
    };
    expect(await run({ variants: [{ ...variant, account: "other" }] })).toEqual(
      { error: "exact_platform_variant_required" },
    );
    expect(
      await run({
        variants: [variant],
        placements: [{ ...variant, status: "published_verified" }],
      }),
    ).toEqual({ error: "placement_requires_reconciliation" });
    expect(await run({ variants: [variant] })).toMatchObject({
      state: "awaiting_provider_preflight",
      caption: variant.caption,
    });
  });

  it("cannot hand Meta placements to Metricool even with a valid editorial session", async () => {
    const fetcher = vi.fn();
    await expect(
      socialOperator(
        {
          command: "metricool-handoff",
          token: "test",
          id: "approved",
          revision: 5,
          channel: "facebook",
          account: "AVYRON",
          placement: "feed",
        },
        fetcher,
      ),
    ).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
  });
});
