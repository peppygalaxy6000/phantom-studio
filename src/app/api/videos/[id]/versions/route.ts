import { videos } from "@/server/repo";
import { body, fail, ok, route } from "@/server/http";
import { mustVideo, withJob } from "../../_lib/cards";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  const v = mustVideo((await params).id);
  return ok(videos.versions(v.id));
});

/** POST { versionId } → restore (current storyboard is snapshotted first, so restore is undoable). */
export const POST = route(async (req: Request, { params }: Ctx) => {
  const v = mustVideo((await params).id);
  const { versionId } = await body<{ versionId?: string }>(req);
  if (!versionId) return fail("versionId is required");
  const r = videos.restore(v.id, versionId);
  return r ? ok(withJob(r)) : fail("Version not found", 404);
});
