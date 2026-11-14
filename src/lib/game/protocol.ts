import { z } from "zod";
import { Gloss, Span } from "./content";

/**
 * Messages on the private channel `room:<roomId>`.
 *
 *   Sensei → Seito   event "view"    { seq, view }   what Seito's screen shows
 *   Seito  → Sensei  event "action"  GuestAction     what Seito did
 *
 * Seito's UI is a pure function of the latest GuestView.
 * A GuestView never contains anything Seito shouldn't see yet.
 */

export const CHANNEL = (roomId: string) => `room:${roomId}`;
export const EVENT = { view: "view", action: "action" } as const;

const Round = z.number().int().min(1);

export const Outcome = z.enum(["correct", "missed", "mistake", "left_out"]);

/** Why an item is up for review. The UI turns this into text (src/lib/copy/ja.ts). */
export const ReviewItem = z.object({
  word: z.string(),
  reading: z.string(),
  meaning: z.string(),
  reason: z.enum(["chose", "missed", "mistake"]),
  chosen: z.string().optional(), // Game 1: the word Seito picked instead
});

export const Recap = z.object({
  games: z.array(z.object({ game: z.union([z.literal(1), z.literal(2), z.literal(3)]), rounds: z.number().int() })),
  review: z.array(ReviewItem),
});

// ── What Seito sees ────────────────────────────────────────────

export const GuestView = z.discriminatedUnion("kind", [
  // Connected, Sensei is choosing a game
  z.object({ kind: z.literal("lobby") }),

  // Game 1: option texts only, no spans, no gloss, no answer
  z.object({ kind: z.literal("g1.choose"), round: Round, options: z.array(z.string()).length(3) }),
  z.object({
    kind: z.literal("g1.result"),
    round: Round,
    options: z.array(z.object({ text: z.string(), changed: Span, gloss: Gloss })).length(3),
    selected: z.number().int().min(0).max(2),
    correct: z.number().int().min(0).max(2),
  }),

  // Game 2: waiting, then only the chosen pair (no example sentence)
  z.object({ kind: z.literal("g2.waiting"), round: Round }),
  z.object({
    kind: z.literal("g2.speak"),
    round: Round,
    attempt: z.number().int().min(1),
    grammar: z.object({ pattern: z.string() }),
    word: z.object({ text: z.string(), reading: z.string() }),
  }),

  // Game 3: choices only; the question appears in the result
  z.object({ kind: z.literal("g3.choose"), round: Round, choices: z.array(z.string()).min(3).max(6) }),
  z.object({
    kind: z.literal("g3.result"),
    round: Round,
    prompt: z.string(),
    promptEn: z.string(),
    items: z.array(
      z.object({ text: z.string(), reading: z.string(), meaning: z.string(), outcome: Outcome }),
    ).min(3).max(6),
  }),

  z.object({ kind: z.literal("ended"), recap: Recap }),
]);

/** seq increases with every view; Seito ignores anything older than what it has. */
export const ViewMessage = z.object({ seq: z.number().int().nonnegative(), view: GuestView });

// ── What Seito can do ──────────────────────────────────────────

export const GuestAction = z.discriminatedUnion("type", [
  // Sent on connect and rejoin; Sensei answers with the current view
  z.object({ type: z.literal("hello") }),
  z.object({ type: z.literal("g1.submit"), round: Round, viewSeq: z.number().int().nonnegative(), choice: z.number().int().min(0).max(2) }),
  z.object({
    type: z.literal("g3.submit"),
    round: Round,
    viewSeq: z.number().int().nonnegative(),
    choices: z.array(z.number().int().min(0).max(5)).min(1).max(6),
  }),
]);

export type Outcome = z.infer<typeof Outcome>;
export type ReviewItem = z.infer<typeof ReviewItem>;
export type Recap = z.infer<typeof Recap>;
export type GuestView = z.infer<typeof GuestView>;
export type ViewMessage = z.infer<typeof ViewMessage>;
export type GuestAction = z.infer<typeof GuestAction>;
