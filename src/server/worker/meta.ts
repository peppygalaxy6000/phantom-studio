// Meta Graph API: ad performance, Ad Library search, publishing finished videos as PAUSED ads.
// Config comes from integrations.get("meta", brandId): { accessToken, adAccountId, pageId, countries?, link?, cta? }.
import fs from "node:fs";
import path from "node:path";
import type { ID } from "@/lib/types";
import { integrations } from "@/server/repo";
import { UserFacingError } from "./pipeline";

const GRAPH = "https://graph.facebook.com/v21.0";

export interface MetaConfig {
  accessToken: string;
  adAccountId: string; // "act_123" or "123"
  pageId?: string;
  countries?: string[];
  link?: string;
  cta?: string;
}

export function metaConfig(brandId: ID): MetaConfig {
  const c = integrations.get<Partial<MetaConfig>>("meta", brandId);
  if (!c?.accessToken)
    throw new UserFacingError("Meta isn't connected for this brand. Open Brain → Connections → Meta, paste an access token and ad account id, then try again.");
  return { ...c, accessToken: c.accessToken, adAccountId: String(c.adAccountId ?? "") } as MetaConfig;
}
const act = (id: string) => (id.startsWith("act_") ? id : `act_${id}`);

async function graph<T = Record<string, unknown>>(pathOrUrl: string, token: string, init?: { method?: string; params?: Record<string, string>; body?: FormData | URLSearchParams }): Promise<T> {
  const url = new URL(pathOrUrl.startsWith("http") ? pathOrUrl : `${GRAPH}/${pathOrUrl.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(init?.params ?? {})) url.searchParams.set(k, v);
  if (!init?.body) url.searchParams.set("access_token", token);
  else init.body.set("access_token", token);
  const r = await fetch(url, { method: init?.method ?? (init?.body ? "POST" : "GET"), body: init?.body, signal: AbortSignal.timeout(120000) });
  const data = (await r.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string; error_user_msg?: string } };
  if (!r.ok || data.error) {
    const msg = data.error?.error_user_msg || data.error?.message || `HTTP ${r.status}`;
    throw new UserFacingError(`Meta said: ${msg}`);
  }
  return data as T;
}

export interface AdPerf {
  adId: string;
  adName: string;
  campaign: string;
  adset: string;
  spend: number;
  impressions: number;
  clicks: number;
  ctr: number;
  purchases: number;
  revenue: number;
  roas: number | null;
  cpa: number | null;
  hookRate: number | null; // 3s video views / impressions
}

export async function metaPerformance(brandId: ID, days: number): Promise<AdPerf[]> {
  const c = metaConfig(brandId);
  if (!c.adAccountId) throw new UserFacingError("Add your Meta ad account id in Brain → Connections → Meta.");
  const preset = days <= 7 ? "last_7d" : days <= 14 ? "last_14d" : days <= 30 ? "last_30d" : "last_90d";
  const rows: AdPerf[] = [];
  let next: string | null = `${act(c.adAccountId)}/insights`;
  let params: Record<string, string> | undefined = {
    level: "ad",
    date_preset: preset,
    fields: "ad_id,ad_name,campaign_name,adset_name,spend,impressions,clicks,ctr,actions,action_values,video_play_actions",
    limit: "200",
    sort: "spend_descending",
  };
  while (next && rows.length < 500) {
    const page: { data: Record<string, unknown>[]; paging?: { next?: string } } = await graph(next, c.accessToken, { params });
    for (const d of page.data) {
      const act = (k: string, list: unknown) => Number(((list as { action_type: string; value: string }[] | undefined) ?? []).find((a) => a.action_type === k)?.value ?? 0);
      const spend = Number(d.spend ?? 0);
      const impressions = Number(d.impressions ?? 0);
      const purchases = act("purchase", d.actions) || act("offsite_conversion.fb_pixel_purchase", d.actions);
      const revenue = act("purchase", d.action_values) || act("offsite_conversion.fb_pixel_purchase", d.action_values);
      const plays = act("video_view", d.actions);
      rows.push({
        adId: String(d.ad_id),
        adName: String(d.ad_name ?? ""),
        campaign: String(d.campaign_name ?? ""),
        adset: String(d.adset_name ?? ""),
        spend,
        impressions,
        clicks: Number(d.clicks ?? 0),
        ctr: Number(d.ctr ?? 0),
        purchases,
        revenue,
        roas: spend > 0 && revenue > 0 ? revenue / spend : null,
        cpa: purchases > 0 ? spend / purchases : null,
        hookRate: impressions > 0 && plays > 0 ? plays / impressions : null,
      });
    }
    next = page.paging?.next ?? null;
    params = undefined;
  }
  return rows;
}

/** Creative details (body text, title, thumbnail) for ad ids — lets the agent learn what the winners say. */
export async function adCreatives(brandId: ID, adIds: string[]): Promise<Record<string, { body: string; title: string; thumbnail: string | null; videoId: string | null }>> {
  const c = metaConfig(brandId);
  const out: Record<string, { body: string; title: string; thumbnail: string | null; videoId: string | null }> = {};
  for (const id of adIds.slice(0, 25)) {
    try {
      const d: { creative?: Record<string, unknown> } = await graph(id, c.accessToken, { params: { fields: "creative{body,title,thumbnail_url,video_id,object_story_spec}" } });
      const cr = d.creative ?? {};
      out[id] = { body: String(cr.body ?? ""), title: String(cr.title ?? ""), thumbnail: (cr.thumbnail_url as string) ?? null, videoId: (cr.video_id as string) ?? null };
    } catch {
      /* skip ads we can't read */
    }
  }
  return out;
}

export interface LibraryAd {
  id: string;
  page: string;
  bodies: string[];
  titles: string[];
  snapshotUrl: string;
  started: string | null;
  platforms: string[];
}

/** Meta Ad Library search. Note: Meta's API returns all ad types only for ads delivered in the EU/UK; elsewhere mostly political ads. */
export async function adLibrarySearch(brandId: ID, query: string, limit = 50): Promise<LibraryAd[]> {
  const c = metaConfig(brandId);
  const countries = c.countries?.length ? c.countries : ["US", "GB", "FR", "DE"];
  const isPage = /^\d{6,}$/.test(query.trim());
  const params: Record<string, string> = {
    ad_reached_countries: JSON.stringify(countries),
    ad_active_status: "ACTIVE",
    ad_type: "ALL",
    fields: "id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_snapshot_url,ad_delivery_start_time,publisher_platforms",
    limit: String(Math.min(limit, 100)),
  };
  if (isPage) params.search_page_ids = JSON.stringify([query.trim()]);
  else params.search_terms = query;
  const res: { data: Record<string, unknown>[] } = await graph("ads_archive", c.accessToken, { params });
  return res.data.map((d) => ({
    id: String(d.id),
    page: String(d.page_name ?? ""),
    bodies: (d.ad_creative_bodies as string[]) ?? [],
    titles: (d.ad_creative_link_titles as string[]) ?? [],
    snapshotUrl: String(d.ad_snapshot_url ?? ""),
    started: (d.ad_delivery_start_time as string) ?? null,
    platforms: (d.publisher_platforms as string[]) ?? [],
  }));
}

/** Upload a finished video and create a PAUSED ad in an existing ad set. Returns the new ad id. */
export async function publishPausedAd(
  brandId: ID,
  p: { videoFile: string; thumbFile: string | null; adSetId: string; name: string; primaryText: string; headline: string; link?: string },
  log: (s: string) => void,
): Promise<{ adId: string; creativeId: string; videoId: string }> {
  const c = metaConfig(brandId);
  if (!c.adAccountId || !c.pageId) throw new UserFacingError("Add your ad account id and Facebook Page id in Brain → Connections → Meta.");
  const link = p.link || c.link;
  if (!link) throw new UserFacingError("Add the landing page link (Brain → Connections → Meta → Link) so the ad has somewhere to send people.");
  log("Meta: uploading video…");
  const fd = new FormData();
  fd.set("name", p.name);
  fd.set("source", new Blob([fs.readFileSync(p.videoFile)]), path.basename(p.videoFile));
  const up: { id: string } = await graph(`${act(c.adAccountId)}/advideos`, c.accessToken, { body: fd });
  // Wait for processing.
  for (let i = 0; i < 60; i++) {
    const st: { status?: { video_status?: string } } = await graph(up.id, c.accessToken, { params: { fields: "status" } });
    if (st.status?.video_status === "ready") break;
    if (st.status?.video_status === "error") throw new UserFacingError("Meta couldn't process the video.");
    await new Promise((r) => setTimeout(r, 5000));
  }
  let imageHash: string | undefined;
  if (p.thumbFile && fs.existsSync(p.thumbFile)) {
    const tf = new FormData();
    tf.set("filename", new Blob([fs.readFileSync(p.thumbFile)]), path.basename(p.thumbFile));
    const img: { images: Record<string, { hash: string }> } = await graph(`${act(c.adAccountId)}/adimages`, c.accessToken, { body: tf });
    imageHash = Object.values(img.images)[0]?.hash;
  }
  log("Meta: creating creative…");
  const spec = {
    page_id: c.pageId,
    video_data: {
      video_id: up.id,
      message: p.primaryText,
      title: p.headline,
      ...(imageHash ? { image_hash: imageHash } : {}),
      call_to_action: { type: c.cta || "SHOP_NOW", value: { link } },
    },
  };
  const cr: { id: string } = await graph(`${act(c.adAccountId)}/adcreatives`, c.accessToken, {
    body: new URLSearchParams({ name: p.name, object_story_spec: JSON.stringify(spec) }),
  });
  log("Meta: creating paused ad…");
  const ad: { id: string } = await graph(`${act(c.adAccountId)}/ads`, c.accessToken, {
    body: new URLSearchParams({ name: p.name, adset_id: p.adSetId, creative: JSON.stringify({ creative_id: cr.id }), status: "PAUSED" }),
  });
  return { adId: ad.id, creativeId: cr.id, videoId: up.id };
}
