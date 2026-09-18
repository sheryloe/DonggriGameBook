import { spawn } from "node:child_process";
import { createServer as createNetServer } from "node:net";
import { resolve } from "node:path";
import { createServer as createViteServer } from "vite";

const ROOT = resolve(import.meta.dirname, "..");
const HOST = "127.0.0.1";
const CONFIG = resolve(ROOT, "apps/toss/vite.config.ts");

const listenNet = (server, port = 0) =>
  new Promise((resolveListen, reject) => {
    server.once("error", reject);
    server.listen(port, HOST, () => resolveListen(server.address()));
  });

const closeNet = (server) =>
  new Promise((resolveClose, reject) => {
    if (!server.listening) return resolveClose();
    server.close((error) => (error ? reject(error) : resolveClose()));
  });

async function verifyPortCollisionFailsClosed() {
  const blocker = createNetServer();
  const address = await listenNet(blocker);
  const port = Number(address.port);
  let candidate;
  let rejected = false;
  try {
    candidate = await createViteServer({
      configFile: CONFIG,
      logLevel: "silent",
      server: { host: HOST, port, strictPort: true },
    });
    await candidate.listen();
  } catch (error) {
    rejected = /EADDRINUSE|already in use|Port .* is already in use/iu.test(String(error?.message ?? error));
  } finally {
    await candidate?.close().catch(() => undefined);
    const blockerPreserved = blocker.listening;
    await closeNet(blocker);
    if (!rejected || !blockerPreserved) throw new Error("port_collision_not_failed_closed");
  }
  return { name: "owned_port_collision", rejected: true, occupied_port: port };
}

async function waitUntilReady(baseUrl) {
  const deadline = Date.now() + 30_000;
  let lastError = "not_started";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/part.html?part=P1&qaReset=1`, {
        signal: AbortSignal.timeout(2_000),
      });
      if (response.ok) return { status: response.status };
      lastError = `http_${response.status}`;
    } catch (error) {
      lastError = String(error?.message ?? error);
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 100));
  }
  throw new Error(`vite_readiness_timeout:${lastError}`);
}

const runAudit = (baseUrl) =>
  new Promise((resolveRun, reject) => {
    const child = spawn(
      process.execPath,
      [resolve(ROOT, "scripts/audit-part1-a11y-route-states.mjs"), `--base-url=${baseUrl}`],
      { cwd: ROOT, stdio: "inherit", windowsHide: true },
    );
    child.once("error", reject);
    child.once("exit", (code, signal) => resolveRun({ code, signal }));
  });

const collision = await verifyPortCollisionFailsClosed();
const portProbe = createNetServer();
const probedAddress = await listenNet(portProbe);
const requestedPort = Number(probedAddress.port);
await closeNet(portProbe);
let vite;
let ownedPort = null;
let auditResult = null;
let readiness = null;
try {
  vite = await createViteServer({
    configFile: CONFIG,
    logLevel: "silent",
    server: { host: HOST, port: requestedPort, strictPort: true },
  });
  await vite.listen();
  const address = vite.httpServer?.address();
  if (!address || typeof address === "string") throw new Error("vite_ephemeral_port_missing");
  ownedPort = address.port;
  if (ownedPort !== requestedPort) throw new Error(`vite_ephemeral_port_drift:${requestedPort}:${ownedPort}`);
  const baseUrl = `http://${HOST}:${ownedPort}`;
  readiness = await waitUntilReady(baseUrl);
  auditResult = await runAudit(baseUrl);
  if (auditResult.code !== 0 || auditResult.signal) {
    throw new Error(`route_state_audit_failed:code=${auditResult.code}:signal=${auditResult.signal ?? "none"}`);
  }
} finally {
  await vite?.close().catch(() => undefined);
}

const serverClosed = !vite?.httpServer?.listening;
if (!serverClosed) throw new Error("owned_vite_server_orphaned");
console.log(JSON.stringify({
  schema: "donggrol.part1.a11y_route_states_self_host.v1",
  pass: true,
  collision_negative: collision,
  readiness,
  audit: auditResult,
  requested_port: requestedPort,
  owned_port: ownedPort,
  owned_server_closed: serverClosed,
}, null, 2));
