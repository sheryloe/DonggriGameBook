import { createServer as createNetServer } from "node:net";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { createServer as createViteServer } from "vite";

const ROOT = resolve(import.meta.dirname, "..");
const HOST = "127.0.0.1";
const CONFIG = resolve(ROOT, "apps/toss/vite.config.ts");
const listen = (server, port = 0) => new Promise((ok, fail) => { server.once("error", fail); server.listen(port, HOST, () => ok(server.address())); });
const close = (server) => new Promise((ok, fail) => { if (!server.listening) return ok(); server.close((error) => error ? fail(error) : ok()); });
const probe = createNetServer();
const address = await listen(probe);
const port = Number(address.port);
await close(probe);
let vite;
let audit = null;
try {
  vite = await createViteServer({ configFile: CONFIG, logLevel: "silent", server: { host: HOST, port, strictPort: true } });
  await vite.listen();
  const baseUrl = `http://${HOST}:${port}`;
  const deadline = Date.now() + 30_000;
  let ready = false;
  while (Date.now() < deadline) {
    try { const response = await fetch(`${baseUrl}/part.html?part=P1&qaReset=1`); if (response.ok) { ready = true; break; } } catch {}
    await new Promise((ok) => setTimeout(ok, 100));
  }
  if (!ready) throw new Error("vite_readiness_timeout");
  audit = await new Promise((ok, fail) => {
    const child = spawn(process.execPath, [resolve(ROOT, "scripts/audit-part1-effect-accessibility.mjs"), `--base-url=${baseUrl}`], { cwd: ROOT, stdio: "inherit", windowsHide: true });
    child.once("error", fail);
    child.once("exit", (code, signal) => ok({ code, signal }));
  });
  if (audit.code !== 0 || audit.signal) throw new Error(`effect_audit_failed:${audit.code}:${audit.signal ?? "none"}`);
} finally {
  await vite?.close().catch(() => undefined);
}
if (vite?.httpServer?.listening) throw new Error("owned_vite_server_orphaned");
console.log(JSON.stringify({ schema: "donggrol.part1.effect_accessibility_self_host.v1", pass: true, port, audit, owned_server_closed: true }, null, 2));
