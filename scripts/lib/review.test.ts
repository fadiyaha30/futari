import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReadingIndex, materialize } from "./generation";
import { reviewHandler, type ReviewRepository, type StoredDraft } from "./review";
import { source, dictionary, raw3, uuid } from "../tests/content-fixture";

describe("local owner review boundary", () => {
  const origin = "http://127.0.0.1:4318", token = "synthetic-csrf";
  let row: StoredDraft;
  let repo: ReviewRepository;
  beforeEach(() => {
    row = { id: uuid(90), game: 3, payload: materialize(3, raw3, source), vocab_ids: source.vocab.map((v) => v.id), grammar_ids: [], status: "draft", reviewed_at: null, review_note: null };
    repo = { list: vi.fn(async () => [row]), get: vi.fn(async () => row), update: vi.fn(async () => true) };
  });
  function handler() { return reviewHandler(repo, source, new ReadingIndex(dictionary), origin, token); }
  function post(overrides: Record<string, string> = {}, headers: Record<string, string> = {}) {
    return new Request(`${origin}/admin/rounds/${row.id}`, { method: "POST", headers: { host: "127.0.0.1:4318", origin, "content-type": "application/x-www-form-urlencoded", ...headers }, body: new URLSearchParams({ csrf: token, version: "new", payload: JSON.stringify(row.payload), status: "approved", language: "yes", quality: "yes", note: "checked", ...overrides }) });
  }
  it("rejects DNS-rebinding Hosts and cross-origin writes", async () => {
    expect((await handler()(post({}, { host: "attacker.test" }))).status).toBe(403);
    expect((await handler()(post({}, { origin: "https://attacker.test" }))).status).toBe(403);
    expect(repo.update).not.toHaveBeenCalled();
  });
  it("requires a process CSRF token and both explicit review checks", async () => {
    const cases: Record<string, string>[] = [{ csrf: "wrong" }, { language: "no" }, { quality: "no" }];
    for (const overrides of cases) {
      expect((await handler()(post(overrides))).status).toBeGreaterThanOrEqual(400);
    }
    expect(repo.update).not.toHaveBeenCalled();
  });
  it("blocks stale reviews and approval of unpreviewed edits", async () => {
    expect((await handler()(post({ version: "old" }))).status).toBe(409);
    const edited = { ...(row.payload as object), prompt: "変更した問題です。" };
    expect((await handler()(post({ payload: JSON.stringify(edited) }))).status).toBe(400);
    expect(repo.update).not.toHaveBeenCalled();
  });
  it("validates edited drafts, keeps them draft, and approves only saved payloads", async () => {
    expect((await handler()(post({ status: "draft", language: "", quality: "" }))).status).toBe(303);
    expect(repo.update).toHaveBeenLastCalledWith(row, expect.objectContaining({ status: "draft" }));
    expect((await handler()(post())).status).toBe(303);
    expect(repo.update).toHaveBeenLastCalledWith(row, expect.objectContaining({ status: "approved", vocab_ids: source.vocab.map((v) => v.id) }));
    const wrong = { ...(row.payload as object), choices: [] };
    expect((await handler()(post({ status: "draft", payload: JSON.stringify(wrong) }))).status).toBe(400);
  });
  it("reports concurrent updates without claiming success", async () => {
    repo.update = vi.fn(async () => false);
    expect((await handler()(post())).status).toBe(409);
  });
  it("escapes model-authored content and notes and disables caching/framing", async () => {
    row.review_note = '</textarea><script>alert("x")</script>';
    const response = await handler()(new Request(`${origin}/admin/rounds/${row.id}`, { headers: { host: "127.0.0.1:4318" } }));
    const html = await response.text();
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });
  it("lets the owner quarantine an invalid draft without approving it", async () => {
    row.payload = { broken: true };
    expect((await handler()(post({ status: "rejected" }))).status).toBe(303);
    expect(repo.update).toHaveBeenLastCalledWith(row, expect.objectContaining({ status: "rejected", payload: { broken: true } }));
  });
});
