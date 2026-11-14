# Phase 2 room acceptance

Use two actual phones with separate browser sessions. Two regular tabs in the
same browser share an anonymous identity and cannot act as separate people.

1. Open Futari on both phones. On Sensei, choose Create room. Record the four-digit
   PIN and confirm the teacher role and waiting state are visible.
2. On Seito, choose Join room. Enter only three digits: Join stays disabled.
   Enter an unused four-digit PIN: the not-found error appears and digits remain.
   Delete/edit digits, then enter Sensei's PIN.
3. Join. Both screens should indicate connection within about a second of the
   private channel subscribing. Verify the matching role is always in the header.
4. Reload Seito. It returns to the same room and lobby. Reload Sensei. The same
   PIN is restored and both indicate connection again.
5. In a third independent browser/session, try the same PIN. It must show the
   room-full message and retain the digits. The existing participants stay joined.
6. As the teacher's own identity, try joining that PIN. It must show the own-room
   error and retain the digits.
7. Close the room on Sensei. Both screens show the closed state. Reload both and
   verify the room stays closed. A fresh join with the old PIN must fail.
8. Confirm Seito's network never requests `room_snapshots` or `rounds`. All
   `view` broadcast payloads must be produced through `toGuestView()`.

For playable rounds, also run `docs/GAME1_TESTING.md` and `docs/PHASE4_TESTING.md`.
The disconnect presentation decision from spec section 16 is still pending.
