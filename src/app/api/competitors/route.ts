// GET /api/competitors?brandId — competitors (Brain items) with their ads + a summary for the Competitors page.
import { ok, fail, route } from "@/server/http";
import { competitorsView } from "@/server/views";

export const GET = route(async (req: Request) => {
  const brandId = new URL(req.url).searchParams.get("brandId");
  if (!brandId) return fail("brandId is required");
  return ok(competitorsView(brandId));
});
