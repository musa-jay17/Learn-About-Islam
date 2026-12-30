import fs from "node:fs/promises";
import path from "node:path";
const [directory] = process.argv.slice(2);
if (!directory) throw new Error("Usage: node scripts/enable-legacy-export.mjs <old-D1-site-checkout>");
const root = path.resolve(directory);
const schema = await fs.readFile(path.join(root, "db/schema.ts"), "utf8");
if (!schema.includes('sqliteTable("applications"') || !schema.includes('sqliteTable("enrollments"')) throw new Error("This is not the expected legacy D1 checkout.");
const template = await fs.readFile(new URL("../legacy-export/route.ts.template", import.meta.url), "utf8");
const route = path.join(root, "app/api/admin/migration/route.ts");
await fs.mkdir(path.dirname(route), { recursive: true });
await fs.writeFile(route, template, { flag: "wx" });
const workerPath = path.join(root, "worker/index.ts");
let worker = await fs.readFile(workerPath, "utf8");
const marker = 'const url = new URL(request.url);';
if (!worker.includes(marker)) throw new Error("The export route was added, but the legacy Worker needs manual read-only integration.");
worker = worker.replace(marker, marker + `
    // Enable only for the final, consistent migration snapshot.
    const readOnly = (env as unknown as { MIGRATION_READ_ONLY?: string }).MIGRATION_READ_ONLY === "true";
    if (readOnly && url.pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
      return Response.json({ error: "The institute is moving its learning system. Please try again shortly." }, { status: 503, headers: { "Retry-After": "300", "Cache-Control": "no-store" } });
    }
`);
await fs.writeFile(workerPath, worker);
console.log("Added administrator-only export and an optional MIGRATION_READ_ONLY guard. Build and deploy the old site normally. The read-only guard remains off until explicitly enabled.");
