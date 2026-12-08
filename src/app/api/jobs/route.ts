import { jobs } from "@/server/repo";
import { ok, route } from "@/server/http";
import type { Job } from "@/lib/types";

/** GET /api/jobs?brandId=&videoId=&status=queued,running&limit= */
export const GET = route(async (req: Request) => {
  const q = new URL(req.url).searchParams;
  const status = q.get("status")?.split(",").filter(Boolean) as Job["status"][] | undefined;
  return ok(
    jobs.list({
      brandId: q.get("brandId") ?? undefined,
      videoId: q.get("videoId") ?? undefined,
      status,
      limit: Number(q.get("limit") ?? 100),
    }),
  );
});
