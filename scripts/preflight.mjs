// Checks the machine before starting. Exits 1 only for hard blockers (Node too old).
import { spawnSync } from "node:child_process";

const ok = (s) => console.log(`  \x1b[32m✓\x1b[0m ${s}`);
const warn = (s) => console.log(`  \x1b[33m!\x1b[0m ${s}`);
const bad = (s) => console.log(`  \x1b[31m✗\x1b[0m ${s}`);
const has = (bin, args = ["--version"]) => {
  const r = spawnSync(bin, args, { encoding: "utf8", shell: process.platform === "win32", timeout: 15000 });
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`;
  return r.status === 0 && !/not found/i.test(out) ? out.trim().split(/\r?\n/)[0] : null;
};

export function preflight({ quiet = false } = {}) {
  if (!quiet) console.log("\n\x1b[35mPhantom Studio\x1b[0m · checking your setup\n");
  let fatal = false;
  const [maj, min] = process.versions.node.split(".").map(Number);
  if (maj > 22 || (maj === 22 && min >= 5)) ok(`Node ${process.versions.node}`);
  else {
    bad(`Node ${process.versions.node} is too old. Phantom Studio needs Node 22.5 or newer (it uses Node's built-in SQLite).`);
    console.log("      Install the LTS from https://nodejs.org, then run this again.");
    fatal = true;
  }
  const ff = has("ffmpeg", ["-version"]);
  if (ff) ok("ffmpeg");
  else {
    warn("ffmpeg not found. You can plan videos, but editing the final cut needs it.");
    const how = process.platform === "darwin" ? "brew install ffmpeg" : process.platform === "win32" ? "winget install Gyan.FFmpeg" : "sudo apt install ffmpeg";
    console.log(`      Install: ${how}`);
  }
  const agents = ["claude", "codex", "grok"].filter((c) => has(c));
  if (agents.length) ok(`Agent CLI: ${agents.join(", ")}`);
  else {
    warn("No agent CLI found. Install one and log in, then pick it in the app:");
    console.log("      Claude Code: npm i -g @anthropic-ai/claude-code   ·   Codex: npm i -g @openai/codex   ·   Grok: npm i -g @vibe-kit/grok-cli");
  }
  if (has("yt-dlp")) ok("yt-dlp (import videos from TikTok / Instagram / YouTube links)");
  else if (!quiet) warn("yt-dlp not found (optional): needed to import videos from social links.");
  console.log("");
  return !fatal;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("preflight.mjs")) {
  process.exit(preflight() ? 0 : 1);
}
