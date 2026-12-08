// Server helpers for the Create API (private folder, not a route).
import { assets, jobs, videos } from "@/server/repo";
import { HttpError } from "@/server/http";
import type { Asset, Job, Video } from "@/lib/types";

export type VideoCard = Video & { job: Job | null; lastJob: Job | null };

/** The job to show on a card: the running/queued one, else the most recent. */
export function withJob(v: Video): VideoCard {
  const list = jobs.list({ videoId: v.id, limit: 20 });
  const active = list.find((j) => j.status === "running") ?? list.find((j) => j.status === "queued") ?? null;
  return { ...v, job: active, lastJob: list[0] ?? null };
}

export function mustVideo(id: string): Video {
  const v = videos.get(id);
  if (!v) throw new HttpError(404, "Video not found");
  return v;
}

/** Every asset this video produced (finals, frames, clips) — newest first. */
export function videoAssets(v: Video): Asset[] {
  return assets.list(v.brandId).filter((a) => a.videoId === v.id);
}
