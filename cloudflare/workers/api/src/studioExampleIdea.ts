import { Hono } from "hono";
import { z } from "zod";
import { studioDirections } from "../../../../src/shared/studioCreativeDirection";
import { publicStudioCategories } from "../../../../src/features/avyStudio/registry";
import { decodedGeneratedImage } from "./skillImages";
import {
  studioIdeaLimits,
  studioImageLimits,
} from "../../../../src/shared/studioIdeaLimits";
import { checkRateLimit } from "./antispam";
import { runAiCore } from "./aiCore";
import { planFor } from "./produseShop";
import { readJsonBodyUpTo } from "./requestBody";
import type { AppBindings } from "./types";

export const studioIdeaRouter = new Hono<AppBindings>();
const inputSchema = z
  .object({
    service: z.string().max(80),
    lang: z.enum(["ro", "en"]),
    direction: z.string().max(24).optional(),
    backgroundPrompt: z.string().trim().min(3).max(200).optional(),
    format: z.enum(["text", "image"]).default("text"),
  })
  .strict();
studioIdeaRouter.post("/api/studio/example-idea", async (c) => {
  c.header("Cache-Control", "private, no-store");
  const owner = c.get("userId");
  if (!owner) return c.json({ error: { code: "unauthorized" } }, 401);
  const body = await readJsonBodyUpTo(c.req.raw, 1536);
  const parsed = inputSchema.safeParse(body.ok ? body.value : null);
  if (!parsed.success)
    return c.json({ error: { code: "invalid_example" } }, 400);
  const { lang, service } = parsed.data;
  const backgroundPrompt = parsed.data.backgroundPrompt;
  if (backgroundPrompt && (service !== "carte-de-vizita" || parsed.data.format !== "image"))
    return c.json({ error: { code: "invalid_background" } }, 400);
  const category = publicStudioCategories.find((row) => row.id === service);
  if (!category) return c.json({ error: { code: "unknown_service" } }, 400);
  const choices = Object.entries(studioDirections[category.division]);
  const focus = parsed.data.direction === undefined ? choices[0] : choices.find(([key]) => key === parsed.data.direction);
  if (!focus) return c.json({ error: { code: "invalid_direction" } }, 400);
  const account = await c.env.DB.prepare(
    "SELECT 1 FROM users WHERE id=? AND email_verified=1 AND disabled_at IS NULL",
  )
    .bind(owner)
    .first();
  if (!account)
    return c.json({ error: { code: "verified_account_required" } }, 403);
  if (!c.env.AI) return c.json({ error: { code: "unavailable" } }, 503);
  const { plan } = await planFor(c.env.DB, owner, Date.now());
  const visual = parsed.data.format === "image";
  const limit = visual ? studioImageLimits[plan] : studioIdeaLimits[plan];
  if (!limit) return c.json({ error: { code: "image_plan_required" } }, 402);
  const namespace = visual ? "studio-image" : "studio-idea";
  const rate = await checkRateLimit(c.env.DB, [
    { key: namespace + ":user:" + owner, limit, windowSec: 86400 },
    { key: namespace + ":global", limit: visual ? 12 : 48, windowSec: 86400 },
  ]);
  if (!rate.ok) {
    c.header("Retry-After", String(rate.retryAfter ?? 60));
    return c.json({ error: { code: "rate_limited" }, limit }, 429);
  }
  const prompt =
    "Help the user configure their own project for " +
    category[lang] +
    " in " +
    (lang === "ro" ? "Romanian" : "English") +
    ". Focus on " + focus[1][1] + ". Address the user directly with two practical steps. Do not invent a client, sample project or project data. Use plain text. Omit URLs, contact details, prices and medical advice.";
  try {
    if (visual) {
      const description = backgroundPrompt
        ? "Generate edge-to-edge background artwork for a printed business card. Visual brief: " + backgroundPrompt +
          ". Keep the centre uncluttered for contact details. No typography, letters, logos, QR codes, card mockups or borders."
        : "Cinematic editorial product photograph illustrating " +
        category.en + ", with emphasis on " + focus[1][1] +
        ". Focus on one tangible design object, realistic materials, side lighting. No people, personal details, legible text, logos, barcodes or watermarks.";
      const form = new FormData();
      form.set("prompt", description);
      form.set("width", "512");
      form.set("height", "512");
      const multipart = new Response(form);
      const run = await runAiCore({
        env: c.env,
        agentSlug: "avy",
        role: "image",
        operation: "studio_visual_example",
        priority: "user",
        freeOnly: true,
        imageDimensions: { width: 512, height: 512 },
        idempotencyKey: "studio-image:" + crypto.randomUUID(),
        promptCharacters: description.length,
        input: {
          multipart: {
            body: multipart.body,
            contentType: multipart.headers.get("content-type"),
          },
        },
      });
      const encoded = z
        .object({ image: z.string().max(2_000_000) })
        .parse(run.output);
      const image = decodedGeneratedImage(encoded);
      if (image.width !== 512 || image.height !== 512)
        throw new Error("invalid_image_size");
      return c.json({
        image: "data:" + image.mime + ";base64," + encoded.image,
        limit,
      });
    }
    const run = await runAiCore({
      env: c.env,
      agentSlug: "avy",
      operation: "studio_service_example",
      priority: "user",
      freeOnly: true,
      requestedMaxTokens: 160,
      promptCharacters: prompt.length,
      idempotencyKey: "studio-example:" + crypto.randomUUID(),
      input: { messages: [{ role: "user", content: prompt }] },
    });
    const result = z
      .object({ response: z.string().trim().min(12).max(900) })
      .parse(run.output);
    if (
      /https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|<[^>]+>/i.test(
        result.response,
      )
    )
      throw new Error("invalid_example");
    return c.json({ idea: result.response, limit });
  } catch {
    return c.json({ error: { code: "example_unavailable" } }, 503);
  }
});
