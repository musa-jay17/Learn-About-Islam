import fs from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import ts from "typescript";
import { TABLES, prepareSnapshot, referencedFiles, safeFilePath, sha256 } from "./migration-lib.mjs";
const args = process.argv.slice(2), directory = args.find(a => !a.startsWith("--")), apply = args.includes("--apply");
if (!directory || !process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Usage: node scripts/import-legacy.mjs <private-backup-directory> [--apply]; set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your terminal environment. Never put this key in the app or chat.");
const url = new URL(process.env.SUPABASE_URL);
if (url.protocol !== "https:" || url.username || url.password) throw new Error("Use the existing Supabase project's HTTPS URL.");
const db = createClient(url.href, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const snapshot = JSON.parse(await fs.readFile(path.join(directory, "snapshot.json"), "utf8"));
const manifest = JSON.parse(await fs.readFile(path.join(directory, "manifest.json"), "utf8"));
const users = [];
for (let page = 1; ; page++) {
  const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) throw new Error("Could not verify existing Supabase accounts.");
  users.push(...data.users);
  if (data.users.length < 1000) break;
}
const catalogSource = await fs.readFile(new URL("../lib/programs.ts", import.meta.url), "utf8");
const moduleCode = ts.transpile(catalogSource, { module: ts.ModuleKind.CommonJS });
const catalogModule = { exports: {} };
new Function("exports", "module", moduleCode)(catalogModule.exports, catalogModule);
const identityMapPath = args.find(arg => arg.startsWith('--identity-map='))?.slice('--identity-map='.length);
const identityMap = identityMapPath ? JSON.parse(await fs.readFile(identityMapPath, 'utf8')) : {};
const { data, deactivatedEnrollments, relinkedRecords } = prepareSnapshot(snapshot, users, catalogModule.exports.programs, { identityMap });
const expected = referencedFiles(data), listed = new Map(manifest.files.map(f => [f.key, f]));
let totalBytes = 0;
for (const key of expected) {
  const item = listed.get(key);
  if (!item) throw new Error("The backup is missing a referenced file.");
  const bytes = await fs.readFile(safeFilePath(path.join(directory, "files"), key));
  if (bytes.length !== item.size || sha256(bytes) !== item.sha256) throw new Error("A backup file failed its integrity check.");
  if (bytes.length > 50 * 1024 * 1024) throw new Error("A legacy file exceeds the free plan's 50 MB file limit. Replace it with an HTTPS resource link or a smaller file before migrating.");
  totalBytes += bytes.length;
}
if (totalBytes > 1024 * 1024 * 1024) throw new Error("The legacy files exceed the free plan's 1 GB storage allowance.");
const hash = sha256(JSON.stringify({ data, files: expected.map(key => ({ key, sha256: listed.get(key).sha256 })) }));
const preflight = await db.rpc("lai_import_preflight", { p_hash: hash });
if (preflight.error) throw new Error("Import preflight failed. Apply both SQL migrations and verify service-role access.");
if (preflight.data?.imported) { console.log("This exact backup was already imported; no changes made."); process.exit(0); }
if (!preflight.data?.empty) throw new Error("The destination already contains LAI records. Import refused to prevent overwriting current data.");
if (totalBytes + Number(preflight.data?.storageBytes ?? 0) > 1024 * 1024 * 1024) throw new Error("This upload would exceed the free storage allowance.");
console.log(JSON.stringify({ mode: apply ? "apply" : "preflight-only", rows: Object.fromEntries(TABLES.map(t => [t, data[t].length])), files: expected.length, bytes: totalBytes, deactivatedEnrollments, relinkedRecords }, null, 2));
if (!apply) { console.log("No data was changed. Review the counts, then rerun with --apply."); process.exit(0); }
for (const key of expected) {
  const item = listed.get(key), bytes = await fs.readFile(safeFilePath(path.join(directory, "files"), key));
  const { error } = await db.storage.from("lai-private").upload(key, bytes, { contentType: item.contentType, upsert: false });
  if (error) {
    const existing = await db.storage.from("lai-private").download(key);
    if (existing.error || sha256(Buffer.from(await existing.data.arrayBuffer())) !== item.sha256) throw new Error("A file upload failed or conflicts with an existing object. No database records were imported.");
  }
}
const result = await db.rpc("lai_import_legacy", { p_hash: hash, p_data: data });
if (result.error) throw new Error("Transactional database import failed. Existing records were not overwritten; retain the backup and retry after resolving the schema or data error.");
console.log("Database import committed. Verify all role workflows on the Cloudflare preview before directing users to it.");
