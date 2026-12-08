import { jobs, videos } from "@/server/repo";
import { ok, route } from "@/server/http";
import { mustVideo, withJob } from "../../_lib/cards";

/** POST → copy brief + storyboard (renders are not copied; scenes go back to pending). */
export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const v = mustVideo((await params).id);
  const copy = videos.create(v.brandId, `${v.title} (copy)`, v.brief, v.batchId);
  if (v.storyboard) {
    const sb = structuredClone(v.storyboard);
    sb.scenes = sb.scenes.map((s) => ({ ...s, clipAssetId: null, status: s.startFrameAssetId ? "ready" : "pending", qc: null }));
    videos.update(copy.id, { storyboard: sb, stage: "references", status: "idle", costEstimate: v.costEstimate, attention: false });
  } else {
    jobs.enqueue("video.plan", { brandId: v.brandId, videoId: copy.id, label: "Writing script & storyboard…" });
  }
  return ok(withJob(videos.get(copy.id)!), 201);
});
