import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { prepareLists, importSql } from "./lib/lists";

async function main() {
  const { values } = parseArgs({ options: { input: { type: "string" }, report: { type: "string" }, sql: { type: "string" }, normalized: { type: "string" }, help: { type: "boolean" } }, allowPositionals: false });
  if (values.help) { console.log("npm run content:import -- --input /private/path/lists.json [--report /private/path/report.json] [--sql /private/path/import.sql] [--normalized /private/path/normalized.json]\nDefault: local validation only. SQL output is optional; no database or API calls."); return; }
  if (!values.input) throw new Error("--input is required");
  const paths = [values.input, values.report, values.sql, values.normalized].filter((p): p is string => Boolean(p)).map((p) => resolve(p));
  if (new Set(paths).size !== paths.length) throw new Error("Input and output paths must be different");
  const source = await readFile(values.input, "utf8");
  let input: unknown;
  try { input = JSON.parse(source); } catch { throw new Error("Input is not valid JSON"); }
  const { lists, report } = prepareLists(input);
  if (values.normalized) await writeFile(values.normalized, JSON.stringify(lists, null, 2) + "\n", { mode: 0o600 });
  if (values.report) await writeFile(values.report, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
  if (values.sql) await writeFile(values.sql, importSql(lists, report.sha256), { mode: 0o600 });
  console.log(JSON.stringify({ ...report, sql_generated: Boolean(values.sql), database_changed: false }, null, 2));
}
main().catch((error: unknown) => {
  // Validation paths and source entry numbers are enough; never echo private rows.
  const e = error as { issues?: { path: PropertyKey[]; message: string }[]; message?: string };
  console.error(e.issues ? e.issues.map((issue) => `${issue.path.map(String).join(".")}: ${issue.message}`).join("\n") : e.message ?? "Import failed");
  process.exitCode = 1;
});
