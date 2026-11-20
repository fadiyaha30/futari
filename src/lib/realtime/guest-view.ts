import { ViewMessage, type ViewMessage as Message } from "../game/protocol";

/** A fresh database snapshot can release a submission whose broadcast was lost
 * while the teacher was absent. Equal-sequence broadcasts cannot do so: they
 * may simply be delayed duplicates of the original question. */
export function reconcileGuestView(
  payload: unknown,
  currentSeq: number,
  pendingRound: number | null,
  authoritativeSnapshot = false,
): Message | null {
  const parsed = ViewMessage.safeParse(payload);
  if (!parsed.success || parsed.data.seq < currentSeq) return null;
  if (parsed.data.seq > currentSeq) return parsed.data;
  const view = parsed.data.view;
  if (authoritativeSnapshot && pendingRound !== null &&
    (view.kind === "g1.choose" || view.kind === "g3.choose") && view.round === pendingRound) return parsed.data;
  return null;
}
