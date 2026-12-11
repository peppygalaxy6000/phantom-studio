// GET /api/tree?brandId — products, angles and ads (ideas, live ads, Create-board videos) for the Tree map.
import { ok, fail, route } from "@/server/http";
import { treeView } from "@/server/views";

export const GET = route(async (req: Request) => {
  const brandId = new URL(req.url).searchParams.get("brandId");
  if (!brandId) return fail("brandId is required");
  return ok(treeView(brandId));
});
