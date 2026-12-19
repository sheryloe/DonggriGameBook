import { readFileSync } from "node:fs";
import path from "node:path";

const ROUTES = [
  "/runtime-content/part1/content-index.json",
  "/runtime-content/part1/bootstrap.json",
  "/runtime-content/part1/chapters/ch02.json",
  "/runtime-content/part1/chapters/ch03.json",
  "/runtime-content/part1/chapters/ch04.json",
  "/runtime-content/part1/chapters/ch05.json",
] as const;

export function installPart1ContentFetchFixture(root = process.cwd()): void {
  const bodies = new Map(ROUTES.map((route) => [route, readFileSync(path.join(root, "public", ...route.split("/").filter(Boolean)), "utf8")]));
  Object.defineProperty(globalThis, "fetch", {
    configurable: true,
    value: async (input: string | URL | Request) => {
      const pathname = new URL(String(input), "http://part1.fixture").pathname;
      const body = bodies.get(pathname as typeof ROUTES[number]);
      return {
        ok: body !== undefined,
        status: body === undefined ? 404 : 200,
        text: async () => body ?? "",
      } as Response;
    },
  });
}
