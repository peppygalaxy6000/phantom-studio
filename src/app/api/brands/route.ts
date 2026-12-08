import { brands, getSettings, setSettings } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";

export const dynamic = "force-dynamic";
export const GET = route(async () => ok(brands.list()));
export const POST = route(async (req: Request) => {
  const b = await body<{ name?: string; website?: string }>(req);
  if (!b.name?.trim()) return fail("Brand name is required");
  const brand = brands.create(b.name.trim(), b.website?.trim() || null);
  if (!getSettings().activeBrandId) setSettings({ activeBrandId: brand.id });
  return ok(brand, 201);
});
