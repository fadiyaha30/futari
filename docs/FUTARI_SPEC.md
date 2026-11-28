# Futari (ふたり) — Developer specification

Version 0.3 · 13 November 2026 · Owner: Faya

A two-person JLPT N3 study web app. Two people sit at the same table, each with their own phone. **Sensei** (a native speaker) reads prompts aloud and runs the session; **Seito** (the learner) listens, answers and speaks. The app guides turns and controls what each person can see.


### Owner update · 21 November 2026: homepage B and teacher names

The homepage follows the supplied `futari-home-B` split-screen/notebook design, with responsive type, existing room actions, guide links and shared create-button locking.

After room creation, Sensei enters a display name before the PIN-sharing panel. Preserve the teacher's spelling (including Roman letters); never infer a kanji spelling. Trim outer whitespace and remove an already-entered trailing `先生` so the UI adds that honorific once. Names must contain 1–32 characters with no control characters. The learner sees the saved name after joining; it remains visible through gameplay and reloads.

Migration `0004_teacher_name.sql` adds nullable `rooms.teacher_name` for backward compatibility. Existing room-member SELECT restrictions cover this field. `set_room_teacher_name(uuid,text)` validates input and permits only the host of an unexpired, non-closed room to update it; it does not alter game state, view sequence, or answer visibility. Apply the additive migration before deploying code that selects the field.

---

## 0. How to use this document

This document is the source of truth for building Futari. It is written for a developer or an AI coding agent working in the repository.

**Precedence.** When sources disagree: this document → the source files in Appendix A → the mockups in Appendix B → your own assumptions. If something is not covered, ask the project owner instead of inventing behaviour.

**Way of working.**

1. Build in the phase order of section 13. Meet a phase's acceptance criteria before starting the next.
2. Reuse the files in Appendix A as they are. They type-check and their core logic has been run against the sample rounds in this document. Extend them; do not rewrite them.
3. If you must change the database schema, the message protocol or a hard rule, update this document in the same change.

### Hard rules

| ID | Rule |
|---|---|
| R1 | Seito's device must never receive information that its current screen should not show. Every piece of data sent to Seito is produced by `toGuestView()` in `src/lib/game/host.ts`. Never send `HostState`, round payloads or answer keys to Seito, and never let Seito's client query the `rounds` table. |
| R2 | No timers, countdowns, scores, points, streaks, leaderboards or decorative copy anywhere. |
| R3 | Game 2 has no text input, no microphone, no recording and no automatic speech scoring. Seito speaks to Sensei in person. |
| R4 | The OpenAI API is never called during a study session and never from the browser. It is used only by offline scripts and server routes, with the key in server-only environment variables. |
| R5 | The Supabase service role key is used only in scripts and server code, never in client components or `NEXT_PUBLIC_` variables. |
| R6 | The interface is in Japanese. All interface text comes from `src/lib/copy/ja.ts` (Appendix A.5); never hard-code UI strings in components. Set `<html lang="ja">`. Study content is Japanese; English meanings (`meaning_en`, `promptEn`) are shown as glosses. |
| R7 | Every realtime message is validated with its Zod schema on arrival. Invalid, stale or out-of-stage messages are ignored, not thrown. |
| R8 | Only Sensei can start a game, advance a round, change game or end the session. Seito can only select and submit. |
| R9 | The role name (Sensei or Seito) is always visible in the header during a session. |

### Out of scope for v1

User accounts beyond anonymous sign-in, more than two people per room, interface languages other than Japanese, native apps, offline mode, analytics, and payment. Content import, generation and review are tools for the project owner and never appear in the study-session UI.

---

## 1. Glossary

| Term | Meaning |
|---|---|
| Sensei | The native-speaker participant. Their phone is the **host**. |
| Seito | The learner preparing for JLPT N3. Their phone is the **guest**. |
| Room | One study session between one Sensei and one Seito, identified by a 4-digit PIN while open. |
| Round | One question or prompt within a game. Numbered from 1 within each game. |
| Attempt | A retry of the same Game 2 round after Sensei taps Try again. |
| HostState | Sensei's full in-memory game state, including answers. Saved to `room_snapshots`. |
| GuestView | The exact data Seito's screen renders. Produced from HostState by `toGuestView()`. |
| Reveal | The moment after Seito submits, when answers and hidden prompts become visible to Seito. |

---

## 2. Product behaviour

### 2.1 Session flow

1. Both people open Futari. Sensei taps **Create room**; Seito taps **Join room**.
2. Sensei's phone shows a 4-digit PIN and "Waiting for Seito to join…". Sensei says the PIN aloud.
3. Seito enters the PIN. Both phones show that they are connected.
4. Sensei picks one of three games and taps **Start game**. Seito's phone opens that game's first round.
5. Rounds continue until Sensei changes game or ends the session from the session menu.
6. When the session ends, both phones show a recap: games played with round counts, and items to review.

### 2.2 The three games

| Game | Sensei | Seito |
|---|---|---|
| 1 · Hear it, pick the kanji | Reads one Japanese sentence aloud. | Sees three written versions differing only in the target kanji word. Picks one, taps Submit. |
| 2 · Make a sentence | Picks one grammar pattern and one word (three of each offered), taps Send to Seito, listens, gives spoken feedback, then taps Try again or Next round. | Sees only the chosen pair and "Say a sentence using both." Speaks to Sensei. |
| 3 · Hear it, pick all that fit | Reads a question aloud; repeats it if asked. | Sees "Listen, then select all that apply" and the choices. Selects all that fit, taps Submit. The question is revealed afterwards. |

Detailed rules are in section 7. Screen-by-screen behaviour is in section 6.

---

## 3. Tech stack

Use the latest stable version of each package at project start.

| Layer | Choice | Notes |
|---|---|---|
| Framework | Next.js (App Router), React, TypeScript in strict mode | Server route handlers hold secrets. |
| Styling | Tailwind CSS; bundled fonts via `next/font/local`: Inter and Zen Maru Gothic | No component library required. |
| Hosting | Vercel | Serverless functions can't hold WebSockets; realtime goes through Supabase. |
| Realtime | Supabase Realtime: private Broadcast channel per room, plus Presence | Topic `room:<roomId>`. |
| Database | Supabase Postgres with row-level security | Migration in Appendix A.1. |
| Identity | Supabase anonymous sign-in | `supabase.auth.signInAnonymously()` on first visit. |
| Validation | Zod | Schemas in Appendix A.2 and A.3. |
| Content generation | OpenAI API (Node SDK) with structured outputs | Offline scripts only (rule R4). Model name from `OPENAI_MODEL`. |
| Tests | Vitest | Unit tests for `src/lib/game`. |

Packages: `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `openai` (scripts), `vitest` (dev), `tsx` (dev, for scripts).

---

## 4. Architecture

Sensei's phone is the **host**: it holds HostState, loads rounds, grades answers and decides what happens next. Seito's phone is a **thin client**: it renders the latest GuestView and reports Seito's selections.

```
 Sensei's phone (host)                         Seito's phone (guest)
 ┌──────────────────────────┐   view {seq, view}   ┌─────────────────────────┐
 │ HostState (answers)      │ ───────────────────▶ │ renders latest GuestView│
 │ toGuestView(), grading   │ ◀─────────────────── │ sends hello / submit    │
 └────────────┬─────────────┘   action             └────────────┬────────────┘
              │      private channel room:<roomId>              │
              ▼                                                 ▼
 Supabase Postgres: rounds (host-readable only) · rooms.guest_view (both)
                    room_snapshots.host_state (host only) · room_results
```

### 4.1 Sequences

**Create room (Sensei)**

1. Ensure an anonymous session exists.
2. Call RPC `create_room()` → `{ out_room_id, out_pin }`.
3. Navigate to `/host/<roomId>`. Initialise HostState `{ stage: "lobby", round: 0, log: [], played: [] }` and save it as described under "Any host state change" below.
4. Subscribe to `room:<roomId>` (private) and track presence `{ role: "sensei" }`.
5. Show the PIN and the waiting state until a presence entry with `role: "seito"` appears.

**Join room (Seito)**

1. Ensure an anonymous session exists.
2. Call RPC `join_room(pin)` → room id. Map errors to messages (section 6.2).
3. Navigate to `/play/<roomId>`. Read the `rooms` row and render `guest_view` immediately.
4. Subscribe to `room:<roomId>` (private), track presence `{ role: "seito" }`, then send action `hello`.

**Any host state change (Sensei)** — in this order:

1. Compute the new HostState (pure functions in `host.ts`).
2. `view = toGuestView(state)`; `seq = seq + 1`.
3. Commit through `save_host_session`: atomically save `room_snapshots.host_state`,
   `rooms.guest_view`, and the incremented `rooms.view_seq`, checking the previous
   sequence under a row lock. When a round finishes, insert its `room_results`
   row in the same transaction. Each finished occurrence is unique by `(room_id, view_seq)`, so repeating the same content can produce another result while an exact retry cannot.
4. Broadcast event `view` with the committed `{ seq, view }` only after the save
   succeeds. A failed save must not reveal an uncommitted result.
5. Exact retries after a lost response return the committed sequence without
   logging again. A stale competing host receives a conflict and must reload.

**Rejoin**

- Seito: reload `/play/<roomId>` → call `join_room(pin)` again if needed → render `rooms.guest_view` → subscribe → send `hello`. Works even if Sensei is briefly offline.
- Sensei: reload `/host/<roomId>` → call `read_host_session(roomId)` for a consistent snapshot and sequence → subscribe → rebroadcast the current view.

### 4.2 Implementation notes

- Open channels with ``supabase.channel(`room:${roomId}`, { config: { private: true } })``. If subscription is rejected after sign-in, call `supabase.realtime.setAuth()` before subscribing.
- In the Supabase Realtime settings, disable public channel access so only private channels work.
- Seito ignores any `view` whose `seq` is less than or equal to the last one it rendered.
- Sensei rejects submits whose `viewSeq` differs from the committed view sequence, then ignores any action for which `applyGuestAction()` returns `null`. This rejects delayed submits even after round numbering restarts.
- Keep HostState in a React reducer on the host page. Keep components free of game rules; rules live in `src/lib/game`.

---

## 5. Realtime protocol

Defined in Appendix A.3 (`protocol.ts`).

| Event | Direction | Payload | Purpose |
|---|---|---|---|
| `view` | Sensei → Seito | `{ seq, view: GuestView }` | What Seito's screen shows now. |
| `action` | Seito → Sensei | `GuestAction` | What Seito did. |

### 5.1 GuestView kinds

| kind | Contains | Must not contain |
|---|---|---|
| `lobby` | — | — |
| `g1.choose` | round, option texts | correct index, changed spans, glosses |
| `g1.result` | options with spans and glosses, selected, correct | — |
| `g2.waiting` | round | the six candidate items |
| `g2.speak` | round, attempt, grammar pattern, word and reading | example sentence |
| `g3.choose` | round, choice texts | question, category, which are correct |
| `g3.result` | question and English, each choice with reading, meaning, outcome | — |
| `ended` | recap: rounds per game, items to review | scores |

### 5.2 GuestAction types

| type | Payload | Host response |
|---|---|---|
| `hello` | — | Rebroadcast the current view with the current seq. |
| `g1.submit` | `{ round, viewSeq, choice }` | `applyGuestAction` → `g1.result`; broadcast; persist; insert result. |
| `g3.submit` | `{ round, viewSeq, choices[] }` | `applyGuestAction` → `g3.result`; broadcast; persist; insert result. |

Game 2 has no Seito action. Sensei's own taps change HostState directly.

### 5.3 Presence

Room membership and peer presence refresh on the learner’s validated `hello` handshake, successful subscription, foreground return and browser `online` event, as well as Presence sync. Refreshes still require the matching room-member identity in Presence; a handshake alone never marks a peer connected. Outdated asynchronous reads cannot overwrite newer refreshes or roll back committed game state.

Each phone tracks `{ role }`. Sensei treats Seito as connected while a presence entry with `role: "seito"` exists. A phone that loses the other's presence shows a status line (section 6.6).

---

## 6. Screens

The mockups in Appendix B show each moment with Sensei's phone on the left and Seito's on the right, in the Japanese interface. Figure numbers below refer to Appendix B.

**Language.** Labels in this section are written in English so the behaviour is easy to follow. The app displays the Japanese text from `src/lib/copy/ja.ts` (Appendix A.5); for example **Next round** is `ja.common.nextRound` (次の問題へ) and **Send to Seito** is `ja.g2.sendToSeito` (生徒に送る). In the interface, Sensei is 先生 and Seito is 生徒.

### 6.1 Global layout

- Mobile-first, single column and full viewport height, with content capped at 430 px below 640 px viewport width. From 640 px, room/game screens expand with the viewport up to 960 px and use larger, readable type and spacing. Game 2 grammar/vocabulary candidate groups and sent-pair cards use two columns on tablets; phone candidate groups stay stacked. From 960 px, the game picker and result lists can use multiple columns. PIN/name forms and primary actions keep comfortable bounded widths. The session menu adapts to the wider screen. Both tablet orientations remain scrollable, with no fixed-height content or clipped long study text.
- **Header** (during a session): Sensei shows a session-menu button (44×44, icon-only, `aria-label="Session menu"`) then the role chip; Seito shows only the role chip. Right side: game name (bold) over "Round N", or "Room setup" / "Room XXXX" outside a game.
- **Body**: instruction text first, then content.
- **Footer**: primary action pinned to the bottom, full width, with an optional one-line hint under it.
- No status bar, timers or decorative text.

### 6.2 Room setup (figures B.1–B.3)

| Screen | Sensei | Seito |
|---|---|---|
| Home `/` | Speech-bubble mark (two overlapping bubbles labelled 先生 and 生徒), wordmark "Futari" and `ja.home.tagline`. Question `ja.home.question`, then two side-by-side role cards (avatar icon, role name, one-line description, button **Create room** on Sensei's card and **Join room** on Seito's). Tapping either the card or its button chooses the role. Below: "できること", a list of the three games with their number badges and skill tags. | Same screen. |
| Waiting / PIN entry | PIN as four large digits, "Tell Seito this number", hint, status "Waiting for Seito to join…", ghost button **Close room**. | `/join`: four PIN boxes, numeric keypad (1–9, 0, delete), **Join room** disabled until four digits; hint "One more digit" etc. |
| Connected | Status "Seito joined. You're connected." Three game cards (number, name, one-line description), single-select. **Start game** enabled once a game is selected. | Status "Connected to Sensei." Centred "Sensei is choosing a game" and "It will open here as soon as it starts." |

Join errors (from `join_room`): PIN not found or expired → `ja.room.errors.notFound` · room is full → `ja.room.errors.full` · own room → `ja.room.errors.ownRoom`. Keep the entered digits so the user can correct them.

### 6.3 Game 1 · Hear it, pick the kanji (figures B.4–B.6)

| Stage | Sensei | Seito |
|---|---|---|
| `g1.choose` | "Read this sentence aloud, naturally. Repeat it if Seito asks." Card labelled **Read aloud** with the sentence (large). Status "Seito is choosing…". **Next round** disabled, hint "Unlocks after Seito submits". | "Listen to Sensei, then choose the sentence you heard." Three radio-style option cards, identical styling, no highlight. **Submit** disabled until one is selected; selection can change freely until Submit. Hint "You can change your choice until you submit." |
| `g1.result`, correct | Status "Seito chose option N · Correct". Seito's answer (green outline) with the changed part highlighted, gloss card, "Other options" with highlights. **Next round** enabled. | Status "Correct". All options locked with highlights; Seito's option labelled "Your answer · Correct". Gloss card. Footer status "Answer locked · Sensei starts the next round". |
| `g1.result`, wrong | Status "Seito chose option N · Not correct". Seito's answer (red outline, "Seito's answer"), correct answer (green outline, "Correct answer"), remaining option, glosses for the correct word and Seito's word. **Next round**. | Same structure from Seito's side ("Your answer", "Correct answer"), glosses, locked footer. |

### 6.4 Game 2 · Make a sentence (figures B.7–B.10)

| Stage | Sensei | Seito |
|---|---|---|
| `g2.choosing` | "Pick one of each, then send them to Seito." Group **Grammar** (3 patterns) and group **Vocabulary** (3 words with readings), single-select per group; tapping the selected item clears it. **Send to Seito** enabled only when both are selected; hint shows what's missing ("Pick a word to continue") or "1 grammar pattern · 1 word selected". | Centred "Sensei is choosing your prompt" and "You'll get one grammar pattern and one word to use in a sentence." |
| `g2.speak` | Status "Sent. Seito is making a sentence." The pair, "Listen to Seito's sentence and give feedback out loud.", a box labelled "Only on your screen · example" with the example sentence. Buttons **Try again** (ghost) and **Next round** (primary). | "Say a sentence using both." Two large cards: Grammar (pattern) and Word (word + reading). Footer hint "Speak to Sensei. They'll give you feedback and start the next round." |
| `g2.speak`, attempt ≥ 2 | Header shows "Round N · Attempt M". Status "Seito is trying again with the same pair." | Header "Round N · Attempt M". Cue "Try again — Use Sensei's feedback. Same two items." above the same layout. |

### 6.5 Game 3 · Hear it, pick all that fit (figures B.11–B.13)

| Stage | Sensei | Seito |
|---|---|---|
| `g3.choose` | "Read this question aloud. Repeat it if Seito asks." **Read aloud** card with the question. Answer key: Seito's choices with correct ones marked. Status "Seito is selecting…". **Next round** disabled. | "Listen, then select all that apply." Choice tiles in a 3-column grid, multi-select with a checkbox each. **Submit** disabled until at least one is selected; hint shows the count ("2 selected"). Hint "Ask Sensei to repeat it if you need to." |
| `g3.result` | "You read" + question. Summary line. One row per choice: Correct / Missed / Selected by mistake / Correctly left out, each with reading and meaning. **Next round**. | "Sensei said" + question + English. Summary ("All correct" or "Not quite · 1 of 2 found, 1 extra"). Same rows. Locked footer. |

### 6.6 Session controls (figures B.14–B.15) and connection

- **Session menu** (Sensei only): bottom sheet with **Change game** ("Ends this round and returns to the game picker."), **End session** ("Closes the room on both phones.", destructive styling) and **Back to round**. Opening it does not change Seito's screen.
- **Change game** → HostState `lobby` (round 0). Seito sees the lobby view.
- **End session** → HostState `ended`; set `rooms.status = 'closed'`. Both phones show the recap. Sensei: **Create a new room**. Seito: **Back to home**.
- **Connection status** (not yet mocked up): when the other phone's presence disappears, show a neutral status line in the body, e.g. "Seito disconnected. Waiting for them to rejoin…" / "Lost connection to Sensei. Reconnecting…". Do not block the screen.

---

## 7. Game rules

### 7.1 Game 1

- Exactly three options. Only the target kanji or kanji word differs; surrounding text, kana and punctuation are identical (enforced by the `G1Payload` refinement using each option's `changed` span).
- The correct option equals the spoken sentence exactly.
- The position of the correct option is random. Shuffle options before saving a round.
- Distractors give one clear answer from sound and context. Reject a distractor whose reading equals the answer's reading when both make sense in the sentence. Check readings in code (section 9).
- On a wrong answer, log a review item: the correct word's gloss with `reason: "chose"` and `chosen` = Seito's word.

### 7.2 Game 2

- Each round offers three grammar patterns and three words. One example sentence per combination (nine) is stored in the payload, keyed `"<grammarId>:<vocabId>"`, and shown only to Sensei.
- Try again keeps the pair and increments `attempt`. Next round logs the round and loads a new one.

### 7.3 Game 3

The whole selection is graded (`gradeG3()`):

| Outcome | Condition | Display |
|---|---|---|
| correct | correct and selected | solid border, check icon |
| missed | correct and not selected | dashed border, empty dashed circle |
| mistake | not correct and selected | solid border, cross icon |
| left_out | not correct and not selected | neutral row, "Correctly left out" |

Missed and mistake items are logged for review with `reason: "missed"` or `"mistake"`. The UI turns reasons into text with `ja.ended`. The prompt and category stay off Seito's screen until the result.

### 7.4 Round selection

The owner selected continuous play from the saved approved bank. When a game starts or Next round is tapped, Sensei fetches the current approved IDs for that game. `HostState.played` is ordered session history and may contain repeated IDs. Filter history to the current bank and reconstruct complete cycles: choose randomly among IDs not yet used in the current cycle, then begin another cycle when all IDs have been used. Other games' IDs do not affect the cycle; added and removed content is reconciled against the current bank.

Prefer candidates outside the last `min(5, max(1, floor(bankSize / 3)), bankSize - 1)` plays of that game, falling back to unseen candidates when necessary. A one-round bank repeats on every Next. Only an empty approved bank shows the unavailable-content message with Change game and End session. Continuous play makes no OpenAI calls and does not change the existing 12-hour room expiry.

---

## 8. Database

Migrations: Appendix A.1, `supabase/migrations/0002_atomic_sessions.sql` for atomic host saves and consistent host reads, and `supabase/migrations/0003_continuous_play.sql` for result uniqueness per committed occurrence. Historical results keep a null occurrence sequence; no history is deleted. Content is written with the service role (scripts, admin routes); the app reads through row-level security.

| Table | Holds | Read access |
|---|---|---|
| `vocab` | word, reading, meaning_en, part_of_speech, jlpt_level | any signed-in user |
| `grammar` | pattern, meaning_en, formation, jlpt_level | any signed-in user |
| `rounds` | game, status (draft/approved/rejected), payload JSON, vocab_ids, grammar_ids | approved rows, only for a user currently hosting an open room |
| `rooms` | pin, host_id, guest_id, status, guest_view, view_seq, expires_at (12 h) | the room's host and guest; only the host updates |
| `room_snapshots` | host_state | host only |
| `room_results` | one row per finished occurrence, identified by room and committed view sequence | both members; host inserts |

| Function | Behaviour |
|---|---|
| `create_room()` | Closes expired rooms and the caller's older rooms, picks a free random 4-digit PIN, returns `out_room_id`, `out_pin`. |
| `join_room(p_pin)` | Joins an open, unexpired room. Rejects the host and a third person; the same guest may rejoin. Sets status `active`. Not found raises SQLSTATE `P0002`. |
| `read_host_session(p_room_id)` | Host-only consistent snapshot, public view and sequence; other signed-in callers receive no data. |
| `save_host_session(...)` | Host-only atomic snapshot/view/sequence/result save, exact-retry deduplication, and stale-sequence rejection. Commit precedes broadcast. |

Payload shapes (Appendix A.2):

```
G1 { sentence, options[3]: { text, changed: [start, end), gloss: { word, reading, meaning } }, correctIndex }
G2 { grammar[3]: { id, pattern, meaning }, vocab[3]: { id, word, reading, meaning },
     examples: { "<grammarId>:<vocabId>": sentence } }
G3 { prompt, promptEn, choices[3–6]: { text, reading, meaning, correct } }
```

`changed` offsets count JavaScript string characters (UTF-16 code units), end exclusive.

---

## 9. Content pipeline

The session UI never calls the OpenAI API (rule R4).

**Current owner choice (19 November 2026): free authored drafts.** Prepare
questions in chat from the cleaned PDF lists, then use `scripts/import-rounds.ts`
to validate and create a private local batch. The model/author does not supply
approval status, source glosses or database IDs. The loopback reviewer supports
`--batch` without database credentials. Local approvals remain private until
an explicit approved SQL export is applied through Supabase's SQL editor.
Exports resolve source natural keys to real UUIDs and all nine Game 2 example
keys inside one transaction, abort on source mismatches, and preserve existing
reviewed rows. The OpenAI API workflow below is optional, not required. Start
with five drafts per game, including all 45 Game 2 example sentences.

The owner subsequently selected the first half of the PDFs (vocabulary source
entries 1–1,080 and grammar entries 1–55) and requested both more rounds and
harder questions. This scope is 1,093 normalized word/reading forms and 55
grammar points. Coverage reports distinguish target/teacher-candidate words
from distractors and distinguish saved-bank presence from session practice.
An initial expanded private review batch contains 79 drafts (40/19/20 by game),
all 55 grammar candidates and 171 Game 2 examples; it does not yet cover all
first-half vocabulary. Human review/approval remains required before publication.

| Step | What happens | Where |
|---|---|---|
| 1 Import | Load the owner's N3 vocabulary and grammar lists into `vocab` and `grammar`. Upsert on `(word, reading)` and `pattern`. | `scripts/import-lists.ts` |
| 2 Generate | For selected items, request rounds with structured outputs whose JSON schema matches the payload. | `scripts/generate-rounds.ts --game <1|2|3> --count <n>` |
| 3 Validate | Zod parse; Game 1 span refinement; distractor reading check; Game 3 has at least one correct choice; shuffle Game 1 options. Discard failures and log why. | same script |
| 4 Review | Insert as `draft`. The owner approves, edits or rejects on `/admin/rounds` in a separate loopback-only review server. | `scripts/review-rounds.ts` |
| 5 Play | The host loads random `approved` rounds (section 7.4). | Sensei's phone |

The owner supplied both lists as PDFs. Clean them locally into versioned JSON
(`docs/CONTENT_IMPORT.md`) with source entry/page references. Import validation is
offline by default; optional transaction SQL upserts content while preserving
existing IDs/annotations and merging distinct gloss lines. It never creates
playable rounds. Uncertain reading/sense mappings remain in a local review file.
PDFs, cleaned lists, examples, reports and generated SQL must not enter Git.

Generation guidance for prompts: natural N3-level sentences that use the target item; Game 1 distractors that are real words, plausible in shape but clearly wrong by sound and context; short English glosses; Game 3 categories harder than the 犬・猫・卵 sample, built from the supplied vocabulary; Game 2 examples that use both items naturally.

Owner decisions, 19 November 2026: use the cleaned PDF vocabulary/grammar as
sources and local JMdict lookup for reading verification. Respect JMdict
`appliesToKanji` restrictions and compare all known readings after kana
normalization. Unknown/mismatched readings and any Game 1 reading overlap are
rejected. Initially Game 1 uses whole, uninflected dictionary nouns containing
kanji; broader conjugated targets need a separate verified surface-reading path.
The owner still reviews sentence ambiguity, naturalness, senses and all nine
Game 2 examples; dictionary lookup cannot establish semantic correctness.

Begin with five attempts per game; invalid/refused outputs do not trigger
replacement paid calls. `--execute` explicitly enables API calls and draft-only
database writes; default mode checks local sources/dictionary with no network.
Each valid draft is also recorded under ignored `.local/generation/` before
database insertion. All source IDs, readings and glosses are resolved in code.
The model never sets review status. Existing reviewed rows are not overwritten
by repeated draft insertion. Content-derived IDs deduplicate identical payloads.

The initial review UI is a separate HTTP server bound only to `127.0.0.1`, not
a Next.js route or Vercel feature. It enforces exact Host/Origin checks and a
per-process CSRF token. Supabase credentials remain in the script. Saving edits
keeps draft status and revalidates; approval requires the saved preview and
explicit linguistic/answer-quality checks. Concurrent updates are rejected.
Rejected drafts can be quarantined even if structurally invalid. No schema,
learner payload, RLS or gameplay change is needed. Online owner-only login is
deferred until an online review interface is requested.

---

## 10. Design tokens

| Token | Value | Use |
|---|---|---|
| paper | `#FBF9F5` | app background |
| ink | `#24221F` | primary text |
| muted | `#575146` | secondary text, labels |
| hint | `#5C564C` | hints, disabled text |
| line | `#E2DBCE` / `#E8E2D7` | card borders, header divider |
| option border | `#DCD4C6` | unselected options |
| surface-muted | `#F2EEE7` | status lines |
| sensei | `#22395F` | Sensei primary button, selection |
| sensei-tint | `#E3E9F3` / `#F1F4FA` | Sensei chip / selected background |
| seito | `#A84E24` | Seito primary button, selection |
| seito-chip-text | `#8A3B17` | Seito chip text |
| seito-tint | `#F6E5D8` / `#FCF2EB` | Seito chip / selected background |
| correct | text `#17513F`, bg `#E3F1EB`, border `#4E9A81` | correct states |
| missed | text `#6B4A0C`, bg `#FFF8E8`, dashed border `#B88A2A` | missed |
| mistake | text `#8A2C1E`, bg `#FBE7E3`, border `#DFA093` | wrong / mistake |
| left-out | text `#4A453D`, bg `#F5F2EC` | neutral result |
| highlight | `#F4DDA6` | changed kanji after reveal |
| disabled | bg `#E8E2D8`, text `#5C564C` | disabled buttons |
| canvas | `#F1EADF` | page background behind phones (mockups only) |
| game 1 | badge `#F6D98F`, tint `#FBF0D3` | Game 1 badge and read-aloud card |
| game 2 | badge `#BFD9C6`, tint `#E2EEE5` | Game 2 badge and prompt cards |
| game 3 | badge `#F1C2B5`, tint `#F8E2DC` | Game 3 badge, read-aloud card, answer key |

**Header.** During a session the header is a solid band in the role colour: `sensei` for Sensei's phone, `seito` for Seito's, with white text. The role chip is a translucent white pill. The game name in the header has a small badge with the game number (01, 02, 03) in that game's colour.

**Surfaces.** Cards and options are white with soft shadows instead of borders; a selected option gets a 2–2.5 px border in the role colour. Primary buttons have a 4 px darker bottom shadow so they read as pressable keys (`#142640` under `sensei`, `#7A3416` under `seito`).

**Home.** Cream background (no coloured header, since no role is chosen yet). A mark of two overlapping speech bubbles (`sensei` and `seito` colours, the front bubble separated by a 5 px `paper` ring) above the wordmark; two role cards side by side; a list of the three games with their badge colours at the bottom.

Typography: font stack `Inter, "Zen Maru Gothic", sans-serif` on the body, so digits and Latin letters use Inter and all Japanese (interface and content) uses Zen Maru Gothic (500, 700, 900). Instructions, buttons, chips and headings use Zen Maru Gothic 700. The document is `lang="ja"`. Sizes: instruction 17 px / 500; Sensei read-aloud sentence 26 px, line height 1.75; options 18 px, line height 1.6; Game 3 tiles 52 px kanji; buttons 17 px / 600.

Shapes: buttons 58 px tall, radius 18 px; cards radius 20–22 px; chips fully rounded; screen padding 20 px. Touch targets at least 44×44 px. Text contrast at least 4.5:1. Never use colour alone to carry meaning: every result state also has a text label and an icon or border style.

---

## 11. Project structure

```
futari/
├─ docs/                         this spec + mockups/
├─ supabase/migrations/0001_init.sql
├─ scripts/
│  ├─ import-lists.ts
│  ├─ generate-rounds.ts
│  └─ review-rounds.ts          separate loopback-only owner UI
└─ src/
   ├─ app/
   │  ├─ page.tsx                Home (Create room / Join room)
   │  ├─ join/page.tsx           PIN entry (Seito)
   │  ├─ host/[roomId]/page.tsx  Sensei session
   │  ├─ play/[roomId]/page.tsx  Seito session
   │                            no public admin route in initial scope
   ├─ components/                Header, buttons, option cards, per-game screens
   └─ lib/
      ├─ supabase/               browser and server clients
      ├─ realtime/               channel hook: subscribe, presence, send, validate
      ├─ copy/ja.ts              all interface text (Appendix A.5)
      └─ game/
         ├─ content.ts           Appendix A.2
         ├─ protocol.ts          Appendix A.3
         └─ host.ts              Appendix A.4
```

Initial review is local-only via `npm run content:review`, with no public
`/admin` route. Its server uses the service role. A future online review page
requires owner-identity authentication before deployment; `ADMIN_SECRET` is
reserved and unused by the local review server.

### Environment variables

| Name | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | client + server | project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | public (publishable) key |
| `SUPABASE_SERVICE_ROLE_KEY` | server, scripts | content writes; never in client code |
| `OPENAI_API_KEY` | scripts, server | content generation |
| `OPENAI_MODEL` | scripts, server | model name for generation |
| `ADMIN_SECRET` | server | protects `/admin` |

---

## 12. Setup

```
npx create-next-app@latest futari --ts --tailwind --app --eslint
cd futari
npm i @supabase/supabase-js @supabase/ssr zod
npm i -D vitest tsx
npm i openai
```

1. Create a Supabase project in the Tokyo region.
2. Enable anonymous sign-ins in the Authentication settings.
3. Disable public access to Realtime channels in the Realtime settings.
4. Put the variables from section 11 in `.env.local`.
5. Apply `supabase/migrations/0001_init.sql` (`supabase db push`, or the SQL editor).
6. Copy the files in Appendix A into the paths shown.

---

## 13. Roadmap and acceptance criteria

| Phase | Scope | Done when |
|---|---|---|
| 0 Design | Mockups, schema, protocol, host logic | Complete. |
| 1 Setup | App scaffold, Supabase project, migration, anonymous sign-in | App runs locally and on Vercel; a visitor gets an anonymous user id; all tables exist with RLS enabled. |
| 2 Rooms | Home, create room, PIN screen, join, presence, connected state | Two real phones: Sensei sees the PIN; Seito joins with it; both show connected within about a second. Wrong PIN shows the error and keeps digits. A third device cannot join. Reloading either phone returns to the same room. |
| 3 Engine + Game 1 | Host reducer, channel hook, view broadcasting, persistence, Game 1 screens, session header | Game 1 works end to end with seeded rounds on two phones. Seito's network traffic never contains `correctIndex`, glosses or spans before submit. Double-tapping Submit has no effect. Reloading Seito mid-round restores the same screen and selection rules. |
| 4 Games 2 and 3 | Game 2 and 3 screens and host actions, game picker, round selection | Every stage in sections 6.4 and 6.5 matches the mockups; Send to Seito enable rule works; Try again increments attempt; Game 3 grades extras as mistakes. |
| 5 Content | Import script, generation script with validation, admin review page | Owner can import lists, generate 20 rounds per game, approve some, and play only approved rounds. Invalid generated rounds are rejected with a logged reason. |
| 6 Resilience | Session menu, change game, end session and recap, connection status, deploy | All screens in Appendix B implemented; disconnect and rejoin handled per section 6.6; deployed to Vercel and tested on two phones. |

Seed data for phases 3–4: use the sample rounds in section 15.

---

## 14. Testing

**Unit tests (Vitest) for `src/lib/game`:**


- `toGuestView` for `g1.choose`, `g2.choosing`, `g2.speak` and `g3.choose` produces JSON that contains no answer data (no `correctIndex`, `correct`, `gloss`, `changed`, prompt or example text).
- `gradeG3`: the four outcomes, including an extra selection.
- `applyGuestAction` returns `null` for a stale round number, a wrong stage, and an out-of-range choice.
- `G1Payload` rejects options that differ outside their span, and a sentence that doesn't match the correct option.
- `buildRecap` counts rounds per game and collects review items.
- No component contains hard-coded interface text: every visible label comes from `ja` (rule R6).

**Manual two-phone checklist (each phase):** create and join; each game's round and result; reload each phone mid-round; turn Wi-Fi off and on for one phone; end the session.

---

## 15. Sample rounds (seed data)

Game 1:

```json
{
  "sentence": "電車が止まったので、会社に遅れました。",
  "options": [
    { "text": "電車が止まったので、会社に遅れました。", "changed": [13, 15], "gloss": { "word": "遅れる", "reading": "おくれる", "meaning": "to be late" } },
    { "text": "電車が止まったので、会社に送れました。", "changed": [13, 15], "gloss": { "word": "送る", "reading": "おくる", "meaning": "to send" } },
    { "text": "電車が止まったので、会社に離れました。", "changed": [13, 15], "gloss": { "word": "離れる", "reading": "はなれる", "meaning": "to leave, to separate" } }
  ],
  "correctIndex": 0
}
```

Game 2 (ids are placeholders; use real `grammar` and `vocab` ids):

```json
{
  "grammar": [
    { "id": "<g1>", "pattern": "〜ことにする", "meaning": "to decide to ~" },
    { "id": "<g2>", "pattern": "〜ようにする", "meaning": "to make an effort to ~" },
    { "id": "<g3>", "pattern": "〜つもりだ", "meaning": "to intend to ~" }
  ],
  "vocab": [
    { "id": "<v1>", "word": "節約する", "reading": "せつやくする", "meaning": "to save, to economize" },
    { "id": "<v2>", "word": "準備する", "reading": "じゅんびする", "meaning": "to prepare" },
    { "id": "<v3>", "word": "確認する", "reading": "かくにんする", "meaning": "to confirm, to check" }
  ],
  "examples": { "<g1>:<v1>": "来月から、食費を節約することにしました。" }
}
```

(A real Game 2 round has all nine example keys.)

Game 3:

```json
{
  "prompt": "動物を全部選んでください。",
  "promptEn": "Choose all the animals.",
  "choices": [
    { "text": "犬", "reading": "いぬ", "meaning": "dog", "correct": true },
    { "text": "猫", "reading": "ねこ", "meaning": "cat", "correct": true },
    { "text": "卵", "reading": "たまご", "meaning": "egg", "correct": false }
  ]
}
```

---

## 16. Open questions for the project owner

Ask before implementing these:

1. **Disconnect screens.** The connection-status behaviour in 6.6 is not yet mocked up. Is a status line enough?
2. **Reading check — resolved 19 November 2026.** JMdict with reading restrictions, conservative rejection and human review (section 9).
3. **Admin protection — resolved for initial scope 19 November 2026.** Loopback-only local review server; online owner login deferred (sections 9 and 11).

---

## Appendix A · Source files

The TypeScript excerpts below mirror the implementation. Appendix A.1 is the original migration; apply subsequent migrations in order. See `docs/SETUP_STATUS.md` for deployment and acceptance status.

### A.1 `supabase/migrations/0001_init.sql`

```sql
-- Futari · initial schema
-- Content (vocab, grammar, rounds), rooms, host snapshots, results,
-- room RPCs, and authorization for private Realtime channels.

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────────────────────
-- Content
-- ─────────────────────────────────────────────────────────────

create table public.vocab (
  id             uuid primary key default gen_random_uuid(),
  word           text not null,              -- 節約する
  reading        text not null,              -- せつやくする
  meaning_en     text not null,              -- to save, to economize
  part_of_speech text,
  jlpt_level     smallint not null default 3,
  created_at     timestamptz not null default now(),
  unique (word, reading)
);

create table public.grammar (
  id          uuid primary key default gen_random_uuid(),
  pattern     text not null unique,          -- 〜ことにする
  meaning_en  text not null,                 -- to decide to ~
  formation   text,                          -- V-dict + ことにする
  jlpt_level  smallint not null default 3,
  created_at  timestamptz not null default now()
);

create type public.round_status as enum ('draft', 'approved', 'rejected');

-- One row per playable round. payload shape depends on game and is
-- validated in TypeScript (src/lib/game/content.ts) before insert.
create table public.rounds (
  id           uuid primary key default gen_random_uuid(),
  game         smallint not null check (game in (1, 2, 3)),
  status       public.round_status not null default 'draft',
  payload      jsonb not null,
  vocab_ids    uuid[] not null default '{}',
  grammar_ids  uuid[] not null default '{}',
  generated_by text,                         -- e.g. model name, or 'manual'
  review_note  text,
  created_at   timestamptz not null default now(),
  reviewed_at  timestamptz
);
create index rounds_game_status_idx on public.rounds (game, status);

-- ─────────────────────────────────────────────────────────────
-- Rooms
-- ─────────────────────────────────────────────────────────────

create type public.room_status as enum ('open', 'active', 'closed');

-- Readable by both members. guest_view is the last screen Seito was
-- shown, so Seito can rejoin even while Sensei's phone is offline.
-- It never contains answers (see toGuestView in host.ts).
create table public.rooms (
  id          uuid primary key default gen_random_uuid(),
  pin         char(4) not null,
  host_id     uuid not null references auth.users (id) on delete cascade,
  guest_id    uuid references auth.users (id) on delete set null,
  status      public.room_status not null default 'open',
  guest_view  jsonb not null default '{"kind":"lobby"}',
  view_seq    integer not null default 0,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '12 hours'
);
-- A PIN is unique only among rooms that are still open or active.
create unique index rooms_live_pin_idx on public.rooms (pin) where status <> 'closed';

-- Sensei-only: full host state including answer keys, for rejoin.
create table public.room_snapshots (
  room_id     uuid primary key references public.rooms (id) on delete cascade,
  host_state  jsonb not null,
  updated_at  timestamptz not null default now()
);

-- What happened each round; feeds the end-of-session recap.
create table public.room_results (
  id          bigint generated always as identity primary key,
  room_id     uuid not null references public.rooms (id) on delete cascade,
  round_id    uuid references public.rounds (id) on delete set null,
  game        smallint not null check (game in (1, 2, 3)),
  result      jsonb not null,
  created_at  timestamptz not null default now()
);
create index room_results_room_idx on public.room_results (room_id);

-- ─────────────────────────────────────────────────────────────
-- Row-level security
-- Anonymous sign-ins use the "authenticated" role.
-- Content is written with the service role (import + generation
-- scripts), which bypasses RLS, so no write policies are needed.
-- ─────────────────────────────────────────────────────────────

alter table public.vocab          enable row level security;
alter table public.grammar        enable row level security;
alter table public.rounds         enable row level security;
alter table public.rooms          enable row level security;
alter table public.room_snapshots enable row level security;
alter table public.room_results   enable row level security;

create policy "read vocab" on public.vocab
  for select to authenticated using (true);

create policy "read grammar" on public.grammar
  for select to authenticated using (true);

-- Rounds hold answer keys: only someone currently hosting a room can read them.
create policy "hosts read approved rounds" on public.rounds
  for select to authenticated
  using (
    status = 'approved'
    and exists (
      select 1 from public.rooms r
      where r.host_id = (select auth.uid()) and r.status <> 'closed'
    )
  );

create policy "members read room" on public.rooms
  for select to authenticated
  using ((select auth.uid()) in (host_id, guest_id));

create policy "host updates room" on public.rooms
  for update to authenticated
  using ((select auth.uid()) = host_id)
  with check ((select auth.uid()) = host_id);

create policy "host owns snapshot" on public.room_snapshots
  for all to authenticated
  using (exists (
    select 1 from public.rooms r
    where r.id = room_id and r.host_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.rooms r
    where r.id = room_id and r.host_id = (select auth.uid())
  ));

create policy "members read results" on public.room_results
  for select to authenticated
  using (exists (
    select 1 from public.rooms r
    where r.id = room_id and (select auth.uid()) in (r.host_id, r.guest_id)
  ));

create policy "host writes results" on public.room_results
  for insert to authenticated
  with check (exists (
    select 1 from public.rooms r
    where r.id = room_id and r.host_id = (select auth.uid())
  ));

-- ─────────────────────────────────────────────────────────────
-- Room RPCs (rooms are only created and joined through these)
-- ─────────────────────────────────────────────────────────────

create or replace function public.create_room()
returns table (out_room_id uuid, out_pin char(4))
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  new_pin char(4);
  new_id  uuid;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  -- Free PINs held by expired rooms, and close this host's older rooms.
  update rooms set status = 'closed'
   where status <> 'closed' and (expires_at < now() or host_id = uid);

  for attempt in 1..20 loop
    new_pin := lpad(floor(random() * 10000)::int::text, 4, '0');
    begin
      insert into rooms (pin, host_id) values (new_pin, uid)
      returning id into new_id;
      out_room_id := new_id;
      out_pin := new_pin;
      return next;
      return;
    exception when unique_violation then
      -- PIN in use; try another
    end;
  end loop;

  raise exception 'no free PIN, try again';
end;
$$;

-- Returns the room id. The same guest may call it again to rejoin.
create or replace function public.join_room(p_pin text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  r   rooms;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  select * into r from rooms
   where pin = p_pin and status <> 'closed' and expires_at > now()
   for update;

  if not found then
    raise exception 'PIN not found' using errcode = 'P0002';
  end if;
  if r.host_id = uid then
    raise exception 'cannot join your own room';
  end if;
  if r.guest_id is not null and r.guest_id <> uid then
    raise exception 'room is full';
  end if;

  update rooms set guest_id = uid, status = 'active' where id = r.id;
  return r.id;
end;
$$;

revoke all on function public.create_room()     from public, anon;
revoke all on function public.join_room(text)    from public, anon;
grant execute on function public.create_room()   to authenticated;
grant execute on function public.join_room(text) to authenticated;

-- ─────────────────────────────────────────────────────────────
-- Private Realtime channels: topic "room:<room id>",
-- usable only by that room's host and guest.
-- Client: supabase.channel(`room:${id}`, { config: { private: true } })
-- ─────────────────────────────────────────────────────────────

create policy "room members receive" on realtime.messages
  for select to authenticated
  using (exists (
    select 1 from public.rooms r
    where realtime.topic() = 'room:' || r.id::text
      and (select auth.uid()) in (r.host_id, r.guest_id)
  ));

create policy "room members send" on realtime.messages
  for insert to authenticated
  with check (exists (
    select 1 from public.rooms r
    where realtime.topic() = 'room:' || r.id::text
      and (select auth.uid()) in (r.host_id, r.guest_id)
  ));
```

### A.2 `src/lib/game/content.ts`

```ts
import { z } from "zod";

/**
 * Shapes of rounds.payload, one per game.
 * Validate every generated or imported round with these before insert.
 * These contain answer keys: they live on Sensei's phone only.
 */

/** [start, end) character offsets of the part of an option that differs */
export const Span = z.tuple([z.number().int().nonnegative(), z.number().int().positive()]);

export const Gloss = z.object({
  word: z.string(),    // 遅れる
  reading: z.string(), // おくれる
  meaning: z.string(), // to be late
});

// ── Game 1 · Hear it, pick the kanji ───────────────────────────

export const G1Payload = z
  .object({
    sentence: z.string(), // what Sensei reads aloud
    options: z
      .array(z.object({ text: z.string(), changed: Span, gloss: Gloss }))
      .length(3),
    correctIndex: z.number().int().min(0).max(2),
  })
  .refine((p) => p.options[p.correctIndex]?.text === p.sentence, {
    message: "The correct option must match the spoken sentence exactly",
  })
  .refine(
    (p) => {
      // Everything outside the changed span must be identical across options.
      const outside = p.options.map(
        (o) => o.text.slice(0, o.changed[0]) + "|" + o.text.slice(o.changed[1]),
      );
      return outside.every((s) => s === outside[0]);
    },
    { message: "Options may differ only inside their changed span" },
  );

// ── Game 2 · Make a sentence ───────────────────────────────────

export const G2Payload = z.object({
  grammar: z
    .array(z.object({ id: z.string().uuid(), pattern: z.string(), meaning: z.string() }))
    .length(3),
  vocab: z
    .array(
      z.object({
        id: z.string().uuid(),
        word: z.string(),
        reading: z.string(),
        meaning: z.string(),
      }),
    )
    .length(3),
  /** Key "grammarId:vocabId", one example per combination. Shown to Sensei only. */
  examples: z.record(z.string(), z.string()),
}).superRefine((p, context) => {
  if (new Set(p.grammar.map((g) => g.id)).size !== 3 || new Set(p.vocab.map((v) => v.id)).size !== 3) {
    context.addIssue({ code: "custom", message: "Game 2 candidate IDs must be distinct" });
  }
  const pairs = p.grammar.flatMap((g) => p.vocab.map((v) => `${g.id}:${v.id}`));
  if (Object.keys(p.examples).length !== 9 || pairs.some((key) => !p.examples[key]?.trim())) {
    context.addIssue({ code: "custom", message: "Game 2 requires all nine nonempty example combinations" });
  }
});

// ── Game 3 · Hear it, pick all that fit ────────────────────────

export const G3Payload = z
  .object({
    prompt: z.string(),   // 動物を全部選んでください。
    promptEn: z.string(), // Choose all the animals.
    choices: z
      .array(
        z.object({
          text: z.string(),
          reading: z.string(),
          meaning: z.string(),
          correct: z.boolean(),
        }),
      )
      .min(3)
      .max(6),
  })
  .refine((p) => p.choices.some((c) => c.correct), {
    message: "At least one choice must be correct",
  });

// ── A round row as the app reads it ────────────────────────────

export const RoundRow = z.discriminatedUnion("game", [
  z.object({ id: z.string().uuid(), game: z.literal(1), payload: G1Payload }),
  z.object({ id: z.string().uuid(), game: z.literal(2), payload: G2Payload }),
  z.object({ id: z.string().uuid(), game: z.literal(3), payload: G3Payload }),
]);

export type Gloss = z.infer<typeof Gloss>;
export type G1Payload = z.infer<typeof G1Payload>;
export type G2Payload = z.infer<typeof G2Payload>;
export type G3Payload = z.infer<typeof G3Payload>;
export type RoundRow = z.infer<typeof RoundRow>;
```

### A.3 `src/lib/game/protocol.ts`

```ts
import { z } from "zod";
import { Gloss, Span } from "./content";

/**
 * Messages on the private channel `room:<roomId>`.
 *
 *   Sensei → Seito   event "view"    { seq, view }   what Seito's screen shows
 *   Seito  → Sensei  event "action"  GuestAction     what Seito did
 *
 * Seito's UI is a pure function of the latest GuestView.
 * A GuestView never contains anything Seito shouldn't see yet.
 */

export const CHANNEL = (roomId: string) => `room:${roomId}`;
export const EVENT = { view: "view", action: "action" } as const;

const Round = z.number().int().min(1);

export const Outcome = z.enum(["correct", "missed", "mistake", "left_out"]);

/** Why an item is up for review. The UI turns this into text (src/lib/copy/ja.ts). */
export const ReviewItem = z.object({
  word: z.string(),
  reading: z.string(),
  meaning: z.string(),
  reason: z.enum(["chose", "missed", "mistake"]),
  chosen: z.string().optional(), // Game 1: the word Seito picked instead
});

export const Recap = z.object({
  games: z.array(z.object({ game: z.union([z.literal(1), z.literal(2), z.literal(3)]), rounds: z.number().int() })),
  review: z.array(ReviewItem),
});

// ── What Seito sees ────────────────────────────────────────────

export const GuestView = z.discriminatedUnion("kind", [
  // Connected, Sensei is choosing a game
  z.object({ kind: z.literal("lobby") }),

  // Game 1: option texts only, no spans, no gloss, no answer
  z.object({ kind: z.literal("g1.choose"), round: Round, options: z.array(z.string()).length(3) }),
  z.object({
    kind: z.literal("g1.result"),
    round: Round,
    options: z.array(z.object({ text: z.string(), changed: Span, gloss: Gloss })).length(3),
    selected: z.number().int().min(0).max(2),
    correct: z.number().int().min(0).max(2),
  }),

  // Game 2: waiting, then only the chosen pair (no example sentence)
  z.object({ kind: z.literal("g2.waiting"), round: Round }),
  z.object({
    kind: z.literal("g2.speak"),
    round: Round,
    attempt: z.number().int().min(1),
    grammar: z.object({ pattern: z.string() }),
    word: z.object({ text: z.string(), reading: z.string() }),
  }),

  // Game 3: choices only; the question appears in the result
  z.object({ kind: z.literal("g3.choose"), round: Round, choices: z.array(z.string()).min(3).max(6) }),
  z.object({
    kind: z.literal("g3.result"),
    round: Round,
    prompt: z.string(),
    promptEn: z.string(),
    items: z.array(
      z.object({ text: z.string(), reading: z.string(), meaning: z.string(), outcome: Outcome }),
    ).min(3).max(6),
  }),

  z.object({ kind: z.literal("ended"), recap: Recap }),
]);

/** seq increases with every view; Seito ignores anything older than what it has. */
export const ViewMessage = z.object({ seq: z.number().int().nonnegative(), view: GuestView });

// ── What Seito can do ──────────────────────────────────────────

export const GuestAction = z.discriminatedUnion("type", [
  // Sent on connect and rejoin; Sensei answers with the current view
  z.object({ type: z.literal("hello") }),
  z.object({ type: z.literal("g1.submit"), round: Round, viewSeq: z.number().int().nonnegative(), choice: z.number().int().min(0).max(2) }),
  z.object({
    type: z.literal("g3.submit"),
    round: Round,
    viewSeq: z.number().int().nonnegative(),
    choices: z.array(z.number().int().min(0).max(5)).min(1).max(6),
  }),
]);

export type Outcome = z.infer<typeof Outcome>;
export type ReviewItem = z.infer<typeof ReviewItem>;
export type Recap = z.infer<typeof Recap>;
export type GuestView = z.infer<typeof GuestView>;
export type ViewMessage = z.infer<typeof ViewMessage>;
export type GuestAction = z.infer<typeof GuestAction>;
```

### A.4 `src/lib/game/host.ts`

```ts
import type { G1Payload, G2Payload, G3Payload } from "./content";
import type { GuestAction, GuestView, Outcome, Recap, ReviewItem } from "./protocol";

/**
 * Sensei's phone is the host. HostState holds everything, answer keys
 * included, and is saved to room_snapshots for rejoin.
 * toGuestView() is the ONLY way data reaches Seito.
 */

export type GameNo = 1 | 2 | 3;

export type LogEntry = { game: GameNo; review: ReviewItem[] };

/**
 * round:  1-based round number within the current game (0 in lobby)
 * log:    finished rounds, for the end-of-session recap
 * played: ordered round history; repeated IDs mark later continuous-play cycles
 */
type Base = { round: number; log: LogEntry[]; played: string[] };

export type HostState = Base &
  (
    | { stage: "lobby" }
    | { stage: "g1.choose"; roundId: string; data: G1Payload }
    | { stage: "g1.result"; roundId: string; data: G1Payload; choice: number }
    | { stage: "g2.choosing"; roundId: string; data: G2Payload; grammarId?: string; vocabId?: string }
    | { stage: "g2.speak"; roundId: string; data: G2Payload; grammarId: string; vocabId: string; attempt: number }
    | { stage: "g3.choose"; roundId: string; data: G3Payload }
    | { stage: "g3.result"; roundId: string; data: G3Payload; choices: number[] }
    | { stage: "ended" }
  );

// ── Projection: host state → what Seito may see ────────────────

export function toGuestView(s: HostState): GuestView {
  switch (s.stage) {
    case "lobby":
      return { kind: "lobby" };

    case "g1.choose":
      return { kind: "g1.choose", round: s.round, options: s.data.options.map((o) => o.text) };

    case "g1.result":
      return {
        kind: "g1.result",
        round: s.round,
        options: s.data.options,
        selected: s.choice,
        correct: s.data.correctIndex,
      };

    case "g2.choosing":
      return { kind: "g2.waiting", round: s.round };

    case "g2.speak": {
      const g = s.data.grammar.find((x) => x.id === s.grammarId)!;
      const v = s.data.vocab.find((x) => x.id === s.vocabId)!;
      return {
        kind: "g2.speak",
        round: s.round,
        attempt: s.attempt,
        grammar: { pattern: g.pattern },
        word: { text: v.word, reading: v.reading },
      };
    }

    case "g3.choose":
      return { kind: "g3.choose", round: s.round, choices: s.data.choices.map((c) => c.text) };

    case "g3.result":
      return {
        kind: "g3.result",
        round: s.round,
        prompt: s.data.prompt,
        promptEn: s.data.promptEn,
        items: gradeG3(s.data, s.choices).map((outcome, i) => ({
          text: s.data.choices[i].text,
          reading: s.data.choices[i].reading,
          meaning: s.data.choices[i].meaning,
          outcome,
        })),
      };

    case "ended":
      return { kind: "ended", recap: buildRecap(s.log) };
  }
}

// ── Grading ────────────────────────────────────────────────────

/** Checks the whole selection: extra picks count as mistakes. */
export function gradeG3(data: G3Payload, selected: number[]): Outcome[] {
  const picked = new Set(selected);
  return data.choices.map((c, i) => {
    if (c.correct) return picked.has(i) ? "correct" : "missed";
    return picked.has(i) ? "mistake" : "left_out";
  });
}

// ── Seito's actions ────────────────────────────────────────────

/**
 * Applies a submit from Seito. Returns the next state, or null when the
 * action is stale or doesn't fit the current stage (ignore it).
 * "hello" doesn't change state: just resend toGuestView(state).
 */
export function applyGuestAction(s: HostState, a: GuestAction): HostState | null {
  if (a.type === "g1.submit" && s.stage === "g1.choose" && a.round === s.round) {
    if (!Number.isInteger(a.choice) || a.choice < 0 || a.choice >= s.data.options.length) return null;
    const review: ReviewItem[] =
      a.choice === s.data.correctIndex
        ? []
        : [{ ...s.data.options[s.data.correctIndex].gloss, reason: "chose", chosen: s.data.options[a.choice].gloss.word }];
    return { ...s, stage: "g1.result", choice: a.choice, log: logRound(s.log, 1, review) };
  }

  if (a.type === "g3.submit" && s.stage === "g3.choose" && a.round === s.round) {
    const choices = [...new Set(a.choices)].filter((i) => Number.isInteger(i) && i >= 0 && i < s.data.choices.length);
    if (!choices.length) return null;
    const outcomes = gradeG3(s.data, choices);
    const review: ReviewItem[] = s.data.choices.flatMap((c, i): ReviewItem[] =>
      outcomes[i] === "missed"
        ? [{ word: c.text, reading: c.reading, meaning: c.meaning, reason: "missed" }]
        : outcomes[i] === "mistake"
          ? [{ word: c.text, reading: c.reading, meaning: c.meaning, reason: "mistake" }]
          : [],
    );
    return { ...s, stage: "g3.result", choices, log: logRound(s.log, 3, review) };
  }

  return null;
}

// ── Recap ──────────────────────────────────────────────────────

function logRound(log: LogEntry[], game: GameNo, review: ReviewItem[]): LogEntry[] {
  return [...log, { game, review }];
}

/** Call when Sensei taps Next round in Game 2 (no submit from Seito there). */
export function logG2Round(s: HostState): LogEntry[] {
  return logRound(s.log, 2, []);
}

export function buildRecap(log: LogEntry[]): Recap {
  const counts = new Map<GameNo, number>();
  for (const e of log) counts.set(e.game, (counts.get(e.game) ?? 0) + 1);
  return {
    games: [...counts].map(([game, rounds]) => ({ game, rounds })),
    review: log.flatMap((e) => e.review),
  };
}
```

### A.5 `src/lib/copy/ja.ts`

```ts
/**
 * All interface text for Futari (Japanese).
 * Components import from here; never hard-code UI strings.
 * Study content (sentences, words, English meanings) comes from the database, not from this file.
 */
export const ja = {
  connection: {
    failed: "接続できませんでした。もう一度お試しください。",
    retry: "再接続",
  },
  role: { sensei: "先生", seito: "生徒" },

  common: {
    roomSetup: "ルーム準備",
    notConnected: "未接続",
    room: (pin: string) => `ルーム ${pin}`,
    round: (n: number) => `第${n}問`,
    roundAttempt: (n: number, attempt: number) => `第${n}問 · ${attempt}回目`,
    readAloud: "読み上げ",
    submit: "回答する",
    nextRound: "次の問題へ",
    tryAgain: "もう一度",
    correct: "正解",
    notCorrect: "不正解",
    yourAnswer: "あなたの回答",
    correctAnswer: "正解",
    answerLocked: "回答済み · 次の問題は先生が始めます",
    unlocksAfterSubmit: "生徒が回答すると押せます",
    sessionMenu: "セッションメニュー",
  },

  games: {
    1: { name: "聞いて、漢字を選ぶ", description: "あなたが文を読み、生徒が正しい漢字の文を選びます。" },
    2: { name: "文を作る", description: "あなたが文法と単語を選び、生徒が文を話します。" },
    3: { name: "聞いて、全部選ぶ", description: "あなたが問題を読み、生徒が当てはまる答えを全部選びます。" },
  },

  home: {
    tagline: "向かい合って、ふたりでN3。",
    question: "あなたはどちら?",
    senseiDescription: "読み上げて、フィードバックする人",
    seitoDescription: "聞いて、答えて、話す人",
    createRoom: "ルームを作る",
    joinRoom: "ルームに参加",
    canDo: "できること",
    gameSkills: { 1: "漢字", 2: "文法・語彙", 3: "聴解・語彙" },
  },

  room: {
    creating: "ルームを作成中…",
    joining: "参加しています…",
    loading: "ルームを読み込んでいます…",
    closing: "ルームを閉じています…",
    unavailable: "このルームを開けません。PINを確認して、もう一度参加してください。",
    pinLabel: "ルームPIN",
    tellSeito: "この番号を生徒に伝えてください",
    pinHint: "声に出すか、画面を生徒に見せてください。",
    waitingForSeito: "生徒の参加を待っています…",
    closeRoom: "ルームを閉じる",
    enterPin: "先生のPINを入力してください",
    digitsLeft: (n: number) => `あと${n}桁`,
    deleteDigit: "1桁削除",
    errors: {
      notFound: "このPINのルームは見つかりません。",
      full: "このルームにはすでに生徒がいます。",
      ownRoom: "あなたはこのルームの先生です。",
    },
    seitoJoined: "生徒が参加しました。接続完了です。",
    connectedToSensei: "先生と接続しました。",
    chooseGame: "ゲームを選んでください",
    startGame: "ゲーム開始",
    waiting: "待機中",
    senseiChoosingGame: "先生がゲームを選んでいます",
    senseiChoosingGameHint: "始まるとここに表示されます。今は待つだけで大丈夫です。",
  },

  g1: {
    loading: "問題を読み込んでいます…",
    submitting: "送信中…",
    awaitingResult: "回答を送信しました。結果を待っています…",
    senseiInstruction: "この文を自然に読み上げてください。生徒に頼まれたら、もう一度読んでください。",
    seitoChoosing: "生徒が選んでいます…",
    seitoInstruction: "先生の声を聞いて、聞こえた文を選んでください。",
    changeUntilSubmit: "回答するまでは選び直せます。",
    seitoChose: (option: number, correct: boolean) =>
      `生徒の回答:${option}番 · ${correct ? "正解" : "不正解"}`,
    seitosAnswer: "生徒の回答",
    otherOptions: "ほかの選択肢",
    yourAnswerCorrect: "あなたの回答 · 正解",
  },

  g2: {
    senseiInstruction: "文法と単語を1つずつ選んで、生徒に送ってください。",
    grammar: "文法",
    vocabulary: "単語",
    word: "単語",
    pickOne: "1つ選んでください",
    pickWordToContinue: "単語を選ぶと送れます",
    pickGrammarToContinue: "文法を選ぶと送れます",
    bothSelected: "文法1つ · 単語1つを選択済み",
    sendToSeito: "生徒に送る",
    senseiChoosingPrompt: "先生がお題を選んでいます",
    senseiChoosingPromptHint: "文で使う文法と単語が1つずつ届きます。",
    sent: "送信しました。生徒が文を考えています。",
    tryingAgain: "生徒が同じ組み合わせでもう一度挑戦しています。",
    seitosPrompt: "生徒へのお題",
    listenAndFeedback: "生徒の文を聞いて、口頭でフィードバックしてください。",
    listenAgainAndFeedback: "生徒の新しい文を聞いて、口頭でフィードバックしてください。",
    exampleOnlyForYou: "あなたの画面だけに表示 · 例文",
    seitoInstruction: "両方を使って文を言ってください。",
    seitoHint: "先生に向かって話してください。先生がフィードバックをして、次の問題を始めます。",
    retryTitle: "もう一度",
    retryBody: "先生のフィードバックを生かしてください。項目は同じです。",
  },

  g3: {
    senseiInstruction: "この問題を読み上げてください。生徒に頼まれたら、もう一度読んでください。",
    answerKey: "生徒の選択肢 · 解答",
    seitoSelecting: "生徒が選んでいます…",
    seitoInstruction: "聞いて、当てはまるものを全部選んでください。",
    askToRepeat: "聞き取れなかったら、先生にもう一度読んでもらいましょう。",
    selectedCount: (n: number) => `${n}つ選択中`,
    youRead: "あなたが読んだ問題",
    senseiSaid: "先生が読んだ問題",
    allCorrect: "全問正解",
    summaryAllCorrect: (total: number) => `全問正解 · ${total}つ中${total}つ、余分な選択なし`,
    summaryNotQuite: (found: number, total: number, extra: number) =>
      `不正解 · ${total}つ中${found}つ正解${extra > 0 ? `、余分${extra}つ` : ""}`,
    outcome: {
      correct: "正解",
      missed: "選び漏れ",
      mistake: "誤って選択",
      left_out: "選ばなくて正解",
    },
    youDidNotSelect: "あなたはこれを選びませんでした",
  },

  session: {
    title: "セッション",
    connectedSummary: (pin: string) => `ルーム ${pin} · 生徒と接続中`,
    changeGame: "ゲームを変える",
    changeGameDescription: "この問題を終えて、ゲーム選択に戻ります。",
    endSession: "セッションを終了",
    endSessionDescription: "両方の画面でルームを閉じます。",
    backToRound: "問題に戻る",
    noMoreRounds: "このゲームには、まだ使える問題がありません。",
    seitoDisconnected: "生徒の接続が切れました。再接続を待っています…",
    senseiDisconnected: "先生との接続が切れました。再接続しています…",
  },

  ended: {
    title: "セッション終了",
    closedBySensei: "先生がルームを閉じました。",
    closedForBoth: "両方の画面でルームが閉じられました。",
    closed: "終了済み",
    practiced: "練習したゲーム",
    rounds: (n: number) => `${n}問`,
    toReview: "復習する項目",
    noteChose: (word: string, isSeito: boolean) =>
      isSeito ? `あなたの回答:${word}` : `生徒の回答:${word}`,
    noteMissed: "「聞いて、全部選ぶ」で選び漏れ",
    noteMistake: "「聞いて、全部選ぶ」で誤って選択",
    createNewRoom: "新しいルームを作る",
    backToHome: "ホームに戻る",
  },
} as const;
```

---

## Appendix B · Mockups

Each figure shows one moment in the Japanese interface: Sensei's (先生) phone on the left, Seito's (生徒) on the right. The arrow between the phones shows which way the last action travelled. Where a figure and section 6 differ, section 6 wins.

### B.1 · 1 · ホーム — 役割を選ぶ

![B.1 1 · ホーム — 役割を選ぶ](mockups/B01-Main.png)

### B.2 · 2 · ルーム作成 — PINと待機

![B.2 2 · ルーム作成 — PINと待機](mockups/B02-RoomWaiting.png)

### B.3 · 3 · 接続完了 — 先生がゲームを選ぶ

![B.3 3 · 接続完了 — 先生がゲームを選ぶ](mockups/B03-RoomConnected.png)

### B.4 · ゲーム1 · 出題中

![B.4 ゲーム1 · 出題中](mockups/B04-G1Round.png)

### B.5 · ゲーム1 · 回答後(正解)

![B.5 ゲーム1 · 回答後(正解)](mockups/B05-G1Result.png)

### B.6 · ゲーム1 · 回答後(不正解)

![B.6 ゲーム1 · 回答後(不正解)](mockups/B06-G1Wrong.png)

### B.7 · ゲーム2 · 先生が組み合わせを選ぶ

![B.7 ゲーム2 · 先生が組み合わせを選ぶ](mockups/B07-G2Choosing.png)

### B.8 · ゲーム2 · 片方だけ選択

![B.8 ゲーム2 · 片方だけ選択](mockups/B08-G2OnePick.png)

### B.9 · ゲーム2 · 「生徒に送る」の後

![B.9 ゲーム2 · 「生徒に送る」の後](mockups/B09-G2Speaking.png)

### B.10 · ゲーム2 · 「もう一度」の後

![B.10 ゲーム2 · 「もう一度」の後](mockups/B10-G2TryAgain.png)

### B.11 · ゲーム3 · 出題中

![B.11 ゲーム3 · 出題中](mockups/B11-G3Round.png)

### B.12 · ゲーム3 · 回答後

![B.12 ゲーム3 · 回答後](mockups/B12-G3Result.png)

### B.13 · ゲーム3 · 回答後(全問正解)

![B.13 ゲーム3 · 回答後(全問正解)](mockups/B13-G3AllCorrect.png)

### B.14 · セッションメニュー · ゲーム変更・終了

![B.14 セッションメニュー · ゲーム変更・終了](mockups/B14-SessionMenu.png)

### B.15 · セッション終了

![B.15 セッション終了](mockups/B15-SessionEnd.png)

