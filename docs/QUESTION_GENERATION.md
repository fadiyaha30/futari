# Preparing questions

## Free workflow (owner choice, 19 November 2026)

No OpenAI API, billing, API key or service-role key is required for this path.
Prepare authored question JSON here, validate against the cleaned lists and
local JMdict, review a private local batch, then import approved content via
the existing Supabase SQL editor. Gameplay still reads saved approved rounds.

### Current expanded first-half batch

The owner requested both more rounds and harder questions, limited to original
vocabulary entries 1–1,080 and grammar entries 1–55. This yields 1,093 normalized
vocabulary forms and 55 grammar points. The current private review batch is:

- `.local/questions/first-half.sources.json`: the selected source scope.
- `.local/questions/first-half-upgrade.batch.json`: 79 unapproved drafts
  (40 Game 1, 19 Game 2, 20 Game 3) with all 171 Game 2 examples.
- `.local/questions/first-half-upgrade-review.md`: readable review copy.
- `.local/questions/first-half-upgrade-review.coverage.json`: exact coverage gaps.

All 55 grammar points are offered in Game 2. Only 110/1,093 vocabulary forms
are targets or Game 2 candidates; 162 appear if distractors are included.
This is an expanded review batch, **not complete first-half vocabulary coverage**.
After fixing kana-headword lookup, the selected dictionary snapshot matches
1,090 first-half forms; three compound forms remain unmatched. The private
reading-check report lists them. They need separate verification before use. Do not silently
count unmatched forms or distractors as targets.
Bank presence also does not prove a learner selected/practised a Game 2 pair.

The expanded batch uses longer contextual Game 1 sentences, varied grammar senses
and short Game 3 situations with combined conditions/exclusions. Choice positions
are distributed with content-seeded ordering, preserving identical imports.

```sh
npm run content:review -- --batch .local/questions/first-half-upgrade.batch.json \
  --jmdict /Users/fayadin/jp-dict/data/jmdict.json
npm run content:report -- --batch .local/questions/first-half-upgrade.batch.json \
  --output .local/questions/first-half-upgrade-review
```

Earlier pilot artifacts below are retained as history and include items outside
the newly selected scope. Do not publish that earlier pilot for this scope.

The earlier private pilot is under `.local/questions/`:

- `pilot.authored.json`: five authored questions per game; 45 Game 2 examples.
- `pilot.batch.json`: validated local batch, initially all 15 rows `draft`.
- `pilot-review.md`: readable question/answer/example review copy.
- `pilot.drafts.sql`: optional draft-only database import; not applied.

To prepare another batch:

```sh
npm run content:drafts -- --input /private/authored.json \
  --source /Users/fayadin/Downloads/futari-content/lists.import-ready.json \
  --jmdict /Users/fayadin/jp-dict/data/jmdict.json \
  --output .local/questions/another.batch.json
```

The authored file has `format_version: 1` and a `questions` array. No status,
UUID or gloss comes from the authored input: those are supplied locally.
Game 1 entries have `game:1`, `prefix`, `suffix`, three `words` objects
(`word`, `reading`) and `correctIndex`. Game 2 entries have `game:2`, three
`grammar` pattern strings, three `words`, and nine `examples` objects
(`grammar`, `word`, `reading`, `sentence`). Game 3 entries have `game:3`,
`prompt`, `promptEn` and 3–6 `choices` (`word`, `reading`, `correct`). Every
entry must resolve to the supplied source material and pass the shared checks.

Review without database credentials:

```sh
npm run content:review -- --batch .local/questions/pilot.batch.json \
  --jmdict /Users/fayadin/jp-dict/data/jmdict.json
```

Open `http://127.0.0.1:4318/admin/rounds`. Save edits before approving. Local
approval changes only the local batch; it does not publish to the app. The
Markdown copy is for reading, not for recording review decisions. All nine
Game 2 examples still require owner/native-speaker review.

After review, export only the locally approved rows:

```sh
npm run content:drafts -- --batch .local/questions/pilot.batch.json \
  --jmdict /Users/fayadin/jp-dict/data/jmdict.json \
  --status approved --sql .local/questions/pilot.approved.sql
```

Inspect that private SQL, then run it in the existing project's Supabase SQL
editor. This is the publication step. The transaction resolves natural keys
to actual database IDs, including every Game 2 example key; local placeholder
IDs never enter the database payloads. Missing/conflicting source annotations
abort the entire transaction. Existing approved/rejected rows are preserved.
A matching untouched database draft may be promoted by an explicitly approved
export; conflicting or separately reviewed drafts require reconciliation.
Prefer reviewing locally before the first database export.

Outputs must be inside ignored `.local/`; import/export refuses to overwrite
existing files. Local review uses atomic replacement and a short lock file to
prevent overlapping writes. Never commit private batches or SQL. This path
does not contact OpenAI or the database itself.

## Optional API workflow (not needed for the free pilot)

The vocabulary and grammar PDFs are source material, not approved questions.
Start with **five attempts per game**. No generation happens during gameplay.
Neither the generator nor its validation claims to establish Japanese quality:
the owner must review every sentence, answer and all nine Game 2 examples.

## One-time local setup

Use Node 24 (`source ~/.nvm/nvm.sh && nvm use`). Existing dependencies include
the OpenAI SDK; no package upgrade is needed. Set these fields in ignored
`.env.local`, keeping existing public Supabase fields:

```dotenv
OPENAI_API_KEY=
OPENAI_MODEL=
SUPABASE_SERVICE_ROLE_KEY=
```

Never paste credentials into chat, commit them, or add `NEXT_PUBLIC_` to these
names. The OpenAI project must have API billing/credits and access to the chosen
structured-output-capable model. Select the model explicitly; the script has no
silent model fallback. Create the project/key using the
[OpenAI quickstart](https://developers.openai.com/api/docs/quickstart).
The generator uses the [Responses API structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
with `store: false`, bounded calls and no SDK retries.

Use the Supabase service-role key from this app's project for local content
reads/writes. It is never needed by the study-session browser. No new migration
or production admin secret is needed.

## Sources and dictionary

Current private source input:
`/Users/fayadin/Downloads/futari-content/lists.import-ready.json`.
It preserves reviewed forms and formation rules derived from the owner's PDFs.
The importer already loaded the sources into Supabase; generation intersects
database natural keys with this input to exclude unrelated rows.

A local JMdict-derived file is available at
`/Users/fayadin/jp-dict/data/jmdict.json` (dictionary date 2024-10-07).
The tool accepts full `jmdict-simplified` English JSON or this trimmed shape:
`version`, `dictDate`, `words[]` with `kanji[].text`,
`kana[].{text,appliesToKanji}`, `sense[].partOfSpeech`.
Keep readings' spelling restrictions intact. Do not invent a dictionary from
model output. Unknown forms are excluded, rather than guessed. The snapshot
date is reported on every run; a newer compatible snapshot may be substituted.

JMdict is maintained by the [EDRDG](https://www.edrdg.org/jmdict/j_jmdict.html);
the JSON conversion is [jmdict-simplified](https://github.com/scriptin/jmdict-simplified).
Keep the original dictionary's attribution/licensing with any local copies;
the dictionary is not bundled in this repository or delivered to players.

## Offline preflight

```sh
npm run content:generate -- --game 1 --count 5 \
  --input /Users/fayadin/Downloads/futari-content/lists.import-ready.json \
  --jmdict /Users/fayadin/jp-dict/data/jmdict.json
```

Without `--execute`, only local files are read. It reports source counts,
verified readings, eligible Game 1 nouns and dictionary date. No paid calls,
database reads/writes, questions or approvals are made.

## Generate drafts

Add `--execute` to the command above, once credentials/model are configured.
Repeat with `--game 2` and `--game 3`. Count is a maximum number of paid
attempts (1–20), not a promise of that many valid questions. No automatic
replacements are made for failures; inspect the outcome before requesting more.

Only bounded candidate source subsets are sent to OpenAI, not the PDFs or whole
lists. The model returns source IDs; code supplies exact source glosses and
readings, builds UTF-16 Game 1 spans, shuffles options, and validates gameplay
schemas plus stricter content rules. Initial Game 1 supports whole nouns only.
Game 3 requires at least one correct and one incorrect choice.

Valid results get a private recovery JSON under `.local/generation/<batch>/`
before database insertion as `draft`. Rejected generated data and reasons are
saved privately as well. No private material goes to Git or CI. Generation
stops on API/database errors and never approves questions. Already-saved
drafts remain. Identical canonical payloads reuse the same ID; insert retries
cannot reset an approved/rejected row. Game 1 may have a different shuffle on
another generation attempt and is then a distinct draft requiring review.

If a database save fails, inspect the private recovery copy before retrying.
The row in that file may be inserted with the same UUID and draft status using
the owner's database tools; never overwrite an existing reviewed row. Treat the
file's `imported` flag as a client acknowledgement, not proof that a timed-out
write was rolled back.

## Local review

```sh
npm run content:review -- \
  --input /Users/fayadin/Downloads/futari-content/lists.import-ready.json \
  --jmdict /Users/fayadin/jp-dict/data/jmdict.json
```

Open the printed `http://127.0.0.1:4318/admin/rounds` URL on the same laptop.
Use `127.0.0.1` exactly. This server is separate from `next dev`, binds only to
loopback, and is never deployed. Stop it with Ctrl-C when finished. The list
shows up to 100 drafts; review them and refresh for the next group.

Open a draft to see its sentence/answer key or all nine examples. The editor
accepts payload JSON and a review note. After editing, **save the draft**, then
check the refreshed preview. Approval of unseen edits is rejected. The server
checks structure, dictionary readings and source identity again on save and
approval. Source word/reading/gloss/ID fields are fixed; sentence text, choices
and examples can be corrected. A source annotation correction should use the
source-import workflow first, then restart the reviewer.

For approval, explicitly confirm Japanese/English/reading quality and either
answer clarity or all nine grammar/vocabulary examples. **Approving immediately
makes the saved question eligible for the games.** Rejection removes a draft
from the review queue. Only draft rows can be changed by this initial reviewer;
concurrent/stale submissions fail without overwriting another review.

## Acceptance remaining

- Configure real credentials, select a model and run five attempts for each game.
- Inspect rejection reports; review/correct and approve suitable questions.
- Play approved questions with both roles, including reload/connection checks.
- Confirm the actual paid usage in the OpenAI project after the small batch.
- Actual two-phone acceptance and learner network inspection remain separate
  outstanding gameplay checks.
