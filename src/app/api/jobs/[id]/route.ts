import { jobs } from "@/server/repo";
import { fail, ok, route } from "@/server/http";

export const GET = route(async (_req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const j = jobs.get((await params).id);
  return j ? ok(j) : fail("Job not found", 404);
});
