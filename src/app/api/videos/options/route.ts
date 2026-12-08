import { assets, brain, integrations, providers } from "@/server/repo";
import { fail, ok, route } from "@/server/http";
import type { Capability } from "@/lib/types";

/**
 * GET /api/videos/options?brandId=  → everything the New video popup and the drawer pickers need
 * in one call: brain items for pickers, library images/videos, which capabilities have a key, Meta status.
 */
export const GET = route(async (req: Request) => {
  const brandId = new URL(req.url).searchParams.get("brandId");
  if (!brandId) return fail("brandId is required");
  const items = brain.list(brandId);
  const pick = (s: string) => items.filter((i) => i.section === s).map(({ id, title, body, data }) => ({ id, title, body, data }));
  const caps = new Set<Capability>();
  for (const p of providers.list()) for (const c of p.capabilities) caps.add(c);
  return ok({
    products: pick("product"),
    personas: pick("persona"),
    angles: pick("angle"),
    hooks: pick("hook"),
    images: assets.list(brandId, { kind: "image" }),
    videos: assets.list(brandId, { kind: "video" }),
    capabilities: [...caps],
    providerCount: providers.list().length,
    metaConnected: !!integrations.get("meta", brandId),
  });
});
