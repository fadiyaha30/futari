# Owner content import

The owner supplied vocabulary and grammar as PDFs. Preserve those originals and
extract/clean them locally into the versioned JSON below. PDF text is not imported
directly: furigana, formula diagrams, alternative readings and source mistakes need
review. Keep original entry/page references in the local files. Use NFC for keys;
do not use NFKC on grammar sense markers such as ①/②/③.

## Input contract (format version 1)

```json
{
  "format_version": 1,
  "vocab": [{
    "word": "試験用語",
    "reading": "しけんようご",
    "meaning_en": "synthetic test gloss",
    "part_of_speech": null,
    "jlpt_level": 3,
    "source_refs": [{ "entry": 1, "page": 2 }]
  }],
  "grammar": [{
    "pattern": "〜テスト用①",
    "meaning_en": "synthetic test sense",
    "formation": "N + テスト用",
    "jlpt_level": 3,
    "source_refs": [{ "entry": 1, "page": 3 }]
  }]
}
```

These are synthetic fixtures, not study content. Both arrays are required; one
may be empty. Empty files, missing glosses/formations, unresolved vocabulary
slashes/middle dots/optional `(する)` notation, non-kana readings, control
characters and unknown fields are rejected. A reading can retain source punctuation
for a phrase or counter; that does not make it a standalone Game 1 target.

Split explicit spelling/reading alternatives into separate rows when their pairing
and gloss are clear. For optional `(する)`, keep the base noun and its base reading;
do not invent a verb gloss. Hold uncertain senses in a separate local review file.
Keep grammar sense labels distinct. Transcribe crossed-out endings explicitly;
check formula rules against examples. Source diagrams are not proof of correctness.

Exact natural-key duplicates merge complete gloss lines without discarding distinct
meanings. Source references are combined. Conflicting POS or formation annotations
cause validation to fail rather than choosing an arbitrary one.

## Dry run and SQL export

Use Node 24. No credentials, OpenAI calls or network access are needed:

```sh
npm run content:import -- --input /private/path/lists.cleaned.json \
  --normalized /private/path/lists.import-ready.json \
  --report /private/path/import.report.json \
  --sql /private/path/import.sql
```

Only `--input` is required. By default the command validates and prints counts,
merged-duplicate count and a SHA-256 of canonical input. Optional artifacts are
written with owner-only permissions on creation. It never writes to a database.
Invalid input produces no output artifacts. JSON parse errors do not echo private
input. Existing output paths must differ from input and each other.

The optional SQL file is for the owner's Supabase SQL editor. It wraps both table
writes in one transaction, uses bounded lock/statement timeouts, and uses the
existing natural keys `(word, reading)` and `pattern`. Existing UUIDs survive.
Existing nonempty POS/formations survive; missing annotations are filled. Complete
gloss lines are merged in first-seen order; exact repeats are deduplicated. Existing
JLPT annotations are not overwritten. Re-running the same file is idempotent.
There are no schema/RLS changes, new endpoints, or writes to `rounds` or rooms.

Before applying SQL, inspect the private cleanup/dry-run reports. After applying,
verify input-key coverage and table counts. A successful import populates source
content only; it does not create approved questions or add the PDF examples to
playable banks. Generation and admin review are later work.

## Privacy and verification

Owner PDFs, cleaned JSON, examples, reports and generated SQL stay outside Git
(or under ignored `.local/`). Never attach them to a PR or run them in CI. Store
future service-role/OpenAI keys only in ignored environment files or server settings.

Unit tests cover malformed input, unresolved notation, gloss preservation,
source references, Unicode keys, conflicting annotations and SQL quoting. The
isolated PostgreSQL job executes generated synthetic SQL, forces a grammar write
failure to check rollback, then imports twice and checks counts, UUIDs, glosses,
annotations, literal text and absence of playable rounds.
