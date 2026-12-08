"use client";
import { useRef, useState } from "react";
import { Download, FolderInput, MoreHorizontal, Sparkles, Trash2, Clapperboard, Loader2 } from "lucide-react";
import { Badge, cx, IconButton, Menu } from "@/components/ui";
import { assetThumbUrl, assetUrl } from "@/lib/client";
import type { Asset } from "@/lib/types";
import { formatDuration, KindIcon, SOURCE_LABEL, SOURCE_TONE } from "./shared";

export function AssetCard({
  asset,
  tagging,
  onOpen,
  onMove,
  onRetag,
  onDelete,
  onUse,
}: {
  asset: Asset;
  tagging: boolean;
  onOpen: () => void;
  onMove: () => void;
  onRetag: () => void;
  onDelete: () => void;
  onUse: () => void;
}) {
  const [hover, setHover] = useState(false);
  const vid = useRef<HTMLVideoElement>(null);
  const hasThumb = asset.kind === "image" || !!asset.thumbPath;
  const dur = asset.kind === "video" || asset.kind === "audio" ? formatDuration(asset.durationSec) : null;

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("application/x-phantom-asset", asset.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onMouseEnter={() => {
        setHover(true);
        vid.current?.play().catch(() => {});
      }}
      onMouseLeave={() => {
        setHover(false);
        if (vid.current) {
          vid.current.pause();
          vid.current.currentTime = 0;
        }
      }}
      onClick={onOpen}
      className="group glass animate-fade-up relative cursor-pointer overflow-hidden !rounded-[18px] p-1.5 transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-glass-lg)]"
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-[13px] bg-gradient-to-br from-violet-50 to-white">
        {hasThumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={assetThumbUrl(asset.id)}
            alt=""
            loading="lazy"
            className={cx("absolute inset-0 size-full object-cover transition duration-300", hover && asset.kind === "video" && "opacity-0")}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-violet-400">
            <KindIcon kind={asset.kind} className="size-10" strokeWidth={1.3} />
          </div>
        )}
        {asset.kind === "video" && hover && (
          <video ref={vid} src={assetUrl(asset.id)} muted loop playsInline autoPlay className="absolute inset-0 size-full object-cover" />
        )}
        {asset.kind === "audio" && (
          <div className="absolute inset-x-4 bottom-4 flex h-8 items-end gap-[3px]">
            {Array.from({ length: 28 }).map((_, i) => (
              <span key={i} className="flex-1 rounded-full bg-violet-300/80" style={{ height: `${20 + ((i * 37) % 80)}%` }} />
            ))}
          </div>
        )}
        <div className="absolute top-2 left-2 flex gap-1">
          <Badge tone={SOURCE_TONE[asset.source]} className="!bg-white/85 backdrop-blur">
            {SOURCE_LABEL[asset.source]}
          </Badge>
        </div>
        {dur && (
          <span className="absolute right-2 bottom-2 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[10px] text-white backdrop-blur">{dur}</span>
        )}
        {tagging && (
          <div className="shimmer absolute inset-0 flex items-end p-2">
            <span className="flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-medium text-violet-700">
              <Loader2 className="size-3 animate-spin" /> Tagging…
            </span>
          </div>
        )}
        <div className="absolute top-1.5 right-1.5 opacity-0 transition group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
          <Menu
            trigger={
              <IconButton label="More" className="!size-7 bg-white/90 shadow-sm backdrop-blur hover:bg-white">
                <MoreHorizontal className="size-4" />
              </IconButton>
            }
            items={[
              { label: "Use in new video", icon: <Clapperboard className="size-3.5" />, onClick: onUse },
              { label: "Move to folder…", icon: <FolderInput className="size-3.5" />, onClick: onMove },
              { label: "Re-tag with AI", icon: <Sparkles className="size-3.5" />, onClick: onRetag },
              {
                label: "Download",
                icon: <Download className="size-3.5" />,
                onClick: () => {
                  const a = document.createElement("a");
                  a.href = assetUrl(asset.id) + "?download=1";
                  a.click();
                },
              },
              "sep",
              { label: "Delete", icon: <Trash2 className="size-3.5" />, onClick: onDelete, danger: true },
            ]}
          />
        </div>
      </div>
      <div className="px-1.5 pt-2 pb-1">
        <div className="truncate text-[13px] font-medium text-ink" title={asset.name}>
          {asset.name}
        </div>
        <div className="mt-1 flex min-h-[18px] flex-wrap gap-1 overflow-hidden">
          {asset.tags.slice(0, 3).map((t) => (
            <span key={t} className="rounded-md bg-ink/[0.05] px-1.5 py-px text-[10.5px] text-ink-3">
              {t}
            </span>
          ))}
          {asset.tags.length === 0 && asset.folder && <span className="truncate text-[11px] text-ink-4">{asset.folder}</span>}
        </div>
      </div>
    </div>
  );
}
