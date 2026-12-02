import { z } from "zod";
export const chapterTitle = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^\r\n]+$/);
const place = z.string().trim().min(1).max(120);
export const chapterRequest = z
  .object({
    lang: z.enum(["ro", "en"]),
    consent: z.literal(true),
    includeNotes: z.boolean(),
    stops: z
      .array(
        z
          .object({
            date: z.iso.date(),
            place,
            note: z.string().max(300).optional(),
          })
          .strict(),
      )
      .min(2)
      .max(12),
  })
  .strict()
  .refine((v) => v.includeNotes || v.stops.every((s) => s.note === undefined));
export type ChapterInput = z.infer<typeof chapterRequest>;
export function parseChapters(value: unknown, count: number) {
  const result = z
    .object({
      chapters: z
        .array(
          z
            .object({
              start: z.number().int().min(1).max(count),
              title: chapterTitle,
            })
            .strict(),
        )
        .min(1)
        .max(Math.min(6, count)),
    })
    .strict()
    .parse(value);
  if (
    result.chapters[0].start !== 1 ||
    result.chapters.some((c, i, a) => i > 0 && c.start <= a[i - 1].start)
  )
    throw Error("Invalid chapter boundaries");
  return result.chapters;
}
