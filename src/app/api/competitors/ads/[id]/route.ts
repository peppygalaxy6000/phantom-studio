import { competitorAds } from "@/server/repo";
import { ok, fail, route } from "@/server/http";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const id = (await params).id;
  if (!competitorAds.get(id)) return fail("Ad not found", 404);
  competitorAds.remove(id);
  return ok({ ok: true });
});
