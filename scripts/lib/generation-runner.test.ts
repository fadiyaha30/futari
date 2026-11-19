import { describe, expect, it, vi } from "vitest";
import { ReadingIndex } from "./generation";
import { runBatch, type GeneratedDraft } from "./generation-runner";
import { source, dictionary, raw2 } from "../tests/content-fixture";

function setup() {
  return {
    game: 2 as const, count: 5, source, dictionary: new ReadingIndex(dictionary), model: "synthetic-model", batchId: "synthetic-batch", sourceDigest: "synthetic",
    request: vi.fn(async () => raw2 as unknown),
    save: vi.fn(async (row: GeneratedDraft) => { expect(row.status).toBe("draft"); return true; }),
    audit: vi.fn(async (name: string, record: unknown) => { expect(name).toMatch(/\.json$/); expect(record).toBeDefined(); }),
    log: vi.fn(),
  };
}
describe("bounded offline generation workflow", () => {
  it("limits paid attempts and only writes validated drafts after an audit copy", async () => {
    const options = setup();
    expect(await runBatch(options)).toMatchObject({ accepted: 5, rejected: 0, approved: 0 });
    expect(options.request).toHaveBeenCalledTimes(5);
    for (const [row] of options.save.mock.calls) expect(row.status).toBe("draft");
    expect(options.audit.mock.invocationCallOrder[0]).toBeLessThan(options.save.mock.invocationCallOrder[0]);
  });
  it("never inserts invalid model outputs or buys replacement attempts", async () => {
    const options = setup(); options.request.mockResolvedValue({ examples: [] });
    expect(await runBatch(options)).toMatchObject({ accepted: 0, rejected: 5, approved: 0 });
    expect(options.request).toHaveBeenCalledTimes(5);
    expect(options.save).not.toHaveBeenCalled();
    expect(options.audit).toHaveBeenCalledWith("rejected-1.json", expect.objectContaining({ reason: expect.any(String) }));
  });
  it("stops after an API error with no automatic retry", async () => {
    const options = setup(); options.request.mockRejectedValue(new Error("synthetic refusal"));
    await expect(runBatch(options)).rejects.toThrow("synthetic refusal");
    expect(options.request).toHaveBeenCalledTimes(1);
    expect(options.save).not.toHaveBeenCalled();
  });
  it("retains an unacknowledged recovery copy and stops after a database error", async () => {
    const options = setup(); options.save.mockRejectedValue(new Error("synthetic timeout"));
    await expect(runBatch(options)).rejects.toThrow("synthetic timeout");
    expect(options.request).toHaveBeenCalledTimes(1);
    expect(options.audit).toHaveBeenCalledTimes(1);
    expect(options.audit).toHaveBeenCalledWith(expect.stringMatching(/\.json$/), expect.objectContaining({ imported: false, row: expect.objectContaining({ status: "draft" }) }));
  });
  it("does not count duplicate inserts as new drafts", async () => {
    const options = setup(); options.save.mockResolvedValue(false);
    expect(await runBatch(options)).toMatchObject({ accepted: 0, duplicates: 5 });
  });
});
