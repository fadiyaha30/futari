-- One approved sample from spec section 15. No private owner lists.
-- Options were shuffled before saving. Re-running never overwrites reviewed data.
insert into public.rounds (id, game, status, payload, generated_by, review_note, reviewed_at)
values ('f5b2c47e-f3f4-416d-bf6c-8a746993f301', 1, 'approved',
  '{"sentence": "電車が止まったので、会社に遅れました。", "options": [{"text": "電車が止まったので、会社に離れました。", "changed": [13, 15], "gloss": {"word": "離れる", "reading": "はなれる", "meaning": "to leave, to separate"}}, {"text": "電車が止まったので、会社に送れました。", "changed": [13, 15], "gloss": {"word": "送る", "reading": "おくる", "meaning": "to send"}}, {"text": "電車が止まったので、会社に遅れました。", "changed": [13, 15], "gloss": {"word": "遅れる", "reading": "おくれる", "meaning": "to be late"}}], "correctIndex": 2}'::jsonb, 'manual:spec-v0.3', 'Specification sample for Phase 3 acceptance', now())
on conflict (id) do nothing;
