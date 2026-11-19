import { candidates, draftId, materialize, validateDraft, type Catalog, type Game, type ReadingIndex } from "./generation";

export type GeneratedDraft = ReturnType<typeof validateDraft> & {
  id: string; game: Game; status: "draft"; generated_by: string; review_note: null; reviewed_at: null;
};
type BatchOptions = {
  game: Game; count: number; source: Catalog; dictionary: ReadingIndex; model: string;
  batchId: string; sourceDigest: string;
  request(selected: Catalog): Promise<unknown>;
  save(row: GeneratedDraft): Promise<boolean>;
  audit(name: string, record: unknown): Promise<void>;
  log(record: Record<string, unknown>): void;
};
/** Bounded orchestration with explicit paid-call and persistence boundaries. */
export async function runBatch(options: BatchOptions) {
  const { game, count, source, dictionary, model, batchId, sourceDigest } = options;
  if (!Number.isInteger(count) || count < 1 || count > 20) throw new Error("Invalid attempt count");
  candidates(game, source, dictionary);
  let accepted = 0, rejected = 0, duplicates = 0;
  for (let i = 0; i < count; i++) {
    const selected = candidates(game, source, dictionary);
    const raw = await options.request(selected);
    let validated: ReturnType<typeof validateDraft>;
    try { validated = validateDraft(game, materialize(game, raw, selected), selected, dictionary); }
    catch (error) {
      rejected++;
      const reason = error instanceof Error && !("issues" in error) ? error.message : "Generated structure failed validation";
      await options.audit(`rejected-${i + 1}.json`, { game, raw, reason, source_sha256: sourceDigest });
      options.log({ attempt: i + 1, status: "rejected", reason });
      continue;
    }
    const row: GeneratedDraft = { id: draftId(game, validated.payload), game, status: "draft", ...validated, generated_by: `futari:${model}`, review_note: null, reviewed_at: null };
    const metadata = { row, model, batch_id: batchId, source_sha256: sourceDigest, dictionary_date: dictionary.date };
    // Preserve the exact row/UUID before attempting the write. On any failure,
    // callers stop; replaying this row must use insert-ignore, never overwrite.
    await options.audit(`${row.id}.json`, { ...metadata, imported: false });
    const inserted = await options.save(row);
    await options.audit(`${row.id}.json`, { ...metadata, imported: true });
    if (inserted) accepted++; else duplicates++;
    options.log({ attempt: i + 1, status: inserted ? "draft" : "already-exists", id: row.id });
  }
  return { batch_id: batchId, accepted, rejected, duplicates, approved: 0 };
}
