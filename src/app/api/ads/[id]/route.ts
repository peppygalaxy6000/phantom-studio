import { ads } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import { AD_STATUSES, type Ad } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  const a = ads.get((await params).id);
  return a ? ok(a) : fail("Ad not found", 404);
});

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const p = await body<Partial<Ad>>(req);
  if (p.status && !AD_STATUSES.includes(p.status)) return fail("Unknown status");
  if (p.title !== undefined && !p.title.trim()) return fail("Title can't be empty");
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { id: _id, brandId: _b, createdAt: _c, updatedAt: _u, ...patch } = p;
  const a = ads.update((await params).id, patch);
  return a ? ok(a) : fail("Ad not found", 404);
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const id = (await params).id;
  if (!ads.get(id)) return fail("Ad not found", 404);
  ads.remove(id);
  return ok({ ok: true });
});
