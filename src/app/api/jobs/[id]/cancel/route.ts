import { jobs, videos } from "@/server/repo";
import { fail, ok, route } from "@/server/http";

/** Queued jobs are cancelled at once; running ones are stopped by the worker within a second. */
export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const j = jobs.get((await params).id);
  if (!j) return fail("Job not found", 404);
  if (j.status !== "queued" && j.status !== "running") return ok(j);
  const wasQueued = j.status === "queued";
  const r = jobs.cancel(j.id);
  if (wasQueued && j.videoId) {
    const v = videos.get(j.videoId);
    const others = jobs.list({ videoId: j.videoId, status: ["queued", "running"] }).filter((x) => x.id !== j.id);
    if (v && v.status === "working" && !others.length)
      videos.update(v.id, { status: v.stage === "completed" ? "done" : v.storyboard ? "needs_review" : "idle", attention: false });
  }
  return ok(r);
});
