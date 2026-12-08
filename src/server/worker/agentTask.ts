// Runs one agent task for a job: prepares the workdir (TASK.md, CLAUDE.md/AGENTS.md, the `phantom` shim),
// runs the user's CLI, streams its output into the job log.
import fs from "node:fs";
import path from "node:path";
import type { Job } from "@/lib/types";
import { brands, getSettings, jobs } from "@/server/repo";
import { phantomHome, repoRoot } from "@/server/paths";
import { runAgent } from "@/server/agent";
import { UserFacingError } from "./pipeline";

export function workdirFor(jobId: string, sub = "") {
  const d = path.join(phantomHome(), "work", jobId, sub);
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function toolReference(): string {
  const p = path.join(repoRoot(), "docs", "TOOL.md");
  return fs.existsSync(p) ? fs.readFileSync(p, "utf8") : "Run `./phantom help` for the command list.";
}

/** Write `phantom` (POSIX) and `phantom.cmd` (Windows) shims that run bin/ps.ts with the job's env baked in. */
export function writeShims(dir: string, env: Record<string, string>) {
  const repo = repoRoot();
  const tsxCli = path.join(repo, "node_modules", "tsx", "dist", "cli.mjs");
  const tsconfig = path.join(repo, "tsconfig.json");
  const entry = path.join(repo, "bin", "ps.ts");
  const node = process.execPath;
  const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;
  const sh = [
    "#!/bin/sh",
    ...Object.entries(env).map(([k, v]) => `export ${k}=${q(v)}`),
    `exec ${q(node)} --disable-warning=ExperimentalWarning ${q(tsxCli)} --tsconfig ${q(tsconfig)} ${q(entry)} "$@"`,
    "",
  ].join("\n");
  fs.writeFileSync(path.join(dir, "phantom"), sh, { mode: 0o755 });
  const cmd = [
    "@echo off",
    ...Object.entries(env).map(([k, v]) => `set "${k}=${v}"`),
    `"${node}" --disable-warning=ExperimentalWarning "${tsxCli}" --tsconfig "${tsconfig}" "${entry}" %*`,
    "",
  ].join("\r\n");
  fs.writeFileSync(path.join(dir, "phantom.cmd"), cmd);
}

const RULES = `## House rules (always)
- Every studio read/write goes through the \`./phantom\` tool in this folder (it prints JSON). Never edit the studio database or the files in the studio data folder directly.
- Facts only come from the Brain, pages you fetch, and files you're given. Never invent claims, prices, reviews, ingredients, stats, testimonials, guarantees or results. When something is unknown, leave it out.
- Nobody is watching to answer questions. Don't ask; decide, and mention assumptions in your final message.
- Scratch files go in this folder only.
- When a \`./phantom\` command returns {"error": …}, read the message, fix the cause and retry. If it says a provider/key is missing, don't retry: report it.
- End with a 2–5 line plain summary of what you did.`;

export interface AgentTaskCtx {
  job: Job;
  signal: AbortSignal;
}

/**
 * Run the agent on `task` (markdown). Returns the agent's final message.
 * `sub` lets one job run several agent steps in separate subfolders (e.g. plan, then QC).
 */
export async function runAgentTask(
  { job, signal }: AgentTaskCtx,
  task: string,
  opts: { sub?: string; timeoutMs?: number; addDirs?: string[] } = {},
): Promise<{ finalText: string; dir: string }> {
  const settings = getSettings();
  if (!settings.agentCli)
    throw new UserFacingError("No AI agent selected. Open Settings → Agent and pick Claude Code, Codex or Grok (it must be installed and logged in).");
  const dir = workdirFor(job.id, opts.sub ?? "");
  const env: Record<string, string> = {
    PHANTOM_HOME: phantomHome(),
    PHANTOM_REPO: repoRoot(),
    PS_JOB_ID: job.id,
    PS_VIDEO_ID: job.videoId ?? "",
    PS_BRAND_ID: job.brandId ?? "",
  };
  writeShims(dir, env);
  const brand = job.brandId ? brands.get(job.brandId) : null;
  const doc = `# Your task\n\n${task.trim()}\n\n${RULES}\n\n---\n\n# Tool reference: ./phantom\n\n${toolReference()}\n`;
  fs.writeFileSync(path.join(dir, "TASK.md"), doc);
  const pointer = `You are the production agent inside Phantom Studio${brand ? ` working for the brand "${brand.name}"` : ""}.\nYour full task and the tool reference are in TASK.md in this folder. Read all of TASK.md before doing anything.\n`;
  fs.writeFileSync(path.join(dir, "CLAUDE.md"), pointer);
  fs.writeFileSync(path.join(dir, "AGENTS.md"), pointer);

  const addDirs = [path.join(repoRoot(), "skills"), path.join(phantomHome(), "formats"), ...(brand ? [path.join(phantomHome(), "brands", brand.slug)] : []), ...(opts.addDirs ?? [])].filter(
    (d) => fs.existsSync(d),
  );
  jobs.log(job.id, job.videoId, "system", `Agent: ${settings.agentCli}${settings.agentModel ? ` (${settings.agentModel})` : ""} · workdir ${dir}`);
  const r = await runAgent({
    cli: settings.agentCli,
    model: settings.agentModel,
    cwd: dir,
    instruction:
      "Read TASK.md in the current folder and complete the task it describes, start to finish, using ./phantom for every studio read and write. Don't stop to ask questions.",
    env,
    addDirs,
    signal,
    timeoutMs: opts.timeoutMs ?? 30 * 60 * 1000,
    onLine: (line, stream) => jobs.log(job.id, job.videoId, stream, line),
  });
  if (r.cancelled) throw new Error("Cancelled");
  if (r.timedOut) throw new UserFacingError("The agent ran out of time on this step. Try again, or split the request into smaller steps.");
  if (r.exitCode !== 0) {
    const tail = r.finalText.trim().split("\n").slice(-3).join(" ");
    const login = /log ?in|auth|unauthori[sz]ed|api key|credit balance|rate limit|usage limit/i.test(tail);
    throw new UserFacingError(
      login
        ? `The agent CLI (${settings.agentCli}) refused to run: ${tail.slice(0, 300)}. Check it's logged in (Settings → Agent → Test).`
        : `The agent stopped with an error: ${tail.slice(0, 400) || `exit code ${r.exitCode}`}`,
    );
  }
  return { finalText: r.finalText, dir };
}
