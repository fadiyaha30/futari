import type { G1Payload, G2Payload, G3Payload } from "./content";
import type { GuestAction, GuestView, Outcome, Recap, ReviewItem } from "./protocol";

/**
 * Sensei's phone is the host. HostState holds everything, answer keys
 * included, and is saved to room_snapshots for rejoin.
 * toGuestView() is the ONLY way data reaches Seito.
 */

export type GameNo = 1 | 2 | 3;

export type LogEntry = { game: GameNo; review: ReviewItem[] };

/**
 * round:  1-based round number within the current game (0 in lobby)
 * log:    finished rounds, for the end-of-session recap
 * played: ordered round history; repeated IDs mark later continuous-play cycles
 */
type Base = { round: number; log: LogEntry[]; played: string[] };

export type HostState = Base &
  (
    | { stage: "lobby" }
    | { stage: "g1.choose"; roundId: string; data: G1Payload }
    | { stage: "g1.result"; roundId: string; data: G1Payload; choice: number }
    | { stage: "g2.choosing"; roundId: string; data: G2Payload; grammarId?: string; vocabId?: string }
    | { stage: "g2.speak"; roundId: string; data: G2Payload; grammarId: string; vocabId: string; attempt: number }
    | { stage: "g3.choose"; roundId: string; data: G3Payload }
    | { stage: "g3.result"; roundId: string; data: G3Payload; choices: number[] }
    | { stage: "ended" }
  );

// ── Projection: host state → what Seito may see ────────────────

export function toGuestView(s: HostState): GuestView {
  switch (s.stage) {
    case "lobby":
      return { kind: "lobby" };

    case "g1.choose":
      return { kind: "g1.choose", round: s.round, options: s.data.options.map((o) => o.text) };

    case "g1.result":
      return {
        kind: "g1.result",
        round: s.round,
        options: s.data.options,
        selected: s.choice,
        correct: s.data.correctIndex,
      };

    case "g2.choosing":
      return { kind: "g2.waiting", round: s.round };

    case "g2.speak": {
      const g = s.data.grammar.find((x) => x.id === s.grammarId)!;
      const v = s.data.vocab.find((x) => x.id === s.vocabId)!;
      return {
        kind: "g2.speak",
        round: s.round,
        attempt: s.attempt,
        grammar: { pattern: g.pattern },
        word: { text: v.word, reading: v.reading },
      };
    }

    case "g3.choose":
      return { kind: "g3.choose", round: s.round, choices: s.data.choices.map((c) => c.text) };

    case "g3.result":
      return {
        kind: "g3.result",
        round: s.round,
        prompt: s.data.prompt,
        promptEn: s.data.promptEn,
        items: gradeG3(s.data, s.choices).map((outcome, i) => ({
          text: s.data.choices[i].text,
          reading: s.data.choices[i].reading,
          meaning: s.data.choices[i].meaning,
          outcome,
        })),
      };

    case "ended":
      return { kind: "ended", recap: buildRecap(s.log) };
  }
}

// ── Grading ────────────────────────────────────────────────────

/** Checks the whole selection: extra picks count as mistakes. */
export function gradeG3(data: G3Payload, selected: number[]): Outcome[] {
  const picked = new Set(selected);
  return data.choices.map((c, i) => {
    if (c.correct) return picked.has(i) ? "correct" : "missed";
    return picked.has(i) ? "mistake" : "left_out";
  });
}

// ── Seito's actions ────────────────────────────────────────────

/**
 * Applies a submit from Seito. Returns the next state, or null when the
 * action is stale or doesn't fit the current stage (ignore it).
 * "hello" doesn't change state: just resend toGuestView(state).
 */
export function applyGuestAction(s: HostState, a: GuestAction): HostState | null {
  if (a.type === "g1.submit" && s.stage === "g1.choose" && a.round === s.round) {
    if (!Number.isInteger(a.choice) || a.choice < 0 || a.choice >= s.data.options.length) return null;
    const review: ReviewItem[] =
      a.choice === s.data.correctIndex
        ? []
        : [{ ...s.data.options[s.data.correctIndex].gloss, reason: "chose", chosen: s.data.options[a.choice].gloss.word }];
    return { ...s, stage: "g1.result", choice: a.choice, log: logRound(s.log, 1, review) };
  }

  if (a.type === "g3.submit" && s.stage === "g3.choose" && a.round === s.round) {
    const choices = [...new Set(a.choices)].filter((i) => Number.isInteger(i) && i >= 0 && i < s.data.choices.length);
    if (!choices.length) return null;
    const outcomes = gradeG3(s.data, choices);
    const review: ReviewItem[] = s.data.choices.flatMap((c, i): ReviewItem[] =>
      outcomes[i] === "missed"
        ? [{ word: c.text, reading: c.reading, meaning: c.meaning, reason: "missed" }]
        : outcomes[i] === "mistake"
          ? [{ word: c.text, reading: c.reading, meaning: c.meaning, reason: "mistake" }]
          : [],
    );
    return { ...s, stage: "g3.result", choices, log: logRound(s.log, 3, review) };
  }

  return null;
}

// ── Recap ──────────────────────────────────────────────────────

function logRound(log: LogEntry[], game: GameNo, review: ReviewItem[]): LogEntry[] {
  return [...log, { game, review }];
}

/** Call when Sensei leaves a spoken Game 2 round (next, game switch, or end). */
export function logG2Round(s: HostState): LogEntry[] {
  return logRound(s.log, 2, []);
}

export function buildRecap(log: LogEntry[]): Recap {
  const counts = new Map<GameNo, number>();
  for (const e of log) counts.set(e.game, (counts.get(e.game) ?? 0) + 1);
  return {
    games: [...counts].map(([game, rounds]) => ({ game, rounds })),
    review: log.flatMap((e) => e.review),
  };
}
