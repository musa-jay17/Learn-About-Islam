import { spawn } from "node:child_process";
import { once } from "node:events";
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
  for (const [route, expected] of [["/", 200], ["/administration", 200], ["/forgot-password", 200], ["/admission", 200], ["/api/student", 401], ["/api/applications", 403], ["/api/session", 401], ["/api/admin/backup", 403]]) {
    const response = await fetch("http://127.0.0.1:8791" + route, { redirect: "manual", signal: AbortSignal.timeout(15000) });
    const body = await response.text();
    if (response.headers.get('x-frame-options')!=='DENY'||response.headers.get('x-content-type-options')!=='nosniff') throw new Error('Security headers are missing.');
    if(route==='/'){
      const nonce=response.headers.get('content-security-policy')?.match(/'nonce-([a-f0-9]{32})'/)?.[1];
      if(!nonce)throw new Error('A request-specific script nonce is missing.');
      const scripts=body.match(/<script\b[^>]*>/g)||[];
      if(!scripts.length||scripts.some(tag=>!tag.includes(`nonce="${nonce}"`)))throw new Error('Framework script nonces do not match the enforced CSP.');
      console.log('CSP nonce matches rendered framework scripts');
    }
    if (response.status !== expected) throw new Error(`${route} returned ${response.status}, expected ${expected}.`);
    if (route === "/administration" && !body.includes("People committed to knowledge and service.")) throw new Error("Administration page content is missing.");
    if (route.startsWith("/api/") && !response.headers.get("cache-control")?.includes("no-store")) throw new Error("Private API cache policy is missing.");
    if (route === "/" && body.includes("New website preview.")) throw new Error("The live website must not display a preview notice.");
    console.log(`${route}: ${response.status}`);
  }
  const write = await fetch("http://127.0.0.1:8791/api/applications", { method: "POST" });
  if (write.status !== 401 || !write.headers.get("cache-control")?.includes("no-store")) throw new Error("Unauthenticated writes must be rejected.");
  console.log(`Unauthenticated write protection: ${write.status}`);
  const upload=new FormData();upload.set('contentId','1');upload.set('file',new File([new Uint8Array(10*1024*1024)],'boundary.pdf',{type:'application/pdf'}));
  const deniedUpload=await fetch('http://127.0.0.1:8791/api/student/submissions',{method:'POST',body:upload,signal:AbortSignal.timeout(15000)});
  if(deniedUpload.status!==401)throw new Error(`A 10 MB assignment request must reach authentication protection, got ${deniedUpload.status}.`);
  console.log(`10 MB multipart transport and authentication protection: ${deniedUpload.status}`);
} finally {
  clearTimeout(timeout);
  child.kill("SIGTERM");
  await Promise.race([once(child, "exit"), new Promise(resolve => setTimeout(resolve, 3000))]);
}
