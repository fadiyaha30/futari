# Game 1 acceptance

Apply migrations in order, then `supabase/seed_game1.sql`. The seed is the single
approved Game 1 sample from specification section 15, shuffled before insertion;
it contains no private owner lists. Re-running it does not overwrite content.
The database CI job runs against an isolated PostgreSQL 17 service with minimal
Supabase interfaces, not the live project.

Use two independent phone sessions after completing the room acceptance checks.

1. Teacher creates a room; learner joins. Select Game 1 and start. Games 2/3 have their own checks in
   `docs/PHASE4_TESTING.md`.
2. Teacher sees the read-aloud sentence, waiting status and disabled Next round.
   Learner sees only three unhighlighted options. No option is selected initially.
3. In learner network traffic, confirm there are no requests to `rounds`,
   `room_snapshots` or `read_host_session`. The choose-view JSON must have only
   `kind`, `round`, `options`; no `correctIndex`, `gloss`, `changed`, `reading`,
   `meaning`, or separate teacher sentence is sent.
4. Select an option. Submit becomes enabled; selection may change until submit.
   Submit twice quickly: only one result/log row and one sequence advance.
5. Verify both screens show the selected and correct answers, highlights and
   relevant reading/English glosses. Learner choices are locked. Only teacher
   can advance. Repeat in a new room to test the other grading outcome.
6. Reload each phone before submission and after the result. Both restore the
   committed round/result. An unsent local choice resets on reload; it is never
   treated as a submitted answer. Reloading a submitted answer remains locked.
7. With only the sample seeded, Next round repeats it with an increased round
   number. Finish again: expect two result rows with different view sequences.
   Returning to the picker must retain ordered play history and review history.
8. End session from the teacher menu. Both show closed, including after reload.
   Opening/closing the menu alone must not change the learner view.
9. Use two teacher tabs to attempt a stale write: it must fail instead of
   overwriting a newer sequence; Reconnect reloads committed state.

Record actual phone results before marking Phase 3 complete. The pending
Phase 2 two-phone checklist remains in `docs/ROOM_TESTING.md`.
