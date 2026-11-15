# Games 2/3 and continuous play acceptance

Apply all migrations in order, including `0003_continuous_play.sql`, then run
`seed_game1.sql` and `seed_phase4.sql`. These are public spec samples, not the
owner's N3 lists. The Phase 4 seed reuses existing grammar/vocabulary IDs by
natural key and fills every Game 2 example combination. Re-running preserves
existing content/review decisions. CI tests these properties in isolation.

Use independent teacher and learner sessions. Repeat on two actual phones after
desktop checks. Keep the room transport and Game 1 checklists as well.

1. All three games can be selected. Start requires a selection and a connected
   learner. Header always shows role, game number/name and round.
2. Game 2: learner waits while teacher sees three grammar and three vocabulary
   candidates. Toggle each selected candidate off again. Sending is disabled
   until both are selected; reload preserves committed selections.
3. Send: learner receives only the selected pattern and word/reading, with no
   example, candidate bank, answer key or English meanings. Teacher sees the
   matching example. Speech is in person; no recording or automatic grading.
4. Try again: same pair/round remains, attempt increases and learner sees retry
   guidance. Reload both sessions and confirm the same attempt/pair. No result
   row or recap entry is added by retries.
5. Next: exactly one Game 2 result is saved for the completed occurrence, even
   when the next round reuses the same content. New round starts with no pair
   selected. Failed/retried requests cannot duplicate the previous result.
6. Game 3: teacher sees the read-aloud prompt and marked answer key; learner sees
   only neutral instructions and choice text. Next is disabled until submission.
   Learner cannot submit empty; can toggle multiple checkboxes before submitting.
7. With the sample, choose dog and egg. Result shows correct dog, missed cat,
   mistake egg and correctly left-out water, each with an icon/text as well as
   color. Learner now receives prompt/English, readings and meanings. Choices
   lock; a double submission produces one result. Reload restores the result.
8. Next and select dog/cat: all-correct summary appears. Only teacher advances.
   Switching game through the menu opens the picker without exposing old keys.
9. A single sample per game repeats indefinitely on Next with increasing round
   numbers. With a larger bank, complete each cycle before repeating IDs, and
   avoid recent IDs when possible. Picker changes retain session history.
   An empty approved bank shows unavailable content. No session OpenAI calls.
10. Inspect learner network: no `rounds`, `room_snapshots`, or host-read RPC.
    Every view is a `toGuestView()` projection. Before submission, no Game 3
    prompt/category/correct flags; before Game 2 send, no candidates/examples.
11. Close disposable rooms. Existing 12-hour expiry remains in effect.

Automated coverage: projection schemas, all four Game 3 outcomes, submission
bounds/staleness/idempotence, Game 2 selections/retries/logging, small/large bank
cycles, seed remapping/idempotence, migration/RLS/atomic result occurrences.
Actual phones, interruption recovery and manual wire inspection remain pending
until explicitly recorded in `SETUP_STATUS.md`.
