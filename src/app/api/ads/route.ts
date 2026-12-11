// GET /api/ads?brandId · POST /api/ads — ads on the Tree map (ideas, live ads).
import { ads, brands } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import { AD_STATUSES, type Ad } from "@/lib/types";

export const GET = route(async (req: Request) => {
  const brandId = new URL(req.url).searchParams.get("brandId");
  if (!brandId) return fail("brandId is required");
  return ok(ads.list(brandId));
});

export const POST = route(async (req: Request) => {
  const b = await body<Partial<Ad>>(req);
  if (!b.brandId || !brands.get(b.brandId)) return fail("Valid brandId is required");
  if (!b.title?.trim()) return fail("Title is required");
  if (b.status && !AD_STATUSES.includes(b.status)) return fail("Unknown status");
  const { brandId, title, ...rest } = b;
  return ok(ads.create({ ...rest, brandId, title: title.trim(), source: b.source ?? "manual" }), 201);
});
