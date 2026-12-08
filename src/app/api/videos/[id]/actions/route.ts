import { integrations, jobs, videos } from "@/server/repo";
import { body, fail, ok, route } from "@/server/http";
import type { JobKind } from "@/lib/types";
import { mustVideo, withJob } from "../../_lib/cards";

const LABEL: Partial<Record<JobKind, string>> = {
  "video.ai_edit": "Editing with AI…",
  "video.regenerate": "Regenerating…",
  "video.reedit": "Re-editing the final cut…",
  "meta.publish": "Publishing to Meta (paused)…",
  "video.plan": "Writing script & storyboard…",
  "video.render": "Generating videos…",
};

/** POST { kind, payload } → enqueues an agentic action on this video. */
export const POST = route(async (req: Request, { params }: { params: Promise<{ id: string }> }) => {
  const v = mustVideo((await params).id);
  const b = await body<{ kind?: JobKind; payload?: Record<string, unknown>; label?: string }>(req);
  if (!b.kind || !(b.kind in LABEL)) return fail("Unknown action");
  const payload = b.payload ?? {};
  if (b.kind === "video.ai_edit" && !String(payload.instruction ?? "").trim()) return fail("Tell the AI what to change");
  if (b.kind === "video.regenerate" && !payload.target) return fail("Say what to regenerate");
  if (b.kind === "video.reedit" && !v.outputAssetId) return fail("There is no final cut to re-edit yet");
  if (b.kind === "meta.publish") {
    if (!integrations.get("meta", v.brandId)) return fail("Connect Meta first (Brain → Connections)", 409);
    if (!v.outputAssetId) return fail("Finish the video before publishing");
    if (!String(payload.adSetId ?? "").trim()) return fail("Ad set ID is required");
    payload.videoId = v.id;
  }
  const job = jobs.enqueue(b.kind, { brandId: v.brandId, videoId: v.id, payload, label: b.label ?? LABEL[b.kind] });
  return ok({ job, video: withJob(videos.get(v.id)!) }, 201);
});
