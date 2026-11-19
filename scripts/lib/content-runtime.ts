import { readFile, mkdir, writeFile, rename } from "node:fs/promises";
import { loadEnvFile } from "node:process";
import { resolve, relative, isAbsolute, dirname } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { Catalog, ReadingIndex, filterCatalog } from "./generation";
import { prepareLists } from "./lists";

/** Only messages created by our code may be printed by credentialed CLIs. */
export class ContentSetupError extends Error {}

export function loadLocalEnv() {
  try { loadEnvFile(".env.local"); } catch (e) { if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e; }
}
export function contentClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new ContentSetupError("Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
export type ContentClient = ReturnType<typeof contentClient>;
export async function sourceFiles(input: string, jmdict: string) {
  const [source, dict] = await Promise.all([readFile(input, "utf8"), readFile(jmdict, "utf8")]);
  const prepared = prepareLists(JSON.parse(source));
  return { ...prepared, dictionary: new ReadingIndex(JSON.parse(dict)) };
}
export async function readCatalog(db: ContentClient, lists: Parameters<typeof filterCatalog>[1]) {
  async function all(table: "vocab" | "grammar", fields: string) {
    const rows: unknown[] = [];
    for (let start = 0; ; start += 500) {
      const { data, error } = await db.from(table).select(fields).order("id").range(start, start + 499);
      if (error) throw new Error(`Cannot read ${table}; verify the local service-role key and project`);
      rows.push(...data);
      if (data.length < 500) return rows;
    }
  }
  const [vocab, grammar] = await Promise.all([all("vocab", "id,word,reading,meaning_en,part_of_speech"), all("grammar", "id,pattern,meaning_en,formation")]);
  return filterCatalog(Catalog.parse({ vocab, grammar }), lists);
}
/** Private outputs stay in ignored .local. Atomic writes do not truncate prior audit records. */
export async function privateJson(path: string, value: unknown) {
  const root = resolve(".local"), target = resolve(path), rel = relative(root, target);
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error("Content outputs must be inside .local/");
  await mkdir(dirname(target), { recursive: true, mode: 0o700 });
  const temp = `${target}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(value, null, 2) + "\n", { mode: 0o600, flag: "wx" });
  await rename(temp, target);
}
