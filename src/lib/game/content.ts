import { z } from "zod";

/**
 * Shapes of rounds.payload, one per game.
 * Validate every generated or imported round with these before insert.
 * These contain answer keys: they live on Sensei's phone only.
 */

/** [start, end) character offsets of the part of an option that differs */
export const Span = z.tuple([z.number().int().nonnegative(), z.number().int().positive()]);

export const Gloss = z.object({
  word: z.string(),    // 遅れる
  reading: z.string(), // おくれる
  meaning: z.string(), // to be late
});

// ── Game 1 · Hear it, pick the kanji ───────────────────────────

export const G1Payload = z
  .object({
    sentence: z.string(), // what Sensei reads aloud
    options: z
      .array(z.object({ text: z.string(), changed: Span, gloss: Gloss }))
      .length(3),
    correctIndex: z.number().int().min(0).max(2),
  })
  .refine((p) => p.options[p.correctIndex]?.text === p.sentence, {
    message: "The correct option must match the spoken sentence exactly",
  })
  .refine(
    (p) => {
      // Everything outside the changed span must be identical across options.
      const outside = p.options.map(
        (o) => o.text.slice(0, o.changed[0]) + "|" + o.text.slice(o.changed[1]),
      );
      return outside.every((s) => s === outside[0]);
    },
    { message: "Options may differ only inside their changed span" },
  );

// ── Game 2 · Make a sentence ───────────────────────────────────

export const G2Payload = z.object({
  grammar: z
    .array(z.object({ id: z.string().uuid(), pattern: z.string(), meaning: z.string() }))
    .length(3),
  vocab: z
    .array(
      z.object({
        id: z.string().uuid(),
        word: z.string(),
        reading: z.string(),
        meaning: z.string(),
      }),
    )
    .length(3),
  /** Key "grammarId:vocabId", one example per combination. Shown to Sensei only. */
  examples: z.record(z.string(), z.string()),
}).superRefine((p, context) => {
  if (new Set(p.grammar.map((g) => g.id)).size !== 3 || new Set(p.vocab.map((v) => v.id)).size !== 3) {
    context.addIssue({ code: "custom", message: "Game 2 candidate IDs must be distinct" });
  }
  const pairs = p.grammar.flatMap((g) => p.vocab.map((v) => `${g.id}:${v.id}`));
  if (Object.keys(p.examples).length !== 9 || pairs.some((key) => !p.examples[key]?.trim())) {
    context.addIssue({ code: "custom", message: "Game 2 requires all nine nonempty example combinations" });
  }
});

// ── Game 3 · Hear it, pick all that fit ────────────────────────

export const G3Payload = z
  .object({
    prompt: z.string(),   // 動物を全部選んでください。
    promptEn: z.string(), // Choose all the animals.
    choices: z
      .array(
        z.object({
          text: z.string(),
          reading: z.string(),
          meaning: z.string(),
          correct: z.boolean(),
        }),
      )
      .min(3)
      .max(6),
  })
  .refine((p) => p.choices.some((c) => c.correct), {
    message: "At least one choice must be correct",
  });

// ── A round row as the app reads it ────────────────────────────

export const RoundRow = z.discriminatedUnion("game", [
  z.object({ id: z.string().uuid(), game: z.literal(1), payload: G1Payload }),
  z.object({ id: z.string().uuid(), game: z.literal(2), payload: G2Payload }),
  z.object({ id: z.string().uuid(), game: z.literal(3), payload: G3Payload }),
]);

export type Gloss = z.infer<typeof Gloss>;
export type G1Payload = z.infer<typeof G1Payload>;
export type G2Payload = z.infer<typeof G2Payload>;
export type G3Payload = z.infer<typeof G3Payload>;
export type RoundRow = z.infer<typeof RoundRow>;
