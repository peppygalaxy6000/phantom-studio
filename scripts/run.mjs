// `npm run dev` → node scripts/run.mjs dev   ·   `npm start` → node scripts/run.mjs start
// Runs the Next.js app and the job worker together, prefixes their output, stops both on Ctrl+C.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { preflight } from "./preflight.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const mode = process.argv[2] === "start" ? "start" : "dev";
const port = process.env.PORT || "3000";
const isWin = process.platform === "win32";
const nextBin = path.join(root, "node_modules", "next", "dist", "bin", "next");
const tsxCli = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
const env = { ...process.env, PHANTOM_REPO: root, NODE_NO_WARNINGS: "1" };

if (!preflight()) process.exit(1);

function newestMtime(dir) {
  let t = 0;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.name === "node_modules" || e.name.startsWith(".")) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else t = Math.max(t, fs.statSync(p).mtimeMs);
    }
  };
  walk(dir);
  return t;
}

if (mode === "start") {
  const buildId = path.join(root, ".next", "BUILD_ID");
  const stale = !fs.existsSync(buildId) || newestMtime(path.join(root, "src")) > fs.statSync(buildId).mtimeMs;
  if (stale) {
    console.log("Building the app (first run or after an update, takes a minute)…\n");
    const b = spawnSync(process.execPath, [nextBin, "build"], { cwd: root, env, stdio: "inherit" });
    if (b.status !== 0) process.exit(b.status ?? 1);
  }
}

const procs = [];
function launch(name, color, args) {
  const p = spawn(process.execPath, args, { cwd: root, env, stdio: ["ignore", "pipe", "pipe"] });
  const tag = `\x1b[${color}m${name.padEnd(6)}\x1b[0m│ `;
  for (const s of [p.stdout, p.stderr]) {
    let buf = "";
    s.setEncoding("utf8");
    s.on("data", (d) => {
      buf += d;
      const lines = buf.split(/\r?\n/);
      buf = lines.pop();
      for (const l of lines) if (l.trim()) process.stdout.write(tag + l + "\n");
    });
  }
  p.on("exit", (code) => {
    if (!stopping) {
      console.log(`${tag}stopped (exit ${code}). Shutting down.`);
      stop(code ?? 1);
    }
  });
  procs.push(p);
  return p;
}

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const p of procs) {
    try {
      if (isWin) spawnSync("taskkill", ["/pid", String(p.pid), "/T", "/F"]);
      else p.kill("SIGTERM");
    } catch {}
  }
  setTimeout(() => process.exit(code), 1200);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

launch("app", "35", [nextBin, mode === "dev" ? "dev" : "start", "-p", port]);
launch("worker", "36", mode === "dev" ? [tsxCli, "watch", "--clear-screen=false", "src/server/worker/main.ts"] : [tsxCli, "src/server/worker/main.ts"]);

// Open the browser once the app answers.
const url = `http://localhost:${port}`;
(async () => {
  for (let i = 0; i < 120 && !stopping; i++) {
    try {
      const r = await fetch(`${url}/api/settings`);
      if (r.ok) {
        console.log(`\n  \x1b[35mPhantom Studio is running →\x1b[0m ${url}\n`);
        if (!process.env.NO_OPEN) {
          const opener = process.platform === "darwin" ? ["open", [url]] : isWin ? ["cmd", ["/c", "start", "", url]] : ["xdg-open", [url]];
          spawn(opener[0], opener[1], { stdio: "ignore", detached: true }).unref();
        }
        return;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
})();
