import { brain, brands } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import { BRAIN_SECTIONS, type BrainItem, type BrainSection } from "@/lib/types";

export const GET = route(async (req: Request) => {
  const u = new URL(req.url);
  const brandId = u.searchParams.get("brandId");
  const section = u.searchParams.get("section") as BrainSection | null;
  if (!brandId) return fail("brandId is required");
  if (section && !BRAIN_SECTIONS.includes(section)) return fail("Unknown section");
  return ok(brain.list(brandId, section ?? undefined));
});

export const POST = route(async (req: Request) => {
  const b = await body<Partial<BrainItem>>(req);
  if (!b.brandId || !brands.get(b.brandId)) return fail("Valid brandId is required");
  if (!b.section || !BRAIN_SECTIONS.includes(b.section)) return fail("Valid section is required");
  if (!b.title?.trim()) return fail("Title is required");
  const item = brain.create({
    brandId: b.brandId,
    section: b.section,
    title: b.title.trim(),
    body: b.body ?? "",
    data: b.data && typeof b.data === "object" ? b.data : {},
    source: b.source ?? "manual",
    sourceUrl: b.sourceUrl ?? null,
    pinned: !!b.pinned,
  });
  return ok(item, 201);
});
