// Tree map layout: Product → Angle → Ad, top to bottom. Ported from the agency dashboard's tree map.
//
// The bottom level is stacked, not spread: a parent whose children are all leaves (an angle's ads) lists them in a
// column beneath it, joined by a spine down its left edge, like a file tree. A tree is then only as wide as its
// upper levels, and at most MAX_PER_ROW children sit side by side; more wrap onto further rows.
import type { Edge, Node } from "@xyflow/react";
import type { Ad, BrainItem, ID, TreeView } from "@/lib/types";
import { assetThumbUrl } from "@/lib/client";
import { NODE_HEIGHT, NODE_WIDTH, type TreeNodeData } from "./treeNodes";

const ROW_HEIGHT = 210;
const SIBLING_GAP = 24;
const ROOT_GAP = 90;
const STACK_INDENT = 44;
const STACK_PITCH = 146;
const STACK_TOP_GAP = 40;
const MAX_PER_ROW = 4;
const WRAP_GAP = 70;

export interface LayoutNode {
  id: string;
  data: TreeNodeData;
  children: LayoutNode[];
}

const stacks = (n: LayoutNode) => n.children.length > 0 && n.children.every((c) => c.children.length === 0);
function rowsOf(n: LayoutNode): LayoutNode[][] {
  const rows: LayoutNode[][] = [];
  for (let i = 0; i < n.children.length; i += MAX_PER_ROW) rows.push(n.children.slice(i, i + MAX_PER_ROW));
  return rows;
}
const span = (n: LayoutNode): number => Math.max(NODE_WIDTH[n.data.level], childrenSpan(n));
const rowSpan = (row: LayoutNode[]) => row.reduce((sum, c) => sum + span(c), 0) + (row.length - 1) * SIBLING_GAP;
function childrenSpan(n: LayoutNode): number {
  if (n.children.length === 0) return 0;
  if (stacks(n)) return STACK_INDENT + Math.max(...n.children.map((c) => NODE_WIDTH[c.data.level]));
  return Math.max(...rowsOf(n).map(rowSpan));
}
function height(n: LayoutNode): number {
  if (n.children.length === 0) return NODE_HEIGHT;
  if (stacks(n)) return NODE_HEIGHT + STACK_TOP_GAP + (n.children.length - 1) * STACK_PITCH + NODE_HEIGHT;
  const rows = rowsOf(n);
  return ROW_HEIGHT + rows.reduce((h, row) => h + Math.max(...row.map(height)), 0) + (rows.length - 1) * WRAP_GAP;
}

const edgeStyle = { stroke: "#b1a3e6", strokeWidth: 1.5 };

/** Deterministic layout, recomputed from data on every render: nothing about placement is stored. */
export function layoutTree(roots: LayoutNode[]): { nodes: Node<TreeNodeData>[]; edges: Edge[] } {
  const nodes: Node<TreeNodeData>[] = [];
  const edges: Edge[] = [];
  function place(n: LayoutNode, left: number, y: number) {
    const s = span(n);
    if (stacks(n)) {
      n.children.forEach((child, i) => {
        nodes.push({
          id: child.id,
          type: "treeNode",
          position: { x: left + STACK_INDENT, y: y + NODE_HEIGHT + STACK_TOP_GAP + i * STACK_PITCH },
          data: { ...child.data, stacked: true, stackIndex: i },
        });
        edges.push({ id: `e:${n.id}:${child.id}`, source: n.id, sourceHandle: "spine", target: child.id, targetHandle: "side", type: "smoothstep", style: edgeStyle });
      });
      nodes.push({ id: n.id, type: "treeNode", position: { x: left, y }, data: { ...n.data, stackChildren: true } });
      return;
    }
    let rowY = y + ROW_HEIGHT;
    for (const row of rowsOf(n)) {
      let childX = left + (s - rowSpan(row)) / 2;
      for (const child of row) {
        place(child, childX, rowY);
        edges.push({ id: `e:${n.id}:${child.id}`, source: n.id, target: child.id, type: "smoothstep", style: edgeStyle });
        childX += span(child) + SIBLING_GAP;
      }
      rowY += Math.max(...row.map(height)) + WRAP_GAP;
    }
    nodes.push({ id: n.id, type: "treeNode", position: { x: left + (s - NODE_WIDTH[n.data.level]) / 2, y }, data: n.data });
  }
  let cursorX = 0;
  for (const root of roots) {
    place(root, cursorX, 0);
    cursorX += span(root) + ROOT_GAP;
  }
  // Known sizes up front: the minimap draws boxes that were never on screen (onlyRenderVisibleElements).
  for (const n of nodes) {
    n.initialWidth = NODE_WIDTH[n.data.level];
    n.initialHeight = NODE_HEIGHT - 24;
  }
  return { nodes, edges };
}

// ─── Building the tree from Phantom's data ──────────────────────────────────
export type TreeAd = TreeView["ads"][number];
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const money = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;
export const statusLabel = (s: string) => s.replace(/_/g, " ");
export const NO_PRODUCT = "none";
/** Synthetic angle boxes: ads under a product with no angle. */
export const synthAngleId = (productId: string, source: "live" | "none") => `${source}:${productId}`;

export function adStats(ad: Ad): { label: string; value: string }[] {
  const m = ad.metrics;
  if (m && (m.spend != null || m.roas != null)) {
    return [
      ...(m.spend != null ? [{ label: "spend", value: money(m.spend) }] : []),
      ...(m.roas != null ? [{ label: "roas", value: m.roas.toFixed(2) }] : []),
      ...(m.cpa != null ? [{ label: "cpa", value: money(m.cpa) }] : []),
    ];
  }
  if (ad.daysRunning != null) return [{ label: "running", value: `${ad.daysRunning} days` }];
  return [];
}

/** Which product an angle belongs to: its data.productId, else the only product there is. */
export function angleProduct(angle: BrainItem, products: BrainItem[]): ID {
  const pid = (angle.data as { productId?: ID }).productId;
  if (pid && products.some((p) => p.id === pid)) return pid;
  return products.length === 1 ? products[0].id : NO_PRODUCT;
}
export function adProduct(ad: TreeAd, view: TreeView): ID {
  if (ad.productId && view.products.some((p) => p.id === ad.productId)) return ad.productId;
  const angle = view.angles.find((a) => a.id === ad.angleId);
  if (angle) return angleProduct(angle, view.products);
  return view.products.length === 1 ? view.products[0].id : NO_PRODUCT;
}

export function buildTree(view: TreeView): { nodes: Node<TreeNodeData>[]; edges: Edge[]; focus: string[] } {
  const productIds: ID[] = view.products.map((p) => p.id);
  const orphanAngles = view.angles.some((a) => angleProduct(a, view.products) === NO_PRODUCT);
  const orphanAds = view.ads.some((a) => adProduct(a, view) === NO_PRODUCT);
  if (orphanAngles || orphanAds) productIds.push(NO_PRODUCT);

  const adNode = (ad: TreeAd): LayoutNode => {
    const asset = ad.assetId ? view.assets[ad.assetId] : null;
    return {
      id: `ad:${ad.id}`,
      children: [],
      data: {
        level: "ad",
        entityId: ad.id,
        title: ad.title,
        subtitle: [ad.format, ad.source === "meta" ? "on Meta" : ad.source === "phantom" ? "made in Phantom" : null].filter(Boolean).join(" · ") || "ad",
        badge: statusLabel(ad.status),
        readiness: asset ? "ready" : "draft",
        stats: adStats(ad),
        imageUrl: asset ? assetThumbUrl(asset.id) : null,
        isVideo: asset?.kind === "video",
      },
    };
  };

  const roots: LayoutNode[] = productIds.map((pid) => {
    const product = view.products.find((p) => p.id === pid) ?? null;
    const ads = view.ads.filter((a) => adProduct(a, view) === pid);
    // An angle sits under its own product, and also under any other product that has ads for it.
    const angles = view.angles.filter((a) => angleProduct(a, view.products) === pid || ads.some((x) => x.angleId === a.id));
    const angleNodes: LayoutNode[] = angles.map((angle) => {
      const mine = ads.filter((a) => a.angleId === angle.id);
      const d = angle.data as { status?: string; enemy?: string };
      return {
        id: `angle:${pid}:${angle.id}`,
        data: {
          level: "angle",
          entityId: angle.id,
          title: angle.title,
          subtitle: `${plural(mine.length, "ad")}${d.enemy ? ` · vs ${d.enemy}` : ""}`,
          badge: d.status ?? null,
          readiness: null,
          stats: [],
          imageUrl: null,
        },
        children: mine.map(adNode),
      };
    });
    // Ads with no (known) angle: live ones under "Live on Meta", the rest under "No angle yet".
    const loose = ads.filter((a) => !a.angleId || !angles.some((x) => x.id === a.angleId));
    for (const [key, title, list] of [
      ["live", "Live on Meta", loose.filter((a) => a.source === "meta")],
      ["none", "No angle yet", loose.filter((a) => a.source !== "meta")],
    ] as const) {
      if (!list.length) continue;
      angleNodes.push({
        id: `angle:${synthAngleId(pid, key)}`,
        data: {
          level: "angle",
          entityId: synthAngleId(pid, key),
          title,
          subtitle: key === "live" ? `${plural(list.length, "ad")} running now` : `${plural(list.length, "ad")} to place`,
          badge: key === "live" ? "live" : null,
          readiness: null,
          stats: [],
          imageUrl: null,
        },
        children: list.map(adNode),
      });
    }
    const img = (product?.data as { imageAssetIds?: ID[] } | undefined)?.imageAssetIds?.[0];
    const live = ads.filter((a) => a.status === "live" || a.status === "winner").length;
    return {
      id: `product:${pid}`,
      data: {
        level: "product",
        entityId: product?.id ?? null,
        title: product?.title ?? "No product",
        subtitle: [plural(angles.length, "angle"), plural(ads.length, "ad")].join(" · "),
        badge: live ? `${live} live` : null,
        readiness: null,
        stats: [],
        imageUrl: img ? assetThumbUrl(img) : null,
      },
      children: angleNodes,
    };
  });
  // Biggest product (most ads) first; open framed on it and its first branches.
  roots.sort((x, y) => (x.data.entityId === null ? 1 : 0) - (y.data.entityId === null ? 1 : 0) || countAds(y) - countAds(x));
  const first = roots[0];
  const focus = first ? [first.id, ...first.children.slice(0, 4).map((c) => c.id)] : [];
  return { ...layoutTree(roots), focus };
}
const countAds = (n: LayoutNode): number => (n.data.level === "ad" ? 1 : n.children.reduce((s, c) => s + countAds(c), 0));
