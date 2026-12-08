import { jobs, videos } from "@/server/repo";
import { ok, route } from "@/server/http";
import { mustVideo, withJob } from "../../_lib/cards";

/** POST → cancel every queued/running job on this video. The worker stops the agent when it sees `cancelled`. */
export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const v = mustVideo((await params).id);
  for (const j of jobs.list({ videoId: v.id, status: ["queued", "running"] })) {
    jobs.cancel(j.id);
    jobs.log(j.id, v.id, "system", "Cancelled by user");
  }
  const back = v.stage === "completed" ? "done" : v.storyboard?.scenes?.length ? "needs_review" : "idle";
  videos.update(v.id, { status: back, attention: false });
  return ok(withJob(videos.get(v.id)!));
});
