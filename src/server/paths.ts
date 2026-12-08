import os from "node:os";
import path from "node:path";
import fs from "node:fs";

/** Root for all user data: DB, media, per-brand folders. Override with PHANTOM_HOME. */
export function phantomHome(): string {
  return process.env.PHANTOM_HOME || path.join(os.homedir(), "PhantomStudio");
}

/** Absolute path for a path stored relative to PHANTOM_HOME (assets.path). Rejects traversal. */
export function absPath(rel: string): string {
  const home = phantomHome();
  const p = path.resolve(home, rel);
  if (p !== home && !p.startsWith(home + path.sep)) throw new Error("path escapes PHANTOM_HOME");
  return p;
}

export function relPath(abs: string): string {
  return path.relative(phantomHome(), abs).split(path.sep).join("/");
}

/** <home>/brands/<slug>/<sub...> — created on demand. */
export function brandDir(brandSlug: string, ...sub: string[]): string {
  const d = path.join(phantomHome(), "brands", brandSlug, ...sub);
  fs.mkdirSync(d, { recursive: true });
  return d;
}

/** Repo root (where skills/ lives). */
export function repoRoot(): string {
  return process.env.PHANTOM_REPO || process.cwd();
}
