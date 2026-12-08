// GET → { current, latest, updateAvailable }  (compares with the GitHub repo's package.json)
import fs from "node:fs";
import path from "node:path";
import { repoRoot } from "@/server/paths";
import { ok, route } from "@/server/http";
import { PHANTOM_REPO_RAW_PACKAGE, PHANTOM_REPO_URL } from "@/lib/constants";

const cmp = (a: string, b: string) => {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
};

export const GET = route(async () => {
  let current = "0.0.0";
  try {
    current = JSON.parse(fs.readFileSync(path.join(repoRoot(), "package.json"), "utf8")).version;
  } catch {}
  try {
    const res = await fetch(PHANTOM_REPO_RAW_PACKAGE, { signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!res.ok) return ok({ current, latest: null, updateAvailable: false, repoUrl: PHANTOM_REPO_URL, message: "Couldn't reach GitHub" });
    const latest = (await res.json()).version as string;
    return ok({ current, latest, updateAvailable: cmp(latest, current) > 0, repoUrl: PHANTOM_REPO_URL, message: null });
  } catch {
    return ok({ current, latest: null, updateAvailable: false, repoUrl: PHANTOM_REPO_URL, message: "Couldn't reach GitHub" });
  }
});
