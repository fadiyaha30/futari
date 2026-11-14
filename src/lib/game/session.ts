import { z } from "zod";
import { G1Payload, G2Payload, G3Payload, type RoundRow } from "./content";
import { applyGuestAction, toGuestView, type HostState } from "./host";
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
  base.extend({ stage: z.literal("g3.result"), ...round, data: G3Payload, choices: z.array(z.number().int().nonnegative()) }),
  base.extend({ stage: z.literal("ended") }),
]);

export type HostCommand =
  | { type: "round"; row: Extract<RoundRow, { game: 1 }> }
  | { type: "guest"; action: GuestAction }
  | { type: "lobby" }
  | { type: "end" };

export function transitionHost(state: HostState, command: HostCommand): HostState | null {
  if (state.stage === "ended") return null;
  if (command.type === "guest") return applyGuestAction(state, command.action);
  if (command.type === "end") return { ...state, stage: "ended" };
  if (command.type === "lobby") return { ...state, stage: "lobby", round: 0 };
  if ((state.stage !== "lobby" && state.stage !== "g1.result") || state.played.includes(command.row.id)) return null;
  return {
    stage: "g1.choose", round: state.round + 1, roundId: command.row.id,
    data: command.row.payload, played: [...state.played, command.row.id], log: state.log,
  };
}

export type Commit = {
  state: HostState;
  view: ViewMessage["view"];
  expectedSeq: number;
  result: { roundId: string; game: 1; view: ViewMessage["view"] } | null;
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
        ? { roundId: next.roundId, game: 1 as const, view } : null;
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
