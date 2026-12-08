import { brain } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import { BRAIN_SECTIONS, type BrainItem } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  const it = brain.get((await params).id);
  return it ? ok(it) : fail("Item not found", 404);
});

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const p = await body<Partial<BrainItem>>(req);
  if (p.section && !BRAIN_SECTIONS.includes(p.section)) return fail("Unknown section");
  if (p.title !== undefined && !p.title.trim()) return fail("Title can't be empty");
  const patch: Partial<Pick<BrainItem, "title" | "body" | "data" | "section" | "pinned" | "sourceUrl">> = {};
  if (p.title !== undefined) patch.title = p.title.trim();
  if (p.body !== undefined) patch.body = p.body;
  if (p.data !== undefined) patch.data = p.data;
  if (p.section !== undefined) patch.section = p.section;
  if (p.pinned !== undefined) patch.pinned = !!p.pinned;
  if (p.sourceUrl !== undefined) patch.sourceUrl = p.sourceUrl;
  const it = brain.update((await params).id, patch);
  return it ? ok(it) : fail("Item not found", 404);
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const id = (await params).id;
  if (!brain.get(id)) return fail("Item not found", 404);
  brain.remove(id);
  return ok({ ok: true });
});
