import { describe, expect, it } from "vitest";
import { reconcileGuestView } from "./guest-view";

const choosing = { seq: 8, view: { kind: "g3.choose", round: 2, choices: ["期限", "期間", "位置"] } };

describe("learner recovery after teacher disconnects", () => {
  it("allows retry when a reconnect snapshot confirms the answer never committed", () => {
    // The learner submitted against seq 8 while the teacher was unavailable.
    // Rejoining at the same durable question must release the pending UI.
    expect(reconcileGuestView(choosing, 8, 2, true)).toEqual(choosing);
    expect(reconcileGuestView(choosing, 8, 2)).toBeNull();
  });
  it("accepts a newer committed result instead of asking for another submission", () => {
    const result = { seq: 9, view: { kind: "g3.result", round: 2, prompt: "選んでください。", promptEn: "Select.", items: [
      { text: "期限", reading: "きげん", meaning: "deadline", outcome: "correct" },
      { text: "期間", reading: "きかん", meaning: "period", outcome: "missed" },
      { text: "位置", reading: "いち", meaning: "position", outcome: "left_out" },
    ] } };
    expect(reconcileGuestView(result, 8, 2, true)).toEqual(result);
    expect(reconcileGuestView(choosing, 9, null, true)).toBeNull();
  });
  it("does not unlock for stale, malformed, unrelated or duplicate updates", () => {
    expect(reconcileGuestView({ ...choosing, seq: 7 }, 8, 2, true)).toBeNull();
    expect(reconcileGuestView({ ...choosing, view: { ...choosing.view, round: 1 } }, 8, 2, true)).toBeNull();
    expect(reconcileGuestView({ seq: 8, view: { kind: "g3.choose", round: 2, choices: [] } }, 8, 2, true)).toBeNull();
    expect(reconcileGuestView(choosing, 8, null, true)).toBeNull();
  });
});
