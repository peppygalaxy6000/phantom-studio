// Runs the user's own agent CLI (Claude Code, Codex, Grok) headless, streaming readable log lines.
// The agent works in a per-job workdir and talks to the studio through the `phantom` tool (bin/ps.ts).
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { AgentCli } from "@/lib/types";

export const AGENT_CLIS: { cli: AgentCli; label: string; install: string; login: string }[] = [
  { cli: "claude", label: "Claude Code", install: "npm i -g @anthropic-ai/claude-code", login: "claude  (then /login)" },
  { cli: "codex", label: "Codex", install: "npm i -g @openai/codex", login: "codex login" },
  { cli: "grok", label: "Grok CLI", install: "npm i -g @vibe-kit/grok-cli", login: "export GROK_API_KEY=…" },
];

export interface AgentDetect {
  cli: AgentCli;
  label: string;
  installed: boolean;
  version: string | null;
  path: string | null;
  loggedIn: boolean | null; // null = can't tell cheaply
  install: string;
  login: string;
}

const isWin = process.platform === "win32";

function which(bin: string): string | null {
  const r = spawnSync(isWin ? "where" : "which", [bin], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() || null : null;
}

export function detectAgents(): AgentDetect[] {
  return AGENT_CLIS.map(({ cli, label, install, login }) => {
    const p = which(cli);
    let version: string | null = null;
    if (p) {
      // Some wrappers exist on PATH without the real CLI behind them; trust only a clean --version.
      const r = spawnSync(cli, ["--version"], { encoding: "utf8", timeout: 15000, shell: isWin });
      const out = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
      if (r.status === 0 && out && !/not found/i.test(out)) version = out.split(/\r?\n/)[0].slice(0, 80);
    }
    let loggedIn: boolean | null = null;
    if (version && cli === "codex") {
      const r = spawnSync(cli, ["login", "status"], { encoding: "utf8", timeout: 15000, shell: isWin });
      loggedIn = r.status === 0;
    }
    if (version && cli === "grok") loggedIn = !!(process.env.GROK_API_KEY || process.env.XAI_API_KEY) || null;
    return { cli, label, installed: !!version, version, path: version ? p : null, loggedIn, install, login };
  });
}

// ─── running ────────────────────────────────────────────────────────────────
export interface RunAgentOptions {
  cli: AgentCli;
  model?: string | null;
  cwd: string;
  /** Short instruction passed on the command line; the full task lives in TASK.md / CLAUDE.md / AGENTS.md. */
  instruction: string;
  env?: Record<string, string>;
  addDirs?: string[];
  onLine?: (line: string, stream: "agent" | "tool" | "stderr") => void;
  signal?: AbortSignal;
  timeoutMs?: number;
}
export interface RunAgentResult {
  exitCode: number | null;
  finalText: string;
  costUsd: number | null;
  timedOut: boolean;
  cancelled: boolean;
}

function buildArgs(o: RunAgentOptions): string[] {
  switch (o.cli) {
    case "claude": {
      const a = [
        "-p",
        o.instruction,
        "--output-format",
        "stream-json",
        "--verbose",
        "--permission-mode",
        "acceptEdits",
        "--allowedTools",
        "Bash",
        "Read",
        "Write",
        "Edit",
        "Glob",
        "Grep",
        "WebFetch",
        "WebSearch",
        "--strict-mcp-config",
        "--setting-sources",
        "project",
        "--no-session-persistence",
      ];
      for (const d of o.addDirs ?? []) a.push("--add-dir", d);
      if (o.model) a.push("--model", o.model);
      return a;
    }
    case "codex": {
      // Network is needed (generation APIs via the phantom tool), so the sandbox is bypassed; the agent
      // is confined by its instructions to the job workdir. Approvals off for headless runs.
      const a = ["exec", "--json", "--skip-git-repo-check", "--dangerously-bypass-approvals-and-sandbox", "-C", o.cwd];
      if (o.model) a.push("-m", o.model);
      a.push(o.instruction);
      return a;
    }
    case "grok": {
      const a = ["--prompt", o.instruction, "--directory", o.cwd, "--max-tool-rounds", "200"];
      if (o.model) a.push("--model", o.model);
      return a;
    }
  }
}

function short(s: unknown, n = 300): string {
  const t = typeof s === "string" ? s : JSON.stringify(s);
  return t.length > n ? t.slice(0, n) + "…" : t;
}

/** Turn one stdout line into readable log lines + capture final text/cost. */
function parseLine(cli: AgentCli, raw: string, st: { final: string; cost: number | null }): { line: string; stream: "agent" | "tool" }[] {
  if (cli === "grok") return raw.trim() ? [{ line: raw, stream: "agent" }] : [];
  let ev: Record<string, unknown>;
  try {
    ev = JSON.parse(raw);
  } catch {
    return raw.trim() ? [{ line: raw, stream: "agent" }] : [];
  }
  const out: { line: string; stream: "agent" | "tool" }[] = [];
  if (cli === "claude") {
    const type = ev.type as string;
    if (type === "assistant") {
      const content = ((ev.message as { content?: unknown[] })?.content ?? []) as Record<string, unknown>[];
      for (const c of content) {
        if (c.type === "text" && String(c.text).trim()) out.push({ line: String(c.text).trim(), stream: "agent" });
        if (c.type === "tool_use") {
          const input = c.input as Record<string, unknown>;
          const desc =
            c.name === "Bash"
              ? `$ ${short(input.command, 400)}`
              : c.name === "Read" || c.name === "Write" || c.name === "Edit"
                ? `${c.name} ${input.file_path ?? ""}`
                : c.name === "WebFetch"
                  ? `WebFetch ${input.url ?? ""}`
                  : c.name === "WebSearch"
                    ? `WebSearch ${input.query ?? ""}`
                    : `${c.name} ${short(input, 160)}`;
          out.push({ line: desc, stream: "tool" });
        }
      }
    } else if (type === "user") {
      const content = ((ev.message as { content?: unknown[] })?.content ?? []) as Record<string, unknown>[];
      for (const c of content) {
        if (c.type === "tool_result") {
          const text = Array.isArray(c.content)
            ? (c.content as Record<string, unknown>[]).map((x) => (x.type === "text" ? x.text : `[${x.type}]`)).join(" ")
            : String(c.content ?? "");
          const first = text.trim().split("\n").slice(0, 3).join(" ⏎ ");
          if (first) out.push({ line: `${c.is_error ? "✗" : "→"} ${short(first, 300)}`, stream: "tool" });
        }
      }
    } else if (type === "result") {
      st.final = String(ev.result ?? st.final ?? "");
      if (typeof ev.total_cost_usd === "number") st.cost = ev.total_cost_usd;
      if (ev.is_error) out.push({ line: `Agent error: ${short(ev.result ?? ev.subtype, 400)}`, stream: "agent" });
    }
    return out;
  }
  // codex --json
  const type = String(ev.type ?? "");
  const item = (ev.item ?? {}) as Record<string, unknown>;
  if (type === "item.completed" || type === "item.started") {
    const it = String(item.type ?? "");
    if (it === "agent_message" && type === "item.completed") {
      st.final = String(item.text ?? "");
      out.push({ line: st.final, stream: "agent" });
    } else if (it === "reasoning" && type === "item.completed" && item.text) out.push({ line: short(item.text, 300), stream: "agent" });
    else if (it === "command_execution") {
      if (type === "item.started") out.push({ line: `$ ${short(item.command, 400)}`, stream: "tool" });
      else out.push({ line: `→ exit ${item.exit_code ?? "?"} ${short(String(item.aggregated_output ?? "").trim().split("\n").slice(0, 3).join(" ⏎ "), 300)}`, stream: "tool" });
    } else if (it === "file_change" && type === "item.completed") out.push({ line: `Edit ${short(item.changes, 200)}`, stream: "tool" });
    else if (it === "web_search" && type === "item.completed") out.push({ line: `WebSearch ${item.query ?? ""}`, stream: "tool" });
    else if (it === "error") out.push({ line: `Agent error: ${short(item.message, 300)}`, stream: "agent" });
  } else if (type === "error" || type === "turn.failed") {
    out.push({ line: `Agent error: ${short(ev.message ?? ev.error, 400)}`, stream: "agent" });
  }
  return out;
}

export function killTree(child: ChildProcess) {
  if (!child.pid || child.exitCode !== null) return;
  try {
    if (isWin) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"]);
    else process.kill(-child.pid, "SIGTERM");
  } catch {
    /* already gone */
  }
  setTimeout(() => {
    try {
      if (child.exitCode === null && !isWin && child.pid) process.kill(-child.pid, "SIGKILL");
    } catch {}
  }, 5000).unref();
}

export function runAgent(o: RunAgentOptions): Promise<RunAgentResult> {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(o.cwd, { recursive: true });
    const args = buildArgs(o);
    let child: ChildProcess;
    try {
      child = spawn(o.cli, args, {
        cwd: o.cwd,
        env: { ...process.env, ...o.env, PATH: `${o.cwd}${path.delimiter}${process.env.PATH ?? ""}` },
        detached: !isWin, // own process group → kill the whole tree on cancel
        shell: isWin, // .cmd shims on Windows
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (e) {
      return reject(e);
    }
    const st = { final: "", cost: null as number | null };
    let timedOut = false;
    let cancelled = false;
    let buf = "";
    child.stdout!.setEncoding("utf8");
    child.stdout!.on("data", (d: string) => {
      buf += d;
      let i: number;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        for (const l of parseLine(o.cli, line, st)) o.onLine?.(l.line, l.stream);
      }
    });
    let errBuf = "";
    child.stderr!.setEncoding("utf8");
    child.stderr!.on("data", (d: string) => {
      errBuf += d;
      for (const l of d.split(/\r?\n/)) if (l.trim()) o.onLine?.(l, "stderr");
    });
    const timer = o.timeoutMs
      ? setTimeout(() => {
          timedOut = true;
          killTree(child);
        }, o.timeoutMs)
      : null;
    const onAbort = () => {
      cancelled = true;
      killTree(child);
    };
    o.signal?.addEventListener("abort", onAbort);
    child.on("error", (e) => {
      if (timer) clearTimeout(timer);
      reject(new Error(`Couldn't start ${o.cli}: ${e.message}. Is it installed and on your PATH?`));
    });
    child.on("close", (code) => {
      if (timer) clearTimeout(timer);
      o.signal?.removeEventListener("abort", onAbort);
      if (buf.trim()) for (const l of parseLine(o.cli, buf, st)) o.onLine?.(l.line, l.stream);
      if (o.cli === "grok" && !st.final) st.final = "";
      resolve({
        exitCode: code,
        finalText: st.final || (code !== 0 ? errBuf.trim().slice(-2000) : ""),
        costUsd: st.cost,
        timedOut,
        cancelled,
      });
    });
  });
}

/** Tiny real prompt to prove the CLI is installed, logged in and can run headless. */
export async function testAgent(cli: AgentCli, model: string | null, cwd: string): Promise<{ ok: boolean; message: string; output: string }> {
  const lines: string[] = [];
  try {
    const r = await runAgent({
      cli,
      model,
      cwd,
      instruction: "Reply with exactly the word READY and nothing else. Do not use any tools.",
      onLine: (l) => lines.push(l),
      timeoutMs: 120_000,
    });
    const text = `${r.finalText}\n${lines.join("\n")}`;
    if (r.timedOut) return { ok: false, message: `${cli} didn't answer within 2 minutes.`, output: text };
    if (/READY/i.test(r.finalText) || (r.exitCode === 0 && /READY/.test(text)))
      return { ok: true, message: `${cli} is working.`, output: text };
    const hint = /log ?in|auth|api key|unauthor/i.test(text) ? " It looks like you need to log in." : "";
    return { ok: false, message: `${cli} ran but didn't answer as expected.${hint}`, output: text.slice(-2000) };
  } catch (e) {
    return { ok: false, message: (e as Error).message, output: lines.join("\n") };
  }
}
