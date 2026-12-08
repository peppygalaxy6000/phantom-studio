import { jobs } from "@/server/repo";
import { ok, route } from "@/server/http";
import { mustVideo } from "../../_lib/cards";

/** GET ?after=<logId> → every agent/tool log line for this video, across its jobs. */
export const GET = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const v = mustVideo((await params).id);
  const after = Number(new URL(req.url).searchParams.get("after") ?? 0) || 0;
  return ok(jobs.logs({ videoId: v.id, afterId: after, limit: 2000 }));
});
