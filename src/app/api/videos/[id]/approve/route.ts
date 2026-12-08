import { jobs, videos } from "@/server/repo";
import { fail, ok, route } from "@/server/http";
import { mustVideo, withJob } from "../../_lib/cards";

/** POST — user approved the storyboard + references: render the video. */
export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const v = mustVideo((await params).id);
  if (!v.storyboard?.scenes?.length) return fail("This video has no storyboard yet");
  if (v.status === "working") return fail("The agent is still working on this video");
  videos.update(v.id, { status: "approved", attention: false, error: null });
  jobs.enqueue("video.render", { brandId: v.brandId, videoId: v.id, label: "Generating videos…" });
  return ok(withJob(videos.get(v.id)!));
});
