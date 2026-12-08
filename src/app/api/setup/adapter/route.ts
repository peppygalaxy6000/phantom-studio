// POST { providerId } → the agent reads the provider's docs and writes an adapter (job provider.adapter)
import { providers, jobs } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";

export const POST = route(async (req: Request) => {
  const b = await body<{ providerId?: string }>(req);
  const p = providers.get(b.providerId ?? "");
  if (!p) return fail("Key not found", 404);
  const job = jobs.enqueue("provider.adapter", { payload: { providerId: p.id }, label: `Writing an adapter for ${p.label}` });
  return ok(job, 202);
});
