import { writeFile } from "node:fs/promises";
import { prepareLists, importSql } from "../lib/lists";
import { syntheticInput } from "./fixture";

const input = syntheticInput();
input.vocab.push({ ...input.vocab[0], meaning_en: "another sense", source_refs: [{ entry: 2, page: 3 }] });
input.vocab.push({ ...input.vocab[0], word: "試験'用", reading: "しけんよう", meaning_en: "literal'); drop table public.vocab; -- \\n $$", source_refs: [{ entry: 3, page: 3 }] });
input.grammar.push({ ...input.grammar[0], pattern: "〜テスト用②", meaning_en: "synthetic sense two", source_refs: [{ entry: 2, page: 4 }] });
const { lists, report } = prepareLists(input);
await writeFile("/tmp/futari-import-test.sql", importSql(lists, report.sha256));
