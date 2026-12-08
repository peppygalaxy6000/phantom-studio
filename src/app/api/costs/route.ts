import { costs, videos } from "@/server/repo";
import { fail, ok, route } from "@/server/http";

/** GET /api/costs?brandId=… → { totals, byDay, entries }  ·  ?videoId=… → { actualUsd, estimate, entries } */
export const GET = route(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const videoId = q.get("videoId");
  const brandId = q.get("brandId");
  if (videoId) {
    const v = videos.get(videoId);
    if (!v) return fail("Video not found", 404);
    return ok({ actualUsd: v.costActualUsd, estimate: v.costEstimate, entries: costs.list({ videoId }) });
  }
  if (!brandId) return fail("brandId or videoId is required");
  const entries = costs.list({ brandId });
  const byDay: Record<string, { usd: number; credits: number }> = {};
  for (const e of entries) {
    const d = new Date(e.createdAt).toISOString().slice(0, 10);
    byDay[d] ??= { usd: 0, credits: 0 };
    byDay[d].usd += e.usd ?? 0;
    byDay[d].credits += e.credits ?? 0;
  }
  const since30 = Date.now() - 30 * 864e5;
  const last30 = entries.filter((e) => e.createdAt >= since30);
  return ok({
    totals: costs.totals(brandId),
    last30: { usd: last30.reduce((t, e) => t + (e.usd ?? 0), 0), credits: last30.reduce((t, e) => t + (e.credits ?? 0), 0) },
    byDay,
    entries: entries.slice(0, 500),
  });
});
