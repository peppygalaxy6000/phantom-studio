"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Film } from "lucide-react";
import { Badge, cx } from "@/components/ui";
import { STAGE_LABEL, VIDEO_STAGES, type Format } from "@/lib/types";
import { STATUS_META, formatLabel, hookOf, money, thumbFor, timeAgo, type VideoCard } from "./shared";

type Key = "title" | "format" | "stage" | "status" | "hook" | "cost" | "updated";

export function VideoTable({ list, formats, onOpen }: { list: VideoCard[]; formats: Format[]; onOpen: (v: VideoCard) => void }) {
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: "updated", dir: -1 });
  const val = (v: VideoCard, k: Key): string | number => {
    switch (k) {
      case "title":
        return v.title.toLowerCase();
      case "format":
        return formatLabel(formats, v.brief.format);
      case "stage":
        return VIDEO_STAGES.indexOf(v.stage);
      case "status":
        return v.status;
      case "hook":
        return hookOf(v).toLowerCase();
      case "cost":
        return v.costActualUsd;
      case "updated":
        return v.updatedAt;
    }
  };
  const rows = [...list].sort((a, b) => {
    const x = val(a, sort.key);
    const y = val(b, sort.key);
    return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
  });
  const h = { sort, setSort };
  return (
    <div className="glass overflow-hidden">
      <table className="w-full text-sm">
        <thead className="border-b border-line bg-white/50">
          <tr>
            <th className="w-14" />
            <H {...h} k="title">Video</H>
            <H {...h} k="format">Format</H>
            <H {...h} k="hook" className="w-[30%]">
              Hook
            </H>
            <H {...h} k="stage">Stage</H>
            <H {...h} k="status">Status</H>
            <H {...h} k="cost">Spend</H>
            <H {...h} k="updated">Updated</H>
          </tr>
        </thead>
        <tbody>
          {rows.map((v) => {
            const t = thumbFor(v);
            return (
              <tr
                key={v.id}
                onClick={() => onOpen(v)}
                className={cx("cursor-pointer border-b border-line/70 transition last:border-0 hover:bg-violet-50/60", v.attention && "bg-blue-50/50")}
              >
                <td className="py-2 pl-3">
                  <div className={cx("size-10 overflow-hidden rounded-lg bg-violet-50", v.attention && "ring-2 ring-ring-blue")}>
                    {t ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={t} alt="" className="size-full object-cover" />
                    ) : (
                      <Film className="m-2.5 size-5 text-violet-300" />
                    )}
                  </div>
                </td>
                <td className="px-3 py-2 font-medium text-ink">{v.title}</td>
                <td className="px-3 py-2 text-ink-2">{formatLabel(formats, v.brief.format)}</td>
                <td className="max-w-0 truncate px-3 py-2 text-ink-2">{hookOf(v) || <span className="text-ink-4">—</span>}</td>
                <td className="px-3 py-2 text-ink-2">{STAGE_LABEL[v.stage]}</td>
                <td className="px-3 py-2">
                  <Badge tone={STATUS_META[v.status].tone} className="max-w-[220px] whitespace-nowrap">
                    <span className="truncate">{v.job?.label ?? STATUS_META[v.status].label}</span>
                  </Badge>
                </td>
                <td className="px-3 py-2 font-mono text-xs text-ink-2">{money(v.costActualUsd)}</td>
                <td className="px-3 py-2 text-xs text-ink-3">{timeAgo(v.updatedAt)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function H({
  k,
  children,
  className,
  sort,
  setSort,
}: {
  k: Key;
  children: React.ReactNode;
  className?: string;
  sort: { key: Key; dir: 1 | -1 };
  setSort: React.Dispatch<React.SetStateAction<{ key: Key; dir: 1 | -1 }>>;
}) {
  return (
    <th className={cx("px-3 py-2.5 text-left", className)}>
      <button
        className="label-caps inline-flex items-center gap-1 hover:text-ink"
        onClick={() => setSort((s) => ({ key: k, dir: s.key === k ? ((-s.dir) as 1 | -1) : 1 }))}
      >
        {children}
        {sort.key === k && (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
      </button>
    </th>
  );
}
