import { jobs } from "@/server/repo";
import { fail, ok, route } from "@/server/http";

/** Re-run a failed/cancelled job with the same payload (a new job, so history is kept). */
export const POST = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const j = jobs.get((await params).id);
  if (!j) return fail("Job not found", 404);
  if (j.status === "queued" || j.status === "running") return fail("This job is still running.", 409);
  const n = jobs.enqueue(j.kind, { brandId: j.brandId, videoId: j.videoId, payload: j.payload, label: j.label.replace(/^Retry: /, "") });
  return ok(n, 201);
});
