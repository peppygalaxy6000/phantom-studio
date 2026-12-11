// Read models that join several repo lists for one screen (Tree map, Competitors). No SQL here: repo.ts only.
import { ads, assets, brain, competitorAds, integrations, videos } from "./repo";
import type { Ad, CompetitorsView, ID, TreeView, Video } from "@/lib/types";

/** Groups free-text ad formats into a few families so the mix reads at a glance. */
export function formatFamily(format: string): string {
  const f = format.toLowerCase();
  if (!f.trim()) return "Unknown";
  if (f.includes("carousel")) return "Carousel";
  if (f.includes("static") || f.includes("image") || f.includes("packshot")) return "Static image";
  if (/(authority|vet|doctor|expert)/.test(f)) return "Authority / expert video";
  if (/(ugc|creator|yapper|talking|testimonial|review video)/.test(f)) return "UGC / creator video";
  if (/(animat|3d|cartoon|song)/.test(f)) return "Animated";
  if (/(video|b-roll|demo|reel|clip)/.test(f)) return "Other video";
  return format.trim();
}

export function competitorsView(brandId: ID): CompetitorsView {
  const items = brain.list(brandId, "competitor");
  const all = competitorAds.list(brandId);
  const competitors = items.map((c) => ({ ...c, ads: all.filter((a) => a.competitorId === c.id) }));
  // Most ads first: the brands spending hardest lead the page.
  competitors.sort((a, b) => b.ads.length - a.ads.length);
  const names = new Map(items.map((c) => [c.id, c.title]));
  const fmt = new Map<string, number>();
  for (const a of all) {
    const f = formatFamily(a.format);
    fmt.set(f, (fmt.get(f) ?? 0) + 1);
  }
  return {
    competitors,
    summary: {
      competitors: items.length,
      ads: all.length,
      formats: [...fmt].map(([format, count]) => ({ format, count })).sort((a, b) => b.count - a.count),
      longestRunning: all
        .filter((a) => a.daysRunning !== null)
        .slice(0, 8)
        .map((a) => ({ ...a, competitor: names.get(a.competitorId) ?? "" })),
    },
  };
}

function videoAsAd(v: Video): Ad {
  return {
    id: v.id,
    brandId: v.brandId,
    productId: v.brief.productId,
    angleId: v.brief.angleId,
    title: v.storyboard?.title || v.title,
    status: v.stage === "completed" ? "ready" : "in_production",
    source: "phantom",
    format: v.brief.format,
    hook: v.storyboard?.hook ?? "",
    script: v.storyboard?.script ?? "",
    outline: v.storyboard?.concept ?? "",
    assetId: v.outputAssetId,
    videoId: v.id,
    libraryUrl: null,
    startDate: null,
    daysRunning: null,
    reference: v.brief.referenceVideoUrl ? { url: v.brief.referenceVideoUrl } : null,
    metrics: null,
    data: {},
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}

export function treeView(brandId: ID): TreeView {
  const items = brain.list(brandId);
  const own = ads.list(brandId);
  const linked = new Set(own.map((a) => a.videoId).filter(Boolean));
  const vids = videos
    .list(brandId)
    .filter((v) => !linked.has(v.id))
    .map((v) => ({ ...videoAsAd(v), kind: "video" as const }));
  const products = items.filter((i) => i.section === "product");
  const all = [...own.map((a) => ({ ...a, kind: "ad" as const })), ...vids];
  const ids = new Set<ID>([
    ...all.map((a) => a.assetId).filter((x): x is ID => !!x),
    ...products.flatMap((p) => ((p.data as { imageAssetIds?: ID[] }).imageAssetIds ?? []).filter(Boolean)),
  ]);
  const used: TreeView["assets"] = {};
  for (const id of ids) {
    const a = assets.get(id);
    if (a) used[id] = { id: a.id, kind: a.kind, name: a.name, width: a.width, height: a.height, durationSec: a.durationSec };
  }
  return {
    products,
    angles: items.filter((i) => i.section === "angle"),
    ads: all,
    assets: used,
    metaConnected: !!integrations.get<{ accessToken?: string }>("meta", brandId)?.accessToken,
  };
}
