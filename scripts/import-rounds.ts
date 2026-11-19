import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve, relative, isAbsolute } from "node:path";
import { parseArgs } from "node:util";
import { sourceFiles } from "./lib/content-runtime";
import { importEditorial, readLocalBatch, batchSql } from "./lib/offline-rounds";

async function main() {
  const { values } = parseArgs({ options: { input: { type: "string" }, source: { type: "string" }, jmdict: { type: "string" }, output: { type: "string" }, batch: { type: "string" }, sql: { type: "string" }, status: { type: "string", default: "draft" }, help: { type: "boolean" } } });
  if (values.help) { console.log("npm run content:drafts -- --input /private/authored.json --source /private/lists.json --jmdict /private/jmdict.json --output .local/questions/batch.json\nExport: --batch .local/questions/batch.json --jmdict /private/jmdict.json --sql .local/questions/drafts.sql [--status draft|approved]\nNo API keys, network calls or database writes. Existing output files are never overwritten."); return; }
  async function output(path: string, data: string) {
    const rel = relative(resolve(".local"), resolve(path));
    if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error("Output must be under .local/");
    await mkdir(dirname(resolve(path)), { recursive: true, mode: 0o700 });
    await writeFile(path, data, { flag: "wx", mode: 0o600 });
  }
  if (values.batch && values.sql && values.jmdict && !values.input && !values.output) {
    if (!["draft", "approved"].includes(values.status)) throw new Error("Invalid status");
    const batch = await readLocalBatch(values.batch);
    const { ReadingIndex } = await import("./lib/generation");
    const dictionary = new ReadingIndex(JSON.parse(await readFile(values.jmdict, "utf8")));
    await output(values.sql, batchSql(batch, values.status as "draft" | "approved", dictionary));
    console.log(JSON.stringify({ exported: batch.rounds.filter((r) => r.status === values.status).length, status: values.status, database_changed: false }));
    return;
  }
  if (!values.input || !values.source || !values.jmdict || !values.output || values.sql || values.batch) throw new Error("Check flags with --help");
  const { lists, report, dictionary } = await sourceFiles(values.source, values.jmdict);
  const batch = importEditorial(JSON.parse(await readFile(values.input, "utf8")), lists, report.sha256, dictionary);
  await output(values.output, JSON.stringify(batch, null, 2) + "\n");
  console.log(JSON.stringify({ drafts: batch.rounds.length, games: [1, 2, 3].map((game) => ({ game, count: batch.rounds.filter((r) => r.game === game).length })), approved: 0, database_changed: false }));
}
main().catch(() => { console.error("Draft import/export failed. Check --help, source/reading validation, and use a new output filename. Existing files were not overwritten."); process.exitCode = 1; });
