// Format registry: built-in skills in <repo>/skills/formats/* and user formats in $PHANTOM_HOME/formats/*.
// A format = a folder with SKILL.md whose YAML frontmatter has a `phantom:` block (see skills/formats/README.md).
import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import type { Capability, Format } from "@/lib/types";
import { CAPABILITIES } from "@/lib/types";
import { phantomHome, repoRoot } from "./paths";
import { providers } from "./repo";

export const builtinFormatsDir = () => path.join(repoRoot(), "skills", "formats");
export const userFormatsDir = () => {
  const d = path.join(phantomHome(), "formats");
  fs.mkdirSync(d, { recursive: true });
  return d;
};

export interface ParsedSkill {
  frontmatter: Record<string, unknown>;
  body: string;
}

export function parseSkill(md: string): ParsedSkill {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(md);
  if (!m) return { frontmatter: {}, body: md };
  let fm: Record<string, unknown> = {};
  try {
    fm = (YAML.parse(m[1]) as Record<string, unknown>) ?? {};
  } catch {
    fm = {};
  }
  return { frontmatter: fm, body: m[2] };
}

const caps = (v: unknown): Capability[] =>
  Array.isArray(v) ? (v.map(String).filter((c) => (CAPABILITIES as string[]).includes(c)) as Capability[]) : [];

export function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "format";
}

/** Validate + read one format folder. Returns null (with reason) when it isn't a usable format. */
export function readFormatDir(dir: string, builtin: boolean): { format: Format | null; error?: string } {
  const file = path.join(dir, "SKILL.md");
  if (!fs.existsSync(file)) return { format: null, error: "SKILL.md is missing" };
  const { frontmatter: fm, body } = parseSkill(fs.readFileSync(file, "utf8"));
  const ph = (fm.phantom ?? {}) as Record<string, unknown>;
  const slug = String(fm.name ?? path.basename(dir));
  if (!body.trim()) return { format: null, error: "SKILL.md has no body" };
  const description = String(fm.description ?? "").trim();
  return {
    format: {
      slug,
      label: String(ph.label ?? fm.name ?? slug),
      oneLiner: String(ph.oneLiner ?? description.split(/(?<=\.)\s/)[0] ?? ""),
      defaultLengthSec: Number(ph.defaultLengthSec ?? 30) || 30,
      aspect: String(ph.aspect ?? "9:16"),
      needs: caps(ph.needs),
      optional: caps(ph.optional),
      stages: Array.isArray(ph.stages) ? ph.stages.map(String) : ["script", "storyboard", "references", "video", "edit", "qc"],
      description,
      builtin,
      path: dir,
    },
  };
}

function scan(root: string, builtin: boolean): Format[] {
  if (!fs.existsSync(root)) return [];
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => readFormatDir(path.join(root, d.name), builtin).format)
    .filter((f): f is Format => !!f);
}

/** All formats; user formats override built-ins with the same slug. `missing` = needed capabilities with no key. */
export function listFormats(): Format[] {
  const have = new Set(providers.list().flatMap((p) => p.capabilities));
  const bySlug = new Map<string, Format>();
  for (const f of scan(builtinFormatsDir(), true)) bySlug.set(f.slug, f);
  for (const f of scan(userFormatsDir(), false)) bySlug.set(f.slug, f);
  return [...bySlug.values()]
    .map((f) => ({ ...f, missing: f.needs.filter((c) => !have.has(c)) }))
    .sort((a, b) => Number(b.builtin) - Number(a.builtin) || a.label.localeCompare(b.label));
}

export function getFormat(slug: string): Format | null {
  return listFormats().find((f) => f.slug === slug) ?? null;
}

export function skillPath(slug: string): string | null {
  const f = getFormat(slug);
  return f ? path.join(f.path, "SKILL.md") : null;
}

/**
 * Install a format folder (e.g. one the agent wrote in its workdir, or files the user uploaded) as a user format.
 * Validates first; overwrites an existing user format with the same slug.
 */
export function installFormat(srcDir: string): Format {
  const r = readFormatDir(srcDir, false);
  if (!r.format) throw new Error(`Not a valid format: ${r.error}`);
  const slug = slugify(r.format.slug);
  const dest = path.join(userFormatsDir(), slug);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(srcDir, dest, { recursive: true });
  const f = readFormatDir(dest, false).format!;
  return f;
}

/** Install from raw files: { "SKILL.md": "...", "references/x.md": "..." }. */
export function installFormatFiles(files: Record<string, string | Buffer>): Format {
  const skill = files["SKILL.md"];
  if (!skill) throw new Error("SKILL.md is required");
  const { frontmatter } = parseSkill(skill.toString());
  const slug = slugify(String(frontmatter.name ?? "custom-format"));
  const tmp = path.join(userFormatsDir(), `.tmp-${slug}-${Date.now()}`);
  for (const [rel, content] of Object.entries(files)) {
    const safe = path.normalize(rel).replace(/^(\.\.(\/|\\|$))+/, "");
    const p = path.join(tmp, safe);
    if (!p.startsWith(tmp)) continue;
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
  try {
    return installFormat(tmp);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

export function deleteUserFormat(slug: string): boolean {
  const dir = path.join(userFormatsDir(), slugify(slug));
  if (!fs.existsSync(dir)) return false;
  fs.rmSync(dir, { recursive: true, force: true });
  return true;
}
