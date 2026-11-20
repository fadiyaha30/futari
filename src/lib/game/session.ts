import { z } from "zod";
import { G1Payload, G2Payload, G3Payload, type RoundRow } from "./content";
import { applyGuestAction, logG2Round, toGuestView, type HostState, type GameNo } from "./host";
import { ReviewItem, type GuestAction, type ViewMessage } from "./protocol";

const base = z.object({
  round: z.number().int().nonnegative(),
  log: z.array(z.object({ game: z.union([z.literal(1), z.literal(2), z.literal(3)]), review: z.array(ReviewItem) })),
  played: z.array(z.uuid()),
});
const round = { round: z.number().int().positive(), roundId: z.uuid() };
export const HostSnapshot = z.discriminatedUnion("stage", [
  base.extend({ stage: z.literal("lobby"), round: z.literal(0) }),
  base.extend({ stage: z.literal("g1.choose"), ...round, data: G1Payload }),
  base.extend({ stage: z.literal("g1.result"), ...round, data: G1Payload, choice: z.number().int().min(0).max(2) }),
  base.extend({ stage: z.literal("g2.choosing"), ...round, data: G2Payload, grammarId: z.uuid().optional(), vocabId: z.uuid().optional() }),
  base.extend({ stage: z.literal("g2.speak"), ...round, data: G2Payload, grammarId: z.uuid(), vocabId: z.uuid(), attempt: z.number().int().positive() }),
  base.extend({ stage: z.literal("g3.choose"), ...round, data: G3Payload }),
  base.extend({ stage: z.literal("g3.result"), ...round, data: G3Payload, choices: z.array(z.number().int().min(0).max(5)).min(1).max(6) }),
  base.extend({ stage: z.literal("ended") }),
]).superRefine((state, context) => {
  if (state.stage === "g2.choosing" || state.stage === "g2.speak") {
    if ((state.grammarId && !state.data.grammar.some((g) => g.id === state.grammarId)) || (state.vocabId && !state.data.vocab.some((v) => v.id === state.vocabId))) {
      context.addIssue({ code: "custom", message: "Selected Game 2 IDs must belong to the candidates" });
    }
  }
  if (state.stage === "g3.result" && state.choices.some((i) => i >= state.data.choices.length)) {
    context.addIssue({ code: "custom", message: "Game 3 selection is outside the choices" });
  }
});

export function gameOfState(state: HostState): GameNo | null {
  if (state.stage.startsWith("g1.")) return 1;
  if (state.stage.startsWith("g2.")) return 2;
  if (state.stage.startsWith("g3.")) return 3;
  return null;
}

export type HostCommand =
  | { type: "round"; row: RoundRow }
  | { type: "guest"; action: GuestAction }
  | { type: "g2.grammar"; id: string }
  | { type: "g2.vocab"; id: string }
  | { type: "g2.send" }
  | { type: "g2.retry" }
  | { type: "lobby" }
  | { type: "end" };

export function transitionHost(state: HostState, command: HostCommand): HostState | null {
  if (state.stage === "ended") return null;
  if (command.type === "guest") return applyGuestAction(state, command.action);
  if (command.type === "end") return { stage: "ended", round: state.round, log: state.stage === "g2.speak" ? logG2Round(state) : state.log, played: state.played };
  if (command.type === "lobby") return { stage: "lobby", round: 0, log: state.stage === "g2.speak" ? logG2Round(state) : state.log, played: state.played };
  if (command.type === "g2.grammar") {
    if (state.stage !== "g2.choosing" || !state.data.grammar.some((g) => g.id === command.id)) return null;
    return { ...state, grammarId: state.grammarId === command.id ? undefined : command.id };
  }
  if (command.type === "g2.vocab") {
    if (state.stage !== "g2.choosing" || !state.data.vocab.some((v) => v.id === command.id)) return null;
    return { ...state, vocabId: state.vocabId === command.id ? undefined : command.id };
  }
  if (command.type === "g2.send") {
    if (state.stage !== "g2.choosing" || !state.grammarId || !state.vocabId || !state.data.examples[`${state.grammarId}:${state.vocabId}`]) return null;
    return { ...state, stage: "g2.speak", grammarId: state.grammarId, vocabId: state.vocabId, attempt: 1 };
  }
  if (command.type === "g2.retry") return state.stage === "g2.speak" ? { ...state, attempt: state.attempt + 1 } : null;
  if (!["lobby", "g1.result", "g2.speak", "g3.result"].includes(state.stage)) return null;
  if (state.stage !== "lobby" && gameOfState(state) !== command.row.game) return null;
  const common = { round: state.round + 1, roundId: command.row.id, played: [...state.played, command.row.id], log: state.stage === "g2.speak" ? logG2Round(state) : state.log };
  switch (command.row.game) {
    case 1: return { ...common, stage: "g1.choose", data: command.row.payload };
    case 2: return { ...common, stage: "g2.choosing", data: command.row.payload };
    case 3: return { ...common, stage: "g3.choose", data: command.row.payload };
  }
}

export type Commit = {
  state: HostState;
  view: ViewMessage["view"];
  expectedSeq: number;
  result: { roundId: string; game: GameNo; view: ViewMessage["view"] } | null;
};

/** Serializes taps and incoming actions; invalid/duplicate submissions do not
 * persist, advance seq or append a result. Publish only after a durable commit.
 */
export class HostSession {
  private tail: Promise<unknown> = Promise.resolve();
  constructor(
    public state: HostState,
    public seq: number,
    private persist: (commit: Commit) => Promise<number>,
    private publish: (message: ViewMessage) => Promise<void>,
    private committed: (state: HostState, seq: number) => void,
  ) {}

  enqueue(command: HostCommand | ((state: HostState) => Promise<HostCommand | null>)): Promise<void> {
    const operation = this.tail.then(async () => {
      const action = typeof command === "function" ? await command(this.state) : command;
      if (!action) return;
      if (action.type === "guest" && action.action.type !== "hello" && action.action.viewSeq !== this.seq) return;
      const next = transitionHost(this.state, action);
      if (!next) return;
      const view = toGuestView(next);
      const result = next.stage === "g1.result" && this.state.stage === "g1.choose"
        ? { roundId: next.roundId, game: 1 as const, view }
        : next.stage === "g3.result" && this.state.stage === "g3.choose"
          ? { roundId: next.roundId, game: 3 as const, view }
          : this.state.stage === "g2.speak" && ["round", "lobby", "end"].includes(action.type)
            ? { roundId: this.state.roundId, game: 2 as const, view: toGuestView(this.state) } : null;
      const seq = await this.persist({ state: next, view, expectedSeq: this.seq, result });
      this.state = next;
      this.seq = seq;
      this.committed(next, seq);
      await this.publish({ seq, view });
    });
    this.tail = operation.catch(() => undefined);
    return operation;
  }

  async hello() {
    await this.tail;
    await this.publish({ seq: this.seq, view: toGuestView(this.state) });
  }
}

// React holds only committed host state; game transitions remain pure above.
export function committedHostReducer(_state: HostState | null, state: HostState | null) { return state; }
