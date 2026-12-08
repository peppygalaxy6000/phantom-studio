import { brands, costs, jobs, newId, videos } from "@/server/repo";
import { body, fail, ok, route } from "@/server/http";
import type { VideoBrief } from "@/lib/types";
import { withJob } from "./_lib/cards";

const DEFAULT_BRIEF: VideoBrief = {
  format: "",
  productId: null,
  personaId: null,
  angleId: null,
  hookIds: [],
  lengthSec: 30,
  aspect: "9:16",
  referenceVideoUrl: null,
  referenceAssetIds: [],
  notes: "",
  language: "English",
  autoQc: true,
};

/** GET /api/videos?brandId= → { videos: VideoCard[], totals: { usd, credits } } */
export const GET = route(async (req: Request) => {
  const brandId = new URL(req.url).searchParams.get("brandId");
  if (!brandId) return fail("brandId is required");
  return ok({ videos: videos.list(brandId).map(withJob), totals: costs.totals(brandId) });
});

/**
 * POST /api/videos
 * { brandId, videos: [{ title, brief }] }  — one or many (batch). Each gets a video.plan job.
 * Also accepts { brandId, title, brief } for a single video.
 */
export const POST = route(async (req: Request) => {
  const b = await body<{ brandId?: string; title?: string; brief?: Partial<VideoBrief>; videos?: { title?: string; brief: Partial<VideoBrief> }[] }>(req);
  if (!b.brandId || !brands.get(b.brandId)) return fail("Pick a brand first");
  const list = b.videos ?? (b.brief ? [{ title: b.title, brief: b.brief }] : []);
  if (!list.length) return fail("Nothing to create");
  if (list.length > 50) return fail("A batch can make at most 50 videos at once");
  for (const it of list) if (!it.brief.format) return fail("Pick a format");
  const batchId = list.length > 1 ? newId("bat_") : null;
  const created = list.map((it, i) => {
    const brief: VideoBrief = { ...DEFAULT_BRIEF, ...it.brief };
    const title = it.title?.trim() || `New video ${i + 1}`;
    const v = videos.create(b.brandId!, title, brief, batchId);
    jobs.enqueue("video.plan", { brandId: b.brandId, videoId: v.id, label: "Writing script & storyboard…" });
    return withJob(videos.get(v.id)!);
  });
  return ok({ videos: created, batchId }, 201);
});
