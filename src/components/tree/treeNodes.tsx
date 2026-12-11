"use client";
// One box on the Tree map. Ported from the agency dashboard's tree map, restyled for Phantom's white glass.
import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { Film } from "lucide-react";

/**
 * One colour per level, used everywhere that level appears: the box border, the popup dot, the legend, the minimap.
 * The level name is also written on every box, so colour never carries meaning on its own.
 */
export const LEVEL_COLOR = {
  product: "#7c6cc6", // Phantom violet
  angle: "#d9733a",
  ad: "#16956f",
} as const;
export type Level = keyof typeof LEVEL_COLOR;

/** An ad's border says whether there is a creative to watch: green once there is a file, grey for an idea. */
export type Readiness = "ready" | "draft";
const DRAFT = "#a2a2b0";

export interface TreeNodeData extends Record<string, unknown> {
  level: Level;
  /** Brain item id / ad id; null for synthetic boxes ("No angle yet"). */
  entityId: string | null;
  title: string;
  subtitle: string;
  badge: string | null;
  readiness: Readiness | null;
  stats: { label: string; value: string }[];
  imageUrl: string | null;
  isVideo?: boolean;
  /** Set by the layout: this box sits in a stacked column and is joined from the side. */
  stacked?: boolean;
  stackIndex?: number;
  /** Set by the layout: this box's children are stacked beneath it on a spine. */
  stackChildren?: boolean;
}

export const NODE_WIDTH: Record<Level, number> = { product: 268, angle: 244, ad: 232 };
export const NODE_HEIGHT = 128;
/** Where a spine leaves its parent box, from the left edge (see treeLayout.ts). */
const SPINE_X = 22;

const handle = "!h-1.5 !w-1.5 !border-0 !bg-[#c7bcf0]";

/**
 * Opening a box goes through ReactFlow's onNodeClick (see TreeMap): xyflow gives nodes `pointer-events: none`
 * unless the graph has node mouse handlers, so an inner onClick would never fire.
 */
export function TreeNode({ data }: NodeProps<Node<TreeNodeData>>) {
  const levelColor = LEVEL_COLOR[data.level];
  const accent = data.readiness === "draft" ? DRAFT : levelColor;
  return (
    <div className="group relative" style={{ width: NODE_WIDTH[data.level] }}>
      {data.level !== "product" &&
        (data.stacked ? <Handle id="side" type="target" position={Position.Left} className={handle} /> : <Handle type="target" position={Position.Top} className={handle} />)}
      {data.level !== "ad" &&
        (data.stackChildren ? (
          <Handle id="spine" type="source" position={Position.Bottom} style={{ left: SPINE_X }} className={handle} />
        ) : (
          <Handle type="source" position={Position.Bottom} className={handle} />
        ))}

      <div
        className="relative w-full cursor-pointer rounded-2xl border-[1.5px] bg-white/90 p-3 text-left shadow-[0_1px_2px_rgb(30_20_70/0.05),0_8px_24px_-12px_rgb(60_40_140/0.18)] transition duration-200 group-hover:-translate-y-0.5 group-hover:shadow-[0_2px_6px_rgb(30_20_70/0.06),0_18px_36px_-14px_rgb(60_40_140/0.32)]"
        style={{ borderColor: accent, borderStyle: data.readiness === "draft" ? "dashed" : "solid" }}
      >
        <div className="flex items-start gap-2.5">
          {data.imageUrl ? (
            <span className="relative shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={data.imageUrl} alt="" className="size-11 rounded-lg object-cover ring-1 ring-line" />
              {data.isVideo && (
                <span className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full bg-ink/80 text-white">
                  <Film className="size-2.5" />
                </span>
              )}
            </span>
          ) : (
            <span aria-hidden className="mt-1 size-2.5 shrink-0 rounded-full" style={{ background: levelColor }} />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-semibold tracking-[0.08em] uppercase" style={{ color: levelColor }}>
                {data.level}
              </span>
              {data.readiness === "draft" && <span className="rounded-full bg-ink/[0.05] px-1.5 py-px text-[10px] text-ink-3">no file yet</span>}
              {data.badge && <span className="truncate rounded-full bg-violet-50 px-1.5 py-px text-[10px] text-violet-700 capitalize">{data.badge}</span>}
            </div>
            <div className="mt-0.5 line-clamp-2 text-[13.5px] leading-snug font-medium text-ink" title={data.title}>
              {data.title}
            </div>
            <div className="truncate text-[11.5px] text-ink-3">{data.subtitle}</div>
          </div>
        </div>
        {data.stats.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-2">
            {data.stats.map((s) => (
              <span key={s.label} className="text-[11px] text-ink-3">
                {s.label} <span className="font-medium text-ink tabular-nums">{s.value}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export const nodeTypes = { treeNode: TreeNode };
