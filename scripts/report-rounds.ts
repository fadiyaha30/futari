import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { resolve, relative, isAbsolute } from "node:path";
import { readLocalBatch } from "./lib/offline-rounds";
import { coverage } from "./lib/coverage";
import { privateJson } from "./lib/content-runtime";
import { RoundRow } from "../src/lib/game/content";
import { ja } from "../src/lib/copy/ja";

async function main() {
  const { values } = parseArgs({ options: { batch: { type: "string" }, output: { type: "string" }, help: { type: "boolean" } } });
  if (values.help) { console.log("npm run content:report -- --batch .local/questions/batch.json --output .local/questions/report\nWrites private coverage JSON and readable Markdown. Draft/candidate presence does not mean approved or practised."); return; }
  if (!values.batch || !values.output) throw new Error("Missing flags");
  const rel = relative(resolve(".local"), resolve(values.output));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error("Private output required");
  const batch = await readLocalBatch(values.batch), c = coverage(batch), a = ja.admin;
  const lines = [`# ${a.title}`, "", `Drafts: ${c.drafts}; approved: ${c.approved}.`, `Vocabulary targets / Game 2 candidates: ${c.vocabulary_targets_or_g2_candidates}/${c.vocabulary_source_forms}.`, `Grammar offered: ${c.grammar_offered}/${c.grammar_source_points}.`, "", "Draft presence is not native-speaker approval or proof of session practice. Record review decisions in the local review interface, not this copy.", ""];
  for (let i = 0; i < batch.rounds.length; i++) {
    const row = batch.rounds[i], r = RoundRow.parse(row);
    lines.push(`## ${i + 1}. ${a.game(r.game)}`, "", `ID: ${r.id}; status: ${row.status}`, "");
    if (r.game === 1) {
      lines.push(`**${ja.common.readAloud}: ${r.payload.sentence}**`, "");
      r.payload.options.forEach((o, n) => lines.push(`- ${n + 1}. ${o.text} — ${n === r.payload.correctIndex ? a.correct : a.incorrect}; ${o.gloss.word}【${o.gloss.reading}】 ${o.gloss.meaning}`));
    } else if (r.game === 2) {
      lines.push(`### ${a.grammar}`, "");
      r.payload.grammar.forEach((g) => lines.push(`- ${g.pattern}: ${g.meaning}; ${a.formation}: ${batch.catalog.grammar.find((s) => s.id === g.id)?.formation}`));
      lines.push("", `### ${a.vocabulary}`, "");
      r.payload.vocab.forEach((v) => lines.push(`- ${v.word}【${v.reading}】 ${v.meaning}`));
      lines.push("", `### ${a.examples}`, "");
      for (const g of r.payload.grammar) for (const v of r.payload.vocab) lines.push(`- **${g.pattern} × ${v.word}**: ${r.payload.examples[`${g.id}:${v.id}`]}`);
    } else {
      lines.push(`**${ja.common.readAloud}: ${r.payload.prompt}**`, "", r.payload.promptEn, "");
      r.payload.choices.forEach((v) => lines.push(`- ${v.text}【${v.reading}】 ${v.meaning} — ${v.correct ? a.correct : a.incorrect}`));
    }
    lines.push("", `${a.note}: ____________________`, "");
  }
  await privateJson(`${values.output}.coverage.json`, c);
  await writeFile(`${values.output}.md`, lines.join("\n"), { mode: 0o600 });
  console.log(JSON.stringify({ ...c, missing_vocabulary_targets: c.missing_vocabulary_targets.length, missing_grammar: c.missing_grammar.length }));
}
main().catch(() => { console.error("Cannot export review report. Check --help, batch validation and ignored .local output path."); process.exitCode = 1; });
