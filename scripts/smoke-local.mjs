import { spawn } from "node:child_process";
import { once } from "node:events";
const preview = process.argv.includes("--preview");
const child = spawn(process.execPath, ["node_modules/wrangler/bin/wrangler.js", "dev", "--config", "dist/server/wrangler.json", "--local", "--port", "8791", "--ip", "127.0.0.1"], { env: { ...process.env, WRANGLER_WRITE_LOGS: "false", WRANGLER_LOG_PATH: ".wrangler/logs", MINIFLARE_REGISTRY_PATH: ".wrangler/registry", WRANGLER_SEND_METRICS: "false" }, stdio: ["ignore", "pipe", "pipe"] });
let output = "";
let readyResolve, readyReject;
const ready = new Promise((resolve, reject) => { readyResolve = resolve; readyReject = reject; });
const timeout = setTimeout(() => readyReject(new Error("Local Worker did not become ready.")), 45000);
child.on("error", readyReject);
child.on("exit", code => { if (code) readyReject(new Error("Local Worker exited before smoke tests completed.\n" + output)); });
for (const stream of [child.stdout, child.stderr]) stream.on("data", data => { output += data; if (output.includes("Ready on")) readyResolve(); });
try {
  await ready;
  for (const [route, expected] of [["/", 200], ["/administration", 200], ["/forgot-password", preview ? 302 : 200], ["/admission", preview ? 302 : 200], ["/api/student", 401], ["/api/applications", 403], ["/api/session", 401]]) {
    const response = await fetch("http://127.0.0.1:8791" + route, { redirect: "manual", signal: AbortSignal.timeout(15000) });
    const body = await response.text();
    if (response.status !== expected) throw new Error(`${route} returned ${response.status}, expected ${expected}.`);
    if (route === "/administration" && !body.includes("People committed to knowledge and service.")) throw new Error("Administration page content is missing.");
    if (route.startsWith("/api/") && !response.headers.get("cache-control")?.includes("no-store")) throw new Error("Private API cache policy is missing.");
    if (expected === 302 && response.headers.get("location") !== "https://learn-about-islam-freetown.musajay17.chatgpt.site" + route) throw new Error("Preview must retain the existing portal for account services.");
    if (route === "/" && body.includes("New website preview.") !== preview) throw new Error("Website mode does not match the expected preview/live state.");
    console.log(`${route}: ${response.status}`);
  }
  const write = await fetch("http://127.0.0.1:8791/api/applications", { method: "POST" });
  if (write.status !== (preview ? 503 : 401) || !write.headers.get("cache-control")?.includes("no-store")) throw new Error("Unauthenticated writes must be rejected.");
  console.log(`Unauthenticated write protection: ${write.status}`);
} finally {
  clearTimeout(timeout);
  child.kill("SIGTERM");
  await Promise.race([once(child, "exit"), new Promise(resolve => setTimeout(resolve, 3000))]);
}
