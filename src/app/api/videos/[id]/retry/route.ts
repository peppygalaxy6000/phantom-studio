import { jobs, videos } from "@/server/repo";
import { ok, route } from "@/server/http";
import { mustVideo, withJob } from "../../_lib/cards";

/** POST → re-run the last failed job with the same payload (or plan/render if there is none). */
export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const v = mustVideo((await params).id);
  const last = jobs.list({ videoId: v.id, limit: 20 }).find((j) => j.status === "error" || j.status === "cancelled");
  if (last) {
    jobs.enqueue(last.kind, { brandId: v.brandId, videoId: v.id, payload: last.payload, label: `Retry: ${last.label}` });
  } else if (!v.storyboard) {
    jobs.enqueue("video.plan", { brandId: v.brandId, videoId: v.id, label: "Writing script & storyboard…" });
  } else {
    jobs.enqueue("video.render", { brandId: v.brandId, videoId: v.id, label: "Generating videos…" });
  }
  return ok(withJob(videos.get(v.id)!));
});
