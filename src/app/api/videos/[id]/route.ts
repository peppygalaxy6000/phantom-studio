import { estimateVideo } from "@/server/worker/pipeline";
import fs from "node:fs";
import { assets, videos } from "@/server/repo";
import { body, ok, route } from "@/server/http";
import { absPath } from "@/server/paths";
import type { Storyboard, Video } from "@/lib/types";
import { mustVideo, videoAssets, withJob } from "../_lib/cards";
import { jobs } from "@/server/repo";

type Ctx = { params: Promise<{ id: string }> };

/** GET → { video: VideoCard, jobs, assets } */
export const GET = route(async (_req: Request, { params }: Ctx) => {
  const v = mustVideo((await params).id);
  return ok({ video: withJob(v), jobs: jobs.list({ videoId: v.id, limit: 50 }), assets: videoAssets(v) });
});

/**
 * PATCH { title?, storyboard?, attention?, brief?, versionNote? }
 * versionNote snapshots the previous storyboard. Repeated autosaves with the same note within
 * 2 minutes share one snapshot, so typing doesn't flood the history.
 */
export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const v = mustVideo((await params).id);
  const b = await body<{ title?: string; storyboard?: Storyboard; attention?: boolean; brief?: Video["brief"]; versionNote?: string }>(req);
  const patch: Parameters<typeof videos.update>[1] = {};
  if (typeof b.title === "string" && b.title.trim()) patch.title = b.title.trim();
  if (typeof b.attention === "boolean") patch.attention = b.attention;
  if (b.brief) patch.brief = { ...v.brief, ...b.brief };
  let note: string | undefined;
  if (b.storyboard) {
    patch.storyboard = b.storyboard;
    note = b.versionNote;
    if (note) {
      const last = videos.versions(v.id)[0];
      if (last && last.note === note && Date.now() - last.createdAt < 120_000) note = undefined;
    }
  }
  const updated = videos.update(v.id, patch, note)!;
  // Keep the cost estimate in step with edits (deleted hooks, added scenes…) while it's still reviewable.
  if (b.storyboard && !["generating", "editing", "completed"].includes(updated.stage)) {
    return ok(withJob(videos.update(v.id, { costEstimate: estimateVideo(updated) })!));
  }
  return ok(withJob(updated));
});

/** DELETE — removes the video, its versions, cancels jobs. Final videos stay in the Library unless ?assets=1. */
export const DELETE = route(async (req: Request, { params }: Ctx) => {
  const v = mustVideo((await params).id);
  if (new URL(req.url).searchParams.get("assets") === "1") {
    for (const a of videoAssets(v)) {
      assets.remove(a.id);
      for (const p of [a.path, a.thumbPath]) if (p) fs.rmSync(absPath(p), { force: true });
    }
  }
  videos.remove(v.id);
  return ok({ ok: true });
});
