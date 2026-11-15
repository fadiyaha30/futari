import { describe, expect, it, vi } from "vitest";
import { G1Payload } from "./content";
import { toGuestView, type HostState } from "./host";
import { HostSession, HostSnapshot, transitionHost, type Commit } from "./session";
import { GuestAction, ViewMessage } from "./protocol";

const row = { id: "b96351ee-6aa3-4441-a7cf-95feafbddc77", game: 1 as const, payload: G1Payload.parse({
  sentence: "電車が止まったので、会社に遅れました。",
  options: [
    { text: "電車が止まったので、会社に遅れました。", changed: [13, 15], gloss: { word: "遅れる", reading: "おくれる", meaning: "to be late" } },
    { text: "電車が止まったので、会社に送れました。", changed: [13, 15], gloss: { word: "送る", reading: "おくる", meaning: "to send" } },
    { text: "電車が止まったので、会社に離れました。", changed: [13, 15], gloss: { word: "離れる", reading: "はなれる", meaning: "to leave" } },
  ], correctIndex: 0,
}) };
const lobby: HostState = { stage: "lobby", round: 0, log: [], played: [] };
const choosing = transitionHost(lobby, { type: "round", row })!;
const answer = { type: "guest" as const, action: { type: "g1.submit" as const, viewSeq: 4, round: 1, choice: 1 } };

describe("durable host session", () => {
  it("rejects malformed Game 1 views before a renderer can index missing options", () => {
    expect(ViewMessage.safeParse({ seq: 1, view: { kind: "g1.choose", round: 1, options: [] } }).success).toBe(false);
    const result = toGuestView(transitionHost(choosing, answer)!);
    expect(ViewMessage.safeParse({ seq: 2, view: { ...result, selected: 9 } }).success).toBe(false);
    expect(GuestAction.safeParse({ type: "g1.submit", viewSeq: 1, round: 1, choice: 3 }).success).toBe(false);
  });
  it("rejects an old view sequence even when a new game reuses the same round number", async () => {
    const persist = vi.fn(async () => 10);
    const session = new HostSession(choosing, 9, persist, vi.fn(async () => undefined), vi.fn());
    await session.enqueue(answer);
    expect(persist).not.toHaveBeenCalled();
    expect(GuestAction.safeParse({ type: "g1.submit", round: 1, choice: 0 }).success).toBe(false);
  });
  it("restores a live round and its result with validated answer data confined to the host", () => {
    expect(HostSnapshot.parse(choosing)).toEqual(choosing);
    const restored = HostSnapshot.parse(transitionHost(choosing, answer));
    expect(restored.stage).toBe("g1.result");
    expect(restored.log).toHaveLength(1);
    expect(HostSnapshot.safeParse({ ...choosing, data: { ...row.payload, correctIndex: 9 } }).success).toBe(false);
    expect(JSON.stringify(toGuestView(choosing))).not.toMatch(/correctIndex|gloss|changed|reading|meaning/);
  });

  it("serializes simultaneous duplicate submissions into one grade, result and seq", async () => {
    const commits: Commit[] = [];
    const published = vi.fn(async () => undefined);
    const session = new HostSession(choosing, 4, async (commit) => {
      await Promise.resolve(); commits.push(commit); return commit.expectedSeq + 1;
    }, published, vi.fn());
    await Promise.all([session.enqueue(answer), session.enqueue(answer), session.enqueue(answer)]);
    expect(session.state.stage).toBe("g1.result");
    expect(session.state.log).toHaveLength(1);
    expect(session.seq).toBe(5);
    expect(commits).toHaveLength(1);
    expect(commits[0].result?.roundId).toBe(row.id);
    expect(published).toHaveBeenCalledOnce();
  });

  it("does not reveal a result or mutate state if persistence fails", async () => {
    const publish = vi.fn(async () => undefined);
    const committed = vi.fn();
    const session = new HostSession(choosing, 2, async () => { throw new Error("offline"); }, publish, committed);
    await expect(session.enqueue({ ...answer, action: { ...answer.action, viewSeq: 2 } })).rejects.toThrow("offline");
    expect(session.state).toBe(choosing);
    expect(session.seq).toBe(2);
    expect(publish).not.toHaveBeenCalled();
    expect(committed).not.toHaveBeenCalled();
  });

  it("keeps a durable result if delivery fails and never logs it twice", async () => {
    const persist = vi.fn(async (commit: Commit) => commit.expectedSeq + 1);
    const session = new HostSession(choosing, 2, persist, async () => { throw new Error("delivery"); }, vi.fn());
    await expect(session.enqueue({ ...answer, action: { ...answer.action, viewSeq: 2 } })).rejects.toThrow("delivery");
    await session.enqueue(answer);
    expect(session.state.stage).toBe("g1.result");
    expect(session.state.log).toHaveLength(1);
    expect(persist).toHaveBeenCalledOnce();
  });

  it("ignores stale, out-of-stage and out-of-range actions before saving", async () => {
    const persist = vi.fn(async (commit: Commit) => commit.expectedSeq + 1);
    const session = new HostSession(choosing, 3, persist, vi.fn(async () => undefined), vi.fn());
    await session.enqueue({ type: "guest", action: { type: "g1.submit", viewSeq: 3, round: 9, choice: 0 } });
    await session.enqueue({ type: "guest", action: { type: "g1.submit", viewSeq: 3, round: 1, choice: 99 } });
    await session.enqueue({ type: "guest", action: { type: "g1.submit", viewSeq: 3, round: 1, choice: -1 } });
    await session.enqueue({ type: "round", row: { ...row, id: "d96351ee-6aa3-4441-a7cf-95feafbddc77" } });
    expect(persist).not.toHaveBeenCalled();
    expect(session.seq).toBe(3);
  });

  it("hello only republishes the committed safe view and preserves sequence", async () => {
    const persist = vi.fn(async () => 8);
    const publish = vi.fn(async () => undefined);
    const session = new HostSession(choosing, 7, persist, publish, vi.fn());
    await session.hello();
    expect(persist).not.toHaveBeenCalled();
    expect(publish).toHaveBeenCalledWith({ seq: 7, view: toGuestView(choosing) });
  });

  it("preserves played IDs and review history across the picker; ended sessions stay ended", () => {
    const result = transitionHost(choosing, answer)!;
    const picker = transitionHost(result, { type: "lobby" })!;
    expect(picker.round).toBe(0);
    expect(picker.played).toEqual([row.id]);
    expect(picker.log).toEqual(result.log);
    expect(transitionHost(picker, { type: "round", row })).toMatchObject({ stage: "g1.choose", round: 1, played: [row.id, row.id] });
    const ended = transitionHost(result, { type: "end" })!;
    expect(toGuestView(ended)).toMatchObject({ kind: "ended", recap: { games: [{ game: 1, rounds: 1 }] } });
    expect(transitionHost(ended, answer)).toBeNull();
  });
});
