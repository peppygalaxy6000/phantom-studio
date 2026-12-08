import { jobs } from "@/server/repo";
import { ok, route } from "@/server/http";

/** GET /api/jobs/:id/logs?after=<logId>  (use id "video:<videoId>" for all logs of a video) */
export const GET = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const id = (await params).id;
  const q = new URL(req.url).searchParams;
  const after = Number(q.get("after") ?? 0);
  const limit = Number(q.get("limit") ?? 1000);
  return ok(id.startsWith("video:") ? jobs.logs({ videoId: id.slice(6), afterId: after, limit }) : jobs.logs({ jobId: id, afterId: after, limit }));
});
