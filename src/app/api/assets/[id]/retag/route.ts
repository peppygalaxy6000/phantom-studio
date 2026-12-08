import { assets, jobs } from "@/server/repo";
import { ok, fail, route } from "@/server/http";

export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const a = assets.get((await params).id);
  if (!a) return fail("Asset not found", 404);
  const job = jobs.enqueue("library.tag", { brandId: a.brandId, payload: { assetId: a.id, force: true }, label: `Tagging ${a.name}` });
  return ok(job, 202);
});
