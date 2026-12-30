import fs from "node:fs/promises";
import path from "node:path";
import { safeFilePath, sha256 } from "./migration-lib.mjs";
const [originArg, directory] = process.argv.slice(2);
if (!originArg || !directory || !process.env.LAI_LEGACY_ADMIN_TOKEN) throw new Error("Usage: node scripts/export-legacy.mjs <old-site-origin> <private-backup-directory>; supply LAI_LEGACY_ADMIN_TOKEN in the terminal environment.");
const origin = new URL(originArg);
if (origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/") throw new Error("Use the old site's HTTPS origin only.");
const endpoint = new URL("/api/admin/migration", origin);
const headers = { authorization: `Bearer ${process.env.LAI_LEGACY_ADMIN_TOKEN}` };
async function download(url) {
  const response = await fetch(url, { headers, redirect: "error", signal: AbortSignal.timeout(120000) });
  if (!response.ok) throw new Error(`Legacy export failed (${response.status}); sign in as the institute administrator and check the export endpoint.`);
  return response;
}
const snapshot = await (await download(endpoint)).json();
if (snapshot.version !== 1 || !Array.isArray(snapshot.applications) || !Array.isArray(snapshot.courseContent)) throw new Error("Unexpected legacy export.");
await fs.mkdir(directory, { recursive: true });
// Do not overwrite a previous backup.
await fs.writeFile(path.join(directory, "snapshot.json"), JSON.stringify(snapshot, null, 2), { flag: "wx", mode: 0o600 });
const keys = [...new Set([...snapshot.applications.map(a => a.photoKey), ...snapshot.courseContent.map(c => c.fileKey)].filter(Boolean))].sort();
const files = [];
for (const key of keys) {
  const url = new URL(endpoint); url.searchParams.set("file", key);
  const response = await download(url), bytes = Buffer.from(await response.arrayBuffer());
  const destination = safeFilePath(path.join(directory, "files"), key);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.writeFile(destination, bytes, { flag: "wx", mode: 0o600 });
  files.push({ key, size: bytes.length, sha256: sha256(bytes), contentType: response.headers.get("content-type") || "application/octet-stream" });
}
await fs.writeFile(path.join(directory, "manifest.json"), JSON.stringify({ version: 1, files }, null, 2), { flag: "wx", mode: 0o600 });
console.log(`Backup completed: ${snapshot.applications.length} applications and ${files.length} files. Keep this directory private.`);
