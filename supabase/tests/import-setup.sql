-- Isolated CI database only. Preserve IDs, glosses and owner annotations.
insert into vocab(id, word, reading, meaning_en, part_of_speech) values
 ('00000000-0000-4000-8000-000000000091', '試験用語', 'しけんようご', 'existing gloss', 'owner POS');
insert into grammar(id, pattern, meaning_en, formation) values
 ('00000000-0000-4000-8000-000000000092', '〜テスト用①', 'existing grammar gloss', 'owner formation');

alter table grammar add constraint futari_fixture_reject check (pattern <> '〜テスト用②');
