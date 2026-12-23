// r285: starts the part 1 dev server inside this process, runs the given commands one after another, then closes the server.
// Usage: node with_vite_r285.mjs <port> "<command>" ["<command>" ...]   ({url} in a command = the server's address; KEY=value words in front of a command become its environment)
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const [port, ...commands] = process.argv.slice(2);
const root = path.join(repo, "apps/part1");
process.chdir(root);
const server = await createServer({ root, configFile: path.join(root, "vite.config.ts"), logLevel: "error", server: { port: Number(port), strictPort: true, host: "127.0.0.1", hmr: false, watch: null } });
await server.listen();
const url = `http://127.0.0.1:${port}/`;
let failed = 0;
for (const raw of commands) {
  const env = { ...process.env }; delete env.P1_QA_OUT_DIR;
  let command = raw.replaceAll("{url}", url);
  for (let m = /^([A-Z_]+)=(\S+)\s+/.exec(command); m; m = /^([A-Z_]+)=(\S+)\s+/.exec(command)) { env[m[1]] = m[2]; command = command.slice(m[0].length); }
  console.log(`> ${raw}`);
  const code = await new Promise((done) => spawn(command, { cwd: repo, env, shell: true, stdio: "inherit" }).on("exit", done));
  if (code !== 0) failed += 1;
  console.log(`< exit ${code}`);
}
await server.close();
console.log(`server on ${port} closed, failed commands ${failed}`);
process.exit(failed ? 1 : 0);
