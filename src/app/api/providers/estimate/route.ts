import { ok, route, body } from "@/server/http";
import { estimateAsync, type GenRequest } from "@/server/providers";

/** POST a GenRequest (or { requests: GenRequest[] }) → price estimate(s). Nothing is generated. */
export const POST = route(async (req: Request) => {
  const b = await body<GenRequest | { requests: GenRequest[] }>(req);
  if ("requests" in b) return ok(await Promise.all(b.requests.map((r) => estimateAsync(r))));
  return ok(await estimateAsync(b));
});
