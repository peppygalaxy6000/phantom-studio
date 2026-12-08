"use client";
import { FileText, Film, ImageIcon, Music } from "lucide-react";
import type { Asset } from "@/lib/types";

export interface LibraryData {
  assets: Asset[];
  folders: string[];
}

export function formatBytes(n: number) {
  if (!n) return "—";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0;
  while (n >= 1024 && i < u.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n >= 10 || i === 0 ? 0 : 1)} ${u[i]}`;
}

export function formatDuration(s: number | null | undefined) {
  if (s == null || !isFinite(s)) return null;
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return `${m}:${String(r).padStart(2, "0")}`;
}

export function KindIcon({ kind, className, strokeWidth }: { kind: Asset["kind"]; className?: string; strokeWidth?: number }) {
  const I = kind === "video" ? Film : kind === "image" ? ImageIcon : kind === "audio" ? Music : FileText;
  return <I className={className} strokeWidth={strokeWidth} />;
}

export const SOURCE_LABEL: Record<Asset["source"], string> = {
  upload: "Upload",
  generated: "Generated",
  final: "Finished",
  broll: "B-roll",
  shopify: "Shopify",
  meta: "Meta",
  adlibrary: "Ad Library",
  link: "From link",
};

export const SOURCE_TONE: Record<Asset["source"], "neutral" | "violet" | "blue" | "green" | "amber"> = {
  upload: "neutral",
  generated: "violet",
  final: "blue",
  broll: "amber",
  shopify: "green",
  meta: "blue",
  adlibrary: "amber",
  link: "neutral",
};

/** Upload files to the active brand's library. Returns created assets. */
export async function uploadFiles(brandId: string, files: File[], opts: { folder?: string; category?: string } = {}) {
  const fd = new FormData();
  fd.append("brandId", brandId);
  if (opts.folder) fd.append("folder", opts.folder);
  if (opts.category) fd.append("category", opts.category);
  for (const f of files) fd.append("file", f);
  const res = await fetch("/api/upload", { method: "POST", body: fd });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Upload failed");
  return data as Asset[];
}
