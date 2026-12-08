"use client";
import { AlertTriangle, Copy, Film, MoreHorizontal, Play, RotateCcw, Sparkles, Trash2, Wand2 } from "lucide-react";
import { Badge, IconButton, Menu, cx } from "@/components/ui";
import type { Format } from "@/lib/types";
import { STATUS_META, formatLabel, hookOf, money, thumbFor, timeAgo, type VideoCard } from "./shared";

export interface CardActions {
  open: (v: VideoCard) => void;
  duplicate: (v: VideoCard) => void;
  hookVariations: (v: VideoCard) => void;
  remove: (v: VideoCard) => void;
  retry: (v: VideoCard) => void;
}

export function VideoCardView({ v, formats, actions }: { v: VideoCard; formats: Format[]; actions: CardActions }) {
  const thumb = thumbFor(v);
  const working = v.status === "working" || !!v.job;
  const hook = hookOf(v);
  const scenes = v.storyboard?.scenes ?? [];
  const ready = scenes.filter((s) => s.clipAssetId || s.brollAssetId).length;
  const progress = v.job ? Math.round((v.job.progress ?? 0) * 100) : null;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => actions.open(v)}
      onKeyDown={(e) => e.key === "Enter" && actions.open(v)}
      className={cx(
        "group relative cursor-pointer rounded-[18px] hover:z-10 focus-within:z-10 border border-white/90 bg-white/80 shadow-[var(--shadow-glass)] backdrop-blur-xl transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-glass-lg)]",
        v.attention ? "ring-attention" : "animate-fade-up",
        v.status === "error" && "border-red-200",
      )}
    >
      <div className="relative aspect-[16/10] overflow-hidden rounded-t-[17px] bg-gradient-to-br from-violet-100 via-white to-blue-50">
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={thumb} alt="" className="size-full object-cover transition duration-500 group-hover:scale-[1.03]" loading="lazy" />
        ) : (
          <div className="flex size-full items-center justify-center text-violet-300">
            <Film className="size-8" strokeWidth={1.4} />
          </div>
        )}
        {working && <div className="shimmer absolute inset-0" />}
        <div className="absolute top-2 left-2 flex gap-1.5">
          <Badge tone="neutral" className="!bg-white/85 backdrop-blur">
            {formatLabel(formats, v.brief.format)}
          </Badge>
          {v.batchId && (
            <Badge tone="violet" className="!bg-violet-100/90 backdrop-blur">
              Batch
            </Badge>
          )}
        </div>
        {v.stage === "completed" && v.outputAssetId && (
          <span className="absolute right-2 bottom-2 flex size-8 items-center justify-center rounded-full bg-white/90 text-violet-700 shadow-md backdrop-blur">
            <Play className="size-3.5 translate-x-px" fill="currentColor" />
          </span>
        )}
      </div>
        <div className="absolute top-1.5 right-1.5 z-20 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100" onClick={(e) => e.stopPropagation()}>
          <Menu
            trigger={
              <IconButton label="Video actions" className="!size-7 bg-white/90 shadow-sm backdrop-blur hover:bg-white">
                <MoreHorizontal className="size-4" />
              </IconButton>
            }
            items={[
              { label: "Open", icon: <Play className="size-3.5" />, onClick: () => actions.open(v) },
              { label: "Duplicate", icon: <Copy className="size-3.5" />, onClick: () => actions.duplicate(v) },
              { label: "Make hook variations", icon: <Wand2 className="size-3.5" />, onClick: () => actions.hookVariations(v) },
              ...(v.status === "error" ? [{ label: "Retry", icon: <RotateCcw className="size-3.5" />, onClick: () => actions.retry(v) }] : []),
              "sep" as const,
              { label: "Delete", icon: <Trash2 className="size-3.5" />, danger: true, onClick: () => actions.remove(v) },
            ]}
          />
        </div>
      <div className="flex flex-col gap-1.5 p-3">
        <div className="line-clamp-2 text-[14px] leading-snug font-medium text-ink">{v.title}</div>
        {hook && <div className="line-clamp-2 font-serif text-[15px] leading-snug text-ink-2 italic">“{hook}”</div>}
        {working ? (
          <div className="mt-0.5 flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-[12px] text-violet-700">
              <Sparkles className="size-3 animate-pulse" />
              <span className="truncate">{v.job?.label ?? "Queued…"}</span>
              {progress != null && progress > 0 && <span className="ml-auto font-mono text-[11px] text-ink-3">{progress}%</span>}
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-violet-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-400 to-violet-600 transition-all duration-500"
                style={{ width: `${Math.max(6, progress ?? 0)}%` }}
              />
            </div>
          </div>
        ) : v.status === "error" ? (
          <div className="flex items-start gap-1.5 rounded-lg bg-red-50 px-2 py-1.5 text-[12px] text-red-700">
            <AlertTriangle className="mt-0.5 size-3 shrink-0" />
            <span className="line-clamp-2 flex-1">{v.error ?? "Something went wrong"}</span>
            <button
              className="shrink-0 font-medium underline-offset-2 hover:underline"
              onClick={(e) => {
                e.stopPropagation();
                actions.retry(v);
              }}
            >
              Retry
            </button>
          </div>
        ) : null}
        <div className="mt-0.5 flex items-center gap-2 text-[11.5px] whitespace-nowrap text-ink-3">
          <Badge tone={STATUS_META[v.status].tone}>{STATUS_META[v.status].label}</Badge>
          {scenes.length > 0 && (v.stage === "generating" || v.stage === "editing") && (
            <span>
              {ready}/{scenes.length} clips
            </span>
          )}
          <span className="ml-auto">{money(v.costActualUsd)}</span>
          <span className="text-ink-4" title={new Date(v.updatedAt).toLocaleString()}>
            {timeAgo(v.updatedAt)}
          </span>
        </div>
      </div>
    </div>
  );
}
