import http from "node:http";
import { spawn, execFile } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { transform } from "esbuild";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = Number(process.env.PORT ?? 3000);
const DAYS = 12;
const KINDS = ["test", "puzzle", "custom"] as const;
const TIMEOUT_MS = 5 * 60_000;
const MARKER = "__AOC_RESULT__";

const pad = (d: number) => String(d).padStart(2, "0");
const solutionPath = (d: number) => path.join(ROOT, "solutions", `day${pad(d)}.ts`);
const inputPath = (d: number, k: string) => path.join(ROOT, "inputs", `day${pad(d)}`, `${k}.txt`);

function parseDay(v: unknown): number {
  const d = Number(v);
  if (!Number.isInteger(d) || d < 1 || d > DAYS) throw new HttpError(400, "bad day");
  return d;
}
function parseKind(v: unknown): string {
  if (!KINDS.includes(v as never)) throw new HttpError(400, "bad kind");
  return v as string;
}
class HttpError extends Error {
  constructor(public status: number, msg: string) { super(msg); }
}

async function readBody(req: http.IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

function runSolution(day: number, part: number, file: string) {
  return new Promise<{ ok: boolean; result?: string; ms?: number; logs: string; error?: string }>((resolve) => {
    const child = spawn(process.execPath, ["--import", "tsx", "src/runner.ts", String(day), String(part), file], { cwd: ROOT });
    let stdout = "", stderr = "";
    const timer = setTimeout(() => child.kill(), TIMEOUT_MS);
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", () => {
      clearTimeout(timer);
      const i = stdout.lastIndexOf(MARKER);
      if (i >= 0) {
        const parsed = JSON.parse(stdout.slice(i + MARKER.length).trim());
        resolve({ ok: true, ...parsed, logs: stdout.slice(0, i).trim() });
      } else {
        resolve({ ok: false, logs: stdout.trim(), error: stderr.trim() || "Process exited without a result (timeout?)" });
      }
    });
  });
}

async function api(req: http.IncomingMessage, url: URL): Promise<unknown> {
  const p = url.pathname;
  if (req.method === "GET" && p === "/api/days") {
    return { days: DAYS, kinds: KINDS };
  }
  let m = p.match(/^\/api\/input\/(\d+)\/(\w+)$/);
  if (m) {
    const file = inputPath(parseDay(m[1]), parseKind(m[2]));
    if (req.method === "GET") {
      return { text: await fs.readFile(file, "utf8").catch(() => "") };
    }
    if (req.method === "PUT") {
      const { text } = JSON.parse(await readBody(req));
      await fs.mkdir(path.dirname(file), { recursive: true });
      await fs.writeFile(file, String(text), "utf8");
      return { ok: true };
    }
  }
  if (req.method === "POST" && p === "/api/run") {
    const { day, part, kind } = JSON.parse(await readBody(req));
    const d = parseDay(day), k = parseKind(kind);
    if (part !== 1 && part !== 2) throw new HttpError(400, "bad part");
    const file = inputPath(d, k);
    await fs.access(file).catch(() => { throw new HttpError(400, `No ${k} input saved for day ${d}`); });
    return runSolution(d, part, file);
  }
  if (req.method === "POST" && p === "/api/open") {
    const { day } = JSON.parse(await readBody(req));
    const file = solutionPath(parseDay(day));
    // shell: true so Windows resolves code.cmd; path comes from a validated integer
    await new Promise<void>((res, rej) =>
      execFile("code", [`"${file}"`], { shell: true }, (err) => (err ? rej(new HttpError(500, `Could not launch 'code': ${err.message}`)) : res())));
    return { ok: true };
  }
  throw new HttpError(404, "not found");
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith("/api/")) {
      const out = await api(req, url);
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(out));
    } else if (url.pathname === "/client.js") {
      const src = await fs.readFile(path.join(ROOT, "src", "client.ts"), "utf8");
      const { code } = await transform(src, { loader: "ts", target: "es2022" });
      res.writeHead(200, { "content-type": "text/javascript" }).end(code);
    } else if (url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html" }).end(await fs.readFile(path.join(ROOT, "public", "index.html")));
    } else if (url.pathname === "/style.css") {
      res.writeHead(200, { "content-type": "text/css" }).end(await fs.readFile(path.join(ROOT, "public", "style.css")));
    } else throw new HttpError(404, "not found");
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify({ error: (e as Error).message }));
  }
});

// Bind to localhost only: this server can write files and launch processes.
server.listen(PORT, "127.0.0.1", () => console.log(`AoC runner: http://localhost:${PORT}`));
