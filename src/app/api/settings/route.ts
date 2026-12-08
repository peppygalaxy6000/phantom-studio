import { getSettings, setSettings } from "@/server/repo";
import { ok, route, body } from "@/server/http";
import type { Settings } from "@/lib/types";

export const dynamic = "force-dynamic";
export const GET = route(async () => ok(getSettings()));
export const PATCH = route(async (req: Request) => {
  const patch = await body<Partial<Settings>>(req);
  const allowed: (keyof Settings)[] = ["agentCli", "agentModel", "setupDone", "activeBrandId", "notifications", "maxParallelJobs"];
  setSettings(Object.fromEntries(Object.entries(patch).filter(([k]) => allowed.includes(k as keyof Settings))));
  return ok(getSettings());
});
