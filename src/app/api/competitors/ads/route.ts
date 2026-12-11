// POST /api/competitors/ads — add (or update, same libraryUrl) one competitor ad by hand.
import { brain, competitorAds } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import type { CompetitorAd } from "@/lib/types";

const daysSince = (d: string) => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000));

export const POST = route(async (req: Request) => {
  const b = await body<Partial<CompetitorAd>>(req);
  const comp = b.competitorId ? brain.get(b.competitorId) : null;
  if (!comp || comp.section !== "competitor") return fail("Valid competitorId is required");
  if (!b.hook?.trim() && !b.libraryUrl?.trim()) return fail("Add at least the hook or the ad's link");
  const startDate = b.startDate && /^\d{4}-\d{2}-\d{2}$/.test(b.startDate) ? b.startDate : null;
  const ad = competitorAds.upsert({
    brandId: comp.brandId,
    competitorId: comp.id,
    libraryUrl: b.libraryUrl?.trim() || null,
    startDate,
    daysRunning: typeof b.daysRunning === "number" ? b.daysRunning : startDate ? daysSince(startDate) : null,
    active: b.active ?? true,
    format: b.format?.trim() ?? "",
    hook: b.hook?.trim() ?? "",
    copy: b.copy ?? "",
    platforms: Array.isArray(b.platforms) ? b.platforms.map(String) : [],
    notes: b.notes ?? "",
  });
  return ok(ad, 201);
});
