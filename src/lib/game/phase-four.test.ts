import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { z } from "zod";
import samples from "../../../supabase/fixtures/phase4.json";
import { G2Payload, RoundRow } from "./content";
import { chooseRoundId } from "./selection";
import { applyGuestAction, toGuestView, type HostState } from "./host";
import { HostSession, HostSnapshot, transitionHost, type Commit } from "./session";
import { GuestAction, ViewMessage } from "./protocol";

const rows = z.array(RoundRow).parse(samples);
const g2 = rows.find((row) => row.game === 2)!;
const g3 = rows.find((row) => row.game === 3)!;
if (g2.game !== 2 || g3.game !== 3) throw new Error("Invalid fixture games");
const lobby: HostState = { stage: "lobby", round: 0, log: [], played: [] };
const pick = transitionHost(lobby, { type: "round", row: g2 })!;
const grammarId = g2.payload.grammar[0].id;
const vocabId = g2.payload.vocab[0].id;
const pickedGrammar = transitionHost(pick, { type: "g2.grammar", id: grammarId })!;
const pickedBoth = transitionHost(pickedGrammar, { type: "g2.vocab", id: vocabId })!;
const speaking = transitionHost(pickedBoth, { type: "g2.send" })!;

describe("continuous round selection", () => {
  it("covers each bank before repeating and avoids the immediate previous item", () => {
    const bank = ["a", "b", "c", "d", "e", "f"];
    const history: string[] = [];
    for (let i = 0; i < 120; i++) {
      const next = chooseRoundId(bank, history, () => (i % 7) / 7)!;
      if (history.length) expect(next).not.toBe(history.at(-1));
      history.push(next);
    }
    for (let i = 0; i < history.length; i += bank.length) expect(new Set(history.slice(i, i + bank.length)).size).toBe(bank.length);
  });
  it("continues with one item, but returns null for an empty bank", () => {
    expect(chooseRoundId([], [])).toBeNull();
    expect(chooseRoundId(["a"], Array(50).fill("a"))).toBe("a");
  });
  it("uses per-game history and incorporates newly approved or removed IDs", () => {
    expect(chooseRoundId(["a", "b", "c", "d"], ["other-game", "a", "b", "c"], () => 0)).toBe("d");
    expect(chooseRoundId(["a", "b"], ["a", "b", "removed"], () => 0)).toBe("a");
    expect(chooseRoundId(["a", "b", "c"], ["a", "b", "c"], () => .99)).toBe("b");
  });
  it("avoids the last five in a large bank across repeated cycles", () => {
    const bank = Array.from({ length: 18 }, (_, i) => String(i));
    const history: string[] = [];
    for (let i = 0; i < 100; i++) {
      const next = chooseRoundId(bank, history, () => .7)!;
      expect(history.slice(-5)).not.toContain(next);
      history.push(next);
    }
  });
});

describe("Game 2", () => {
  it("requires both valid picks and lets a teacher clear a selected item", () => {
    expect(transitionHost(pick, { type: "g2.send" })).toBeNull();
    expect(transitionHost(pickedGrammar, { type: "g2.send" })).toBeNull();
    expect(transitionHost(pick, { type: "g2.grammar", id: g3.id })).toBeNull();
    expect(transitionHost(pickedBoth, { type: "g2.grammar", id: grammarId })).toMatchObject({ grammarId: undefined, vocabId });
    expect(speaking).toMatchObject({ stage: "g2.speak", attempt: 1, grammarId, vocabId });
  });
  it("sends no candidates while choosing, then only the chosen pair without examples", () => {
    expect(toGuestView(pickedBoth)).toEqual({ kind: "g2.waiting", round: 1 });
    const wire = JSON.stringify(toGuestView(speaking));
    expect(wire).not.toMatch(/examples|meaning|grammarId|vocabId|来月|ことにしました/);
    expect(wire).not.toContain(g2.payload.grammar[1].pattern);
    expect(wire).not.toContain(g2.payload.vocab[1].word);
  });
  it("retry preserves the pair and increments attempt without logging a result", () => {
    const retry = transitionHost(speaking, { type: "g2.retry" })!;
    expect(retry).toMatchObject({ stage: "g2.speak", attempt: 2, round: 1, grammarId, vocabId, log: [], played: [g2.id] });
    expect(HostSnapshot.parse(retry)).toEqual(retry);
  });
  it("logs Game 2 once when advancing, including a repeated content row", async () => {
    const saves: Commit[] = [];
    const session = new HostSession(speaking, 8, async (commit) => { saves.push(commit); return commit.expectedSeq + 1; }, vi.fn(async () => undefined), vi.fn());
    await session.enqueue({ type: "g2.retry" });
    await session.enqueue({ type: "round", row: g2 });
    await session.enqueue({ type: "round", row: g2 });
    expect(saves.map((save) => save.result?.game ?? null)).toEqual([null, 2]);
    expect(saves[1].result?.view.kind).toBe("g2.speak");
    expect(session.state).toMatchObject({ stage: "g2.choosing", round: 2, played: [g2.id, g2.id], log: [{ game: 2, review: [] }] });
  });
  it("rejects missing examples, duplicate candidate IDs and invalid restored selections", () => {
    expect(G2Payload.safeParse({ ...g2.payload, examples: {} }).success).toBe(false);
    expect(G2Payload.safeParse({ ...g2.payload, grammar: [g2.payload.grammar[0], g2.payload.grammar[0], g2.payload.grammar[2]] }).success).toBe(false);
    expect(HostSnapshot.safeParse({ ...speaking, grammarId: g3.id }).success).toBe(false);
  });
});

describe("Game 3", () => {
  const choosing = transitionHost(lobby, { type: "round", row: g3 })!;
  it("hides the question, readings, meanings and correct flags until submit", () => {
    const wire = JSON.stringify(toGuestView(choosing));
    expect(wire).not.toMatch(/prompt|correct|reading|meaning|動物|animals/);
    expect(ViewMessage.safeParse({ seq: 3, view: toGuestView(choosing) }).success).toBe(true);
  });
  it("grades extras, omissions and correct exclusions and ignores duplicate submits", async () => {
    const saves: Commit[] = [];
    const session = new HostSession(choosing, 10, async (commit) => { saves.push(commit); return commit.expectedSeq + 1; }, vi.fn(async () => undefined), vi.fn());
    const action = { type: "guest" as const, action: { type: "g3.submit" as const, viewSeq: 10, round: 1, choices: [0, 2] } };
    await Promise.all([session.enqueue(action), session.enqueue(action)]);
    const view = toGuestView(session.state);
    if (view.kind !== "g3.result") throw new Error("No result");
    expect(view.items.map((item) => item.outcome)).toEqual(["correct", "missed", "mistake", "left_out"]);
    expect(session.state.log[0].review.map((item) => item.reason)).toEqual(["missed", "mistake"]);
    expect(saves).toHaveLength(1);
    expect(saves[0].result?.game).toBe(3);
    expect(HostSnapshot.parse(session.state)).toEqual(session.state);
  });
  it("rejects empty/out-of-range wire selections and all-invalid engine actions", () => {
    expect(GuestAction.safeParse({ type: "g3.submit", viewSeq: 1, round: 1, choices: [] }).success).toBe(false);
    expect(GuestAction.safeParse({ type: "g3.submit", viewSeq: 1, round: 1, choices: [6] }).success).toBe(false);
    expect(applyGuestAction(choosing, { type: "g3.submit", viewSeq: 1, round: 1, choices: [99, -1] })).toBeNull();
  });
  it("does not allow a game switch through Next without returning to the picker", () => {
    const result = applyGuestAction(choosing, { type: "g3.submit", viewSeq: 1, round: 1, choices: [0, 1] })!;
    expect(transitionHost(result, { type: "round", row: g2 })).toBeNull();
  });
});

it("keeps the public SQL seed aligned with validated sample fixtures", () => {
  const sql = readFileSync(new URL("../../../supabase/seed_phase4.sql", import.meta.url), "utf8");
  const payloads = [...sql.matchAll(/\$payload\$([\s\S]*?)\$payload\$::jsonb/g)].map((match) => JSON.parse(match[1]));
  expect(payloads).toEqual(rows.map((row) => row.payload));
});

describe("leaving a spoken Game 2 round", () => {
  it.each(["lobby", "end"] as const)("saves the last spoken round once when the teacher chooses %s", async (type) => {
    const commits: Commit[] = [];
    const session = new HostSession(speaking, 10, async (commit) => {
      commits.push(commit);
      return commit.expectedSeq + 1;
    }, vi.fn(async () => undefined), vi.fn());
    await session.enqueue({ type });
    expect(session.state.log).toEqual([{ game: 2, review: [] }]);
    expect(commits[0].result).toEqual({ roundId: g2.id, game: 2, view: toGuestView(speaking) });
    await session.enqueue({ type });
    expect(commits.filter((commit) => commit.result)).toHaveLength(1);
    expect(session.state.log).toHaveLength(1);
  });
});
