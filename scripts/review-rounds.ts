import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { contentClient, loadLocalEnv, readCatalog, sourceFiles } from "./lib/content-runtime";
import { repository, reviewHandler } from "./lib/review";
import { readLocalBatch, fileRepository } from "./lib/offline-rounds";
import { ReadingIndex } from "./lib/generation";
import { readFile } from "node:fs/promises";

async function main() {
  loadLocalEnv();
  const { values } = parseArgs({ options: { input: { type: "string" }, batch: { type: "string" }, jmdict: { type: "string" }, port: { type: "string", default: "4318" }, help: { type: "boolean" } } });
  if (values.help) { console.log("Free local review: npm run content:review -- --batch .local/questions/batch.json --jmdict /private/jmdict.json [--port 4318]\nNo API key or database credential required. Optional database review: replace --batch with --input /private/lists.import-ready.json. Binds 127.0.0.1 only; no production route."); return; }
  if ((!values.input && !values.batch) || (values.input && values.batch) || !values.jmdict) throw new Error("Specify either --batch or --input, plus --jmdict");
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error("Invalid port");
  const origin = `http://127.0.0.1:${port}`;
  const context = values.batch ? await (async () => {
    const batch = await readLocalBatch(values.batch!);
    const dictionary = new ReadingIndex(JSON.parse(await readFile(values.jmdict!, "utf8")));
    return { catalog: batch.catalog, dictionary, repo: fileRepository(values.batch!) };
  })() : await (async () => {
    const { lists, dictionary } = await sourceFiles(values.input!, values.jmdict!);
    const db = contentClient();
    return { catalog: await readCatalog(db, lists), dictionary, repo: repository(db) };
  })();
  const handler = reviewHandler(context.repo, context.catalog, context.dictionary, origin, randomBytes(32).toString("hex"), Boolean(values.batch));
  const server = createServer(async (req, res) => {
    try {
      if (req.socket.remoteAddress !== "127.0.0.1") { res.writeHead(403).end(); return; }
      const chunks: Buffer[] = []; let size = 0;
      for await (const chunk of req) {
        size += Buffer.byteLength(chunk);
        if (size > 100_000) { res.writeHead(413).end(); return; }
        chunks.push(Buffer.from(chunk));
      }
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(",") : value);
      const response = await handler(new Request(`${origin}${req.url ?? "/"}`, { method: req.method, headers, body: req.method === "POST" ? Buffer.concat(chunks).toString("utf8") : undefined }));
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(await response.text());
    } catch { res.writeHead(500, { "Cache-Control": "no-store" }).end(); }
  });
  server.requestTimeout = 15_000;
  server.on("error", () => { console.error("Cannot start local review server. Check the port and local network permissions."); process.exitCode = 1; });
  server.listen(port, "127.0.0.1", () => console.log(`${origin}/admin/rounds`));
}
main().catch(() => { console.error("Cannot start review. Check input/dictionary files and the local Supabase service-role settings."); process.exitCode = 1; });
