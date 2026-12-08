"use client";
import type { Asset, BrainItem, Capability, Format, Job, Video } from "@/lib/types";
import { assetThumbUrl } from "@/lib/client";

export type VideoCard = Video & { job: Job | null; lastJob: Job | null };
export type PickItem = Pick<BrainItem, "id" | "title" | "body" | "data">;
export interface CreateOptions {
  products: PickItem[];
  personas: PickItem[];
  angles: PickItem[];
  hooks: PickItem[];
  images: Asset[];
  videos: Asset[];
  capabilities: Capability[];
  providerCount: number;
  metaConnected: boolean;
}

export const CAP_LABEL: Record<Capability, string> = {
  image: "Image generation",
  image_edit: "Image editing / references",
  video_t2v: "Text-to-video",
  video_i2v: "Image-to-video",
  video_talking: "Talking video (lip sync)",
  tts: "Voice (TTS)",
  music: "Music",
  sfx: "Sound effects",
};

/** /api/formats may return Format[] or { formats }. */
export function asFormats(d: unknown): Format[] {
  if (Array.isArray(d)) return d as Format[];
  if (d && typeof d === "object" && Array.isArray((d as { formats?: unknown }).formats)) return (d as { formats: Format[] }).formats;
  return [];
}

export function formatLabel(formats: Format[], slug: string) {
  return formats.find((f) => f.slug === slug)?.label ?? slug.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Best thumbnail for a card: explicit thumb → final → first scene frame → first reference. */
export function thumbFor(v: Video): string | null {
  const id =
    v.thumbAssetId ??
    v.outputAssetId ??
    v.storyboard?.scenes?.find((s) => s.startFrameAssetId)?.startFrameAssetId ??
    v.storyboard?.references?.find((r) => r.assetId)?.assetId ??
    null;
  return id ? assetThumbUrl(id) : null;
}

export function hookOf(v: Video): string {
  return v.storyboard?.hook || v.storyboard?.hookVariants?.[0]?.hook || "";
}

export function timeAgo(ts: number) {
  const s = Math.max(1, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function money(usd: number | null | undefined, credits?: number | null) {
  const parts: string[] = [];
  if (usd != null && usd > 0) parts.push(`$${usd < 10 ? usd.toFixed(2) : usd.toFixed(0)}`);
  if (credits != null && credits > 0) parts.push(`${Math.round(credits).toLocaleString()} cr`);
  return parts.join(" · ") || "$0";
}

/** Estimate formatter: null = the provider publishes no price, so say so instead of "$0". */
export function estimateText(usd: number | null | undefined, credits?: number | null, partial = false) {
  if (usd == null && credits == null) return "Price unknown";
  return money(usd, credits) + (partial ? " + unknown" : "");
}
export const estimatePartial = (lines: { usd: number | null; credits: number | null }[] | undefined) =>
  !!lines?.some((l) => l.usd == null && l.credits == null);

export const STATUS_META: Record<Video["status"], { label: string; tone: "neutral" | "violet" | "blue" | "green" | "amber" | "red" }> = {
  idle: { label: "Idle", tone: "neutral" },
  working: { label: "Working", tone: "violet" },
  needs_review: { label: "Needs review", tone: "blue" },
  approved: { label: "Approved", tone: "violet" },
  done: { label: "Done", tone: "green" },
  error: { label: "Error", tone: "red" },
};

export function newSceneId() {
  return "scn_" + Math.random().toString(36).slice(2, 10);
}
