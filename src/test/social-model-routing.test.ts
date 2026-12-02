// @vitest-environment node
import { describe, expect, it } from "vitest";
import { routeKeyForSocialJob } from "../../cloudflare/workers/api/src/socialModelRouting";

describe("social remote model routing", () => {
  it("reserves the stronger editorial route for articles and reels", () => {
    expect(routeKeyForSocialJob("weekly_article")).toBe("premium_editorial");
    expect(routeKeyForSocialJob("reel")).toBe("premium_editorial");
  });

  it("uses the efficient copy route for daily social work", () => {
    expect(routeKeyForSocialJob("daily_post")).toBe("routine_copy");
    expect(routeKeyForSocialJob("daily_image")).toBe("routine_copy");
    expect(routeKeyForSocialJob("story")).toBe("routine_copy");
    expect(routeKeyForSocialJob("engagement_review")).toBe("routine_copy");
  });
});

it("selects the first executable text route for the project", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { resolveSocialModelRoute } = await import("../../cloudflare/workers/api/src/socialModelRouting");
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`CREATE TABLE ai_social_model_routes(project_id,route_key,provider,model_id,max_output_tokens,daily_unit_limit,
      execution_mode,billing_mode,status,storage_policy,priority,modality)`);
    const insert = db.prepare("INSERT INTO ai_social_model_routes VALUES (?,'routine_copy','cloudflare_workers_ai',?,?,?,'remote_api','free_only','available','metadata_only',?,?)");
    insert.run("other","@cf/other",256,200,1,"text");
    insert.run("a","@cf/image",256,200,1,"image");
    insert.run("a","@cf/exhausted-policy",256,0,2,"text");
    insert.run("a","@cf/text",256,200,3,"text");
    const binding = {prepare:(sql:string)=>({bind:(...args:string[])=>({first:async()=>db.prepare(sql).get(...args) ?? null})})} as unknown as D1Database;
    expect((await resolveSocialModelRoute(binding,"a","daily_post"))?.model_id).toBe("@cf/text");
    db.exec("DELETE FROM ai_social_model_routes WHERE model_id='@cf/text'");
    expect(await resolveSocialModelRoute(binding,"a","daily_post")).toBeNull();
  } finally { db.close(); }
});
