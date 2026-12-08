import fs from "node:fs";
import path from "node:path";
import { brands, getSettings, setSettings } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import { phantomHome } from "@/server/paths";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  const b = brands.get((await params).id);
  return b ? ok(b) : fail("Brand not found", 404);
});
export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const b = brands.update((await params).id, await body(req));
  return b ? ok(b) : fail("Brand not found", 404);
});
export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const id = (await params).id;
  const b = brands.get(id);
  if (!b) return fail("Brand not found", 404);
  brands.remove(id);
  fs.rmSync(path.join(phantomHome(), "brands", b.slug), { recursive: true, force: true });
  if (getSettings().activeBrandId === id) setSettings({ activeBrandId: brands.list()[0]?.id ?? null });
  return ok({ ok: true });
});
