import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { G1Response, G2Response, G3Response, instructions, type Game } from "./lib/generation";
import { ContentSetupError, contentClient, loadLocalEnv, privateJson, readCatalog, sourceFiles } from "./lib/content-runtime";
import { runBatch } from "./lib/generation-runner";

async function main() {
  loadLocalEnv();
  const { values } = parseArgs({ options: {
    game: { type: "string" }, count: { type: "string", default: "5" }, input: { type: "string" }, jmdict: { type: "string" }, execute: { type: "boolean" }, help: { type: "boolean" },
  } });
  if (values.help) {
    console.log("npm run content:generate -- --game <1|2|3> --count 5 --input /private/lists.import-ready.json --jmdict /private/jmdict.json [--execute]\nDefault: offline source/dictionary check, no API or database calls. --execute uses OPENAI_MODEL, OPENAI_API_KEY and SUPABASE_SERVICE_ROLE_KEY; writes drafts only."); return;
  }
  const game = Number(values.game) as Game, count = Number(values.count);
  if (![1, 2, 3].includes(game) || !Number.isInteger(count) || count < 1 || count > 20) throw new ContentSetupError("Specify --game 1/2/3 and --count 1–20 (start with 5)");
  if (!values.input || !values.jmdict) throw new ContentSetupError("--input and --jmdict are required");
  const { lists, report, dictionary } = await sourceFiles(values.input, values.jmdict);
  const verified = lists.vocab.filter((v) => dictionary.has(v.word, v.reading));
  const nouns = verified.filter((v) => dictionary.noun({ ...v, id: "unused" }));
  console.log(JSON.stringify({ mode: values.execute ? "generate-drafts" : "offline-check", game, requested: count, source_vocab: lists.vocab.length, verified_readings: verified.length, g1_nouns: nouns.length, grammar: lists.grammar.length, dictionary_date: dictionary.date }));
  if (!values.execute) return;
  const model = process.env.OPENAI_MODEL;
  if (!process.env.OPENAI_API_KEY || !model) throw new ContentSetupError("Configure OPENAI_API_KEY and OPENAI_MODEL in .env.local; never paste keys into chat");
  const db = contentClient(), source = await readCatalog(db, lists);
  const client = new OpenAI({ maxRetries: 0, timeout: 120_000 });
  const batchId = randomUUID(), directory = `.local/generation/${batchId}`;
  const summary = await runBatch({ game, count, source, dictionary, model, batchId, sourceDigest: report.sha256,
    async request(selected) {
      const request = { model, store: false, max_output_tokens: game === 2 ? 8000 : 4000, input: [
        { role: "system" as const, content: instructions(game) },
        { role: "user" as const, content: JSON.stringify(selected) },
      ] };
      // No unbounded retries or automatic replacement calls for invalid drafts.
      try {
        const response = game === 1
          ? await client.responses.parse({ ...request, text: { format: zodTextFormat(G1Response, "game1") } })
          : game === 2
            ? await client.responses.parse({ ...request, text: { format: zodTextFormat(G2Response, "game2") } })
            : await client.responses.parse({ ...request, text: { format: zodTextFormat(G3Response, "game3") } });
        if (response.status !== "completed" || !response.output_parsed) throw new Error("Incomplete or refused response");
        return response.output_parsed;
      } catch {
        // SDK errors can contain requests; keep private prompts and credentials out of logs.
        throw new ContentSetupError(`Generation request failed or was refused/incomplete; no automatic retry. Earlier drafts remain saved in ${directory}`);
      }
    },
    async save(row) {
      // Content-derived IDs and ignoreDuplicates preserve any already-reviewed row.
      const { data, error } = await db.from("rounds").upsert(row, { onConflict: "id", ignoreDuplicates: true }).select("id");
      if (error) throw new ContentSetupError(`Draft database save failed. Private recovery copy: ${directory}/${row.id}.json. No automatic retry.`);
      return data.length > 0;
    },
    audit: (name, record) => privateJson(`${directory}/${name}`, record),
    log: (record) => console.log(JSON.stringify(record)),
  });
  console.log(JSON.stringify(summary));
}
main().catch((error: unknown) => {
  // Never dump SDK responses, Supabase objects, source rows or environment values.
  if (error instanceof ContentSetupError) console.error(error.message);
  console.error("Generation stopped. Check required flags, local credentials, dictionary/source files and private .local/generation recovery files. No questions were approved.");
  process.exitCode = 1;
});
