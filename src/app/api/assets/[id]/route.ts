import fs from "node:fs";
import { assets, videos } from "@/server/repo";
import { absPath } from "@/server/paths";
import { ok, fail, route, body } from "@/server/http";
import type { Asset } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  const a = assets.get((await params).id);
  if (!a) return fail("Asset not found", 404);
  const video = a.videoId ? videos.get(a.videoId) : null;
  return ok({ ...a, video: video ? { id: video.id, title: video.title, stage: video.stage } : null });
});

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const b = await body<Partial<Pick<Asset, "name" | "folder" | "tags" | "description">>>(req);
  const patch: Partial<Pick<Asset, "name" | "folder" | "tags" | "description">> = {};
  if (typeof b.name === "string" && b.name.trim()) patch.name = b.name.trim();
  if (typeof b.folder === "string") patch.folder = b.folder.replace(/^\/+|\/+$/g, "").replace(/\/{2,}/g, "/");
  if (Array.isArray(b.tags)) patch.tags = Array.from(new Set(b.tags.map((t) => String(t).trim()).filter(Boolean)));
  if (typeof b.description === "string") patch.description = b.description;
  const a = assets.update((await params).id, patch);
  return a ? ok(a) : fail("Asset not found", 404);
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const a = assets.remove((await params).id);
  if (!a) return fail("Asset not found", 404);
  for (const p of [a.path, a.thumbPath]) {
    if (!p) continue;
    try {
      fs.rmSync(absPath(p), { force: true });
    } catch {}
  }
  return ok({ ok: true });
});
