import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { phantomHome, repoRoot } from "@/server/paths";
import { ok, route } from "@/server/http";
import { PHANTOM_REPO_URL } from "@/lib/constants";

function readVersion(): string {
  try {
    return JSON.parse(fs.readFileSync(path.join(repoRoot(), "package.json"), "utf8")).version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

export const GET = route(async () =>
  ok({ home: phantomHome(), version: readVersion(), repoUrl: PHANTOM_REPO_URL, platform: process.platform, node: process.version, arch: os.arch() }),
);
