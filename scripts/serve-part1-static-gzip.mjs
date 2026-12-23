import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import path from "node:path";
import { createGzip } from "node:zlib";

const rootArg = process.argv.find((value) => value.startsWith("--root="));
const portArg = process.argv.find((value) => value.startsWith("--port="));
const root = path.resolve(rootArg?.slice("--root=".length) ?? "");
const stagingRoot = path.resolve(String.raw`F:\DonggriPlatform_Asset\staging\DonggrolGameBook\p1-production-builds`);
const port = Number(portArg?.slice("--port=".length) ?? 5183);
const relativeRoot = path.relative(stagingRoot, root);
if (!relativeRoot || relativeRoot.startsWith("..") || path.isAbsolute(relativeRoot)) throw new Error("static_root_outside_part1_staging");

const types = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".webp", "image/webp"],
  [".mp3", "audio/mpeg"],
]);

const server = createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url ?? "/", "http://127.0.0.1").pathname);
  const requested = path.resolve(root, `.${pathname === "/" ? "/index.html" : pathname}`);
  const relative = path.relative(root, requested);
  const target = !relative.startsWith("..") && !path.isAbsolute(relative) && existsSync(requested) && statSync(requested).isFile()
    ? requested
    : path.join(root, "index.html");
  const type = types.get(path.extname(target).toLowerCase()) ?? "application/octet-stream";
  response.setHeader("Content-Type", type);
  response.setHeader("Cache-Control", "no-store");
  const compressible = /^(?:text\/|application\/(?:javascript|json))/u.test(type);
  if (compressible && /(?:^|,)\s*gzip\s*(?:,|$)/iu.test(request.headers["accept-encoding"] ?? "")) {
    response.setHeader("Content-Encoding", "gzip");
    response.setHeader("Vary", "Accept-Encoding");
    createReadStream(target).pipe(createGzip({ level: 6 })).pipe(response);
    return;
  }
  createReadStream(target).pipe(response);
});

server.listen(port, "127.0.0.1", () => console.log(`part1 gzip static server http://127.0.0.1:${port}/ root=${root}`));
