import { z } from "zod";
import { ja } from "../../src/lib/copy/ja";
import { RoundRow } from "../../src/lib/game/content";
import { validateDraft, type Catalog, type ReadingIndex } from "./generation";
import type { ContentClient } from "./content-runtime";

const a = ja.admin;
export const StoredDraft = z.object({ id: z.string().uuid(), game: z.union([z.literal(1), z.literal(2), z.literal(3)]), status: z.literal("draft"), payload: z.unknown(), vocab_ids: z.array(z.string().uuid()).default([]), grammar_ids: z.array(z.string().uuid()).default([]), reviewed_at: z.string().nullable(), review_note: z.string().nullable() });
export type StoredDraft = z.infer<typeof StoredDraft>;
export type ReviewUpdate = ReturnType<typeof validateDraft> & { status: "draft" | "approved" | "rejected"; review_note: string; reviewed_at: string };
export interface ReviewRepository {
  list(): Promise<StoredDraft[]>;
  get(id: string): Promise<StoredDraft | null>;
  update(previous: StoredDraft, update: ReviewUpdate): Promise<boolean>;
}
export function repository(db: ContentClient): ReviewRepository {
  const fields = "id,game,status,payload,vocab_ids,grammar_ids,reviewed_at,review_note";
  return {
    async list() {
      const { data, error } = await db.from("rounds").select(fields).eq("status", "draft").order("created_at").limit(100);
      if (error) throw new Error("Draft read failed");
      return z.array(StoredDraft).parse(data);
    },
    async get(id) {
      const { data, error } = await db.from("rounds").select(fields).eq("id", id).eq("status", "draft").maybeSingle();
      if (error) throw new Error("Draft read failed");
      return data ? StoredDraft.parse(data) : null;
    },
    async update(previous, update) {
      let query = db.from("rounds").update(update).eq("id", previous.id).eq("status", "draft");
      query = previous.reviewed_at === null ? query.is("reviewed_at", null) : query.eq("reviewed_at", previous.reviewed_at);
      const { data, error } = await query.select("id");
      if (error) throw new Error("Draft write failed");
      return data.length === 1;
    },
  };
}
export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
function page(body: string, status = 200) {
  return new Response(`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${a.title}</title><style>
    :root{color-scheme:light;font:16px/1.7 system-ui,sans-serif;background:#fbf9f5;color:#24221f}*{box-sizing:border-box}body{max-width:1000px;margin:0 auto;padding:24px}h1,h2,h3{line-height:1.4}a{color:#22395f}article,section{background:white;padding:20px;border-radius:16px;margin:16px 0}textarea{width:100%;font:14px/1.5 monospace;padding:12px}label{display:block;margin:16px 0}input[type=checkbox]{width:20px;height:20px;vertical-align:middle}button,a{min-height:44px}button{font:inherit;border:0;border-radius:12px;padding:12px 20px;margin:8px;background:#22395f;color:white;cursor:pointer}button[value=rejected]{background:#8a2c1e}table{width:100%;border-collapse:collapse}td,th{border-bottom:1px solid #e2dbce;padding:10px;text-align:left;overflow-wrap:anywhere}pre{white-space:pre-wrap;overflow-wrap:anywhere}mark{background:#f4dda6}.hint{color:#575146}summary{cursor:pointer;padding:12px}:focus-visible{outline:3px solid #a84e24;outline-offset:4px}
    </style><body><h1>${a.title}</h1><p class="hint">${a.localOnly}</p>${body}</body></html>`, { status, headers: {
    "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  } });
}
function preview(row: StoredDraft, catalog: Catalog) {
  const parsed = RoundRow.safeParse(row);
  if (!parsed.success) return `<p>${a.validationError}</p>`;
  const r = parsed.data, e = escapeHtml;
  if (r.game === 1) return `<h2>${e(r.payload.sentence)}</h2><ol>${r.payload.options.map((o, i) => `<li><p>${e(o.text.slice(0, o.changed[0]))}<mark>${e(o.text.slice(...o.changed))}</mark>${e(o.text.slice(o.changed[1]))} · ${i === r.payload.correctIndex ? a.correct : a.incorrect}</p><p>${e(o.gloss.word)}【${e(o.gloss.reading)}】 ${e(o.gloss.meaning)}</p></li>`).join("")}</ol>`;
  if (r.game === 3) return `<h2>${e(r.payload.prompt)}</h2><p>${e(r.payload.promptEn)}</p><ul>${r.payload.choices.map((c) => `<li>${e(c.text)}【${e(c.reading)}】 ${e(c.meaning)} · ${c.correct ? a.correct : a.incorrect}</li>`).join("")}</ul>`;
  const p = r.payload;
  return `<h2>${a.grammar}</h2><ul>${p.grammar.map((g) => `<li>${e(g.pattern)} · ${e(g.meaning)}<br>${a.formation}: ${e(catalog.grammar.find((s) => s.id === g.id)?.formation)}</li>`).join("")}</ul><h2>${a.vocabulary}</h2><ul>${p.vocab.map((v) => `<li>${e(v.word)}【${e(v.reading)}】 ${e(v.meaning)}</li>`).join("")}</ul><h2>${a.examples}</h2><table>${p.grammar.flatMap((g) => p.vocab.map((v) => `<tr><th>${e(g.pattern)}<br>${e(v.word)}</th><td>${e(p.examples[`${g.id}:${v.id}`])}</td></tr>`)).join("")}</table>`;
}
function summary(row: StoredDraft) {
  const result = RoundRow.safeParse(row);
  if (!result.success) return a.validationError;
  const r = result.data;
  if (r.game === 1) return r.payload.sentence;
  if (r.game === 3) return r.payload.prompt;
  return r.payload.grammar.map((g) => g.pattern).join(" · ") + " / " + r.payload.vocab.map((v) => v.word).join(" · ");
}
export function renderDraft(row: StoredDraft, catalog: Catalog, token: string, localBatch = false) {
  const e = escapeHtml;
  return page(`<a href="/admin/rounds">${a.drafts}</a><h2>${a.game(row.game)}</h2><article>${preview(row, catalog)}</article>
    <form method="post" action="/admin/rounds/${row.id}">
      <input type="hidden" name="csrf" value="${e(token)}"><input type="hidden" name="version" value="${e(row.reviewed_at ?? "new")}">
      <details><summary>${a.edit}</summary><p>${a.payloadHint}</p><textarea name="payload" rows="24" aria-label="${a.edit}" required>${e(JSON.stringify(row.payload, null, 2))}</textarea></details>
      <label>${a.note}<textarea name="note" rows="3" maxlength="4000">${e(row.review_note)}</textarea></label>
      <p>${localBatch ? a.localApprovalWarning : a.approvedWarning}</p>
      <label><input type="checkbox" name="language" value="yes"> ${a.languageCheck}</label>
      <label><input type="checkbox" name="quality" value="yes"> ${row.game === 2 ? a.exampleCheck : a.answerCheck}</label>
      <button name="status" value="draft">${a.save}</button><button name="status" value="approved">${a.approve}</button><button name="status" value="rejected">${a.reject}</button>
    </form>`);
}

export function reviewHandler(repo: ReviewRepository, catalog: Catalog, dictionary: ReadingIndex, origin: string, token: string, localBatch = false) {
  return async (request: Request): Promise<Response> => {
    const url = new URL(request.url);
    // Explicit Host + Origin checks defend loopback service against DNS rebinding/CSRF.
    if (url.origin !== origin || request.headers.get("host") !== new URL(origin).host) return page(a.denied, 403);
    if (request.method === "GET" && url.pathname === "/admin/rounds") {
      try {
        const drafts = await repo.list();
        return page(`<h2>${a.drafts}</h2>${drafts.length ? drafts.map((r) => `<section><h3>${a.game(r.game)}</h3><p>${escapeHtml(summary(r))}</p><a href="/admin/rounds/${r.id}">${a.review}</a></section>`).join("") : `<p>${a.empty}</p>`}`);
      } catch { return page(a.failure, 503); }
    }
    const match = url.pathname.match(/^\/admin\/rounds\/([0-9a-f-]{36})$/);
    if (!match || !z.string().uuid().safeParse(match[1]).success) return page(a.notFound, 404);
    if (!["GET", "POST"].includes(request.method)) return page(a.denied, 405);
    if (request.method === "POST" && (request.headers.get("origin") !== origin || !request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))) return page(a.denied, 403);
    try {
      const row = await repo.get(match[1]);
      if (!row) return page(a.notFound, 404);
      if (request.method === "GET") return renderDraft(row, catalog, token, localBatch);
      const body = await request.text();
      if (Buffer.byteLength(body) > 100_000) return page(a.denied, 413);
      const form = new URLSearchParams(body);
      if (form.get("csrf") !== token) return page(a.denied, 403);
      if (form.get("version") !== (row.reviewed_at ?? "new")) return page(a.changedError, 409);
      const status = z.enum(["draft", "approved", "rejected"]).safeParse(form.get("status"));
      if (!status.success || (form.get("note")?.length ?? 0) > 4000) return page(a.validationError, 400);
      if (status.data === "approved" && (form.get("language") !== "yes" || form.get("quality") !== "yes")) return page(a.validationError, 400);
      let data: ReturnType<typeof validateDraft>;
      try {
        const edited: unknown = JSON.parse(form.get("payload") ?? "");
        // Approval always uses the saved preview, never unseen edited content.
        if (status.data === "approved" && JSON.stringify(edited) !== JSON.stringify(row.payload)) return page(a.validationError, 400);
        // Reject may quarantine a malformed draft without validating it first.
        data = status.data === "rejected"
          ? { payload: row.payload as ReturnType<typeof validateDraft>["payload"], vocab_ids: row.vocab_ids, grammar_ids: row.grammar_ids }
          : validateDraft(row.game, edited, catalog, dictionary);
      } catch { return page(a.validationError, 400); }
      const previousTime = row.reviewed_at ? Date.parse(row.reviewed_at) : 0;
      const update = { ...data, status: status.data, review_note: form.get("note") ?? "", reviewed_at: new Date(Math.max(Date.now(), previousTime + 1)).toISOString() };
      if (!await repo.update(row, update)) return page(a.changedError, 409);
      const next = status.data === "draft" ? `/admin/rounds/${row.id}` : "/admin/rounds";
      return new Response(null, { status: 303, headers: { Location: next, "Cache-Control": "no-store" } });
    } catch { return page(a.failure, 503); }
  };
}
