// Optional Shopify / Meta connections per brand. Tokens are never sent back unmasked.
import { brands, integrations } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import { MASK, maskToken, normalizeStoreUrl } from "@/server/integrationsCheck";

type Kind = "shopify" | "meta";
const KINDS: Kind[] = ["shopify", "meta"];
const SECRET_KEYS: Record<Kind, string[]> = { shopify: ["adminToken"], meta: ["accessToken"] };
const ALLOWED: Record<Kind, string[]> = {
  shopify: ["storeUrl", "adminToken"],
  meta: ["accessToken", "adAccountId", "pageId", "instagramActorId"],
};

function masked(kind: Kind, cfg: Record<string, unknown> | null) {
  if (!cfg) return null;
  const out: Record<string, unknown> = { ...cfg, connected: true };
  for (const k of SECRET_KEYS[kind]) if (out[k]) out[k] = maskToken(out[k]);
  return out;
}

export const GET = route(async (req: Request) => {
  const brandId = new URL(req.url).searchParams.get("brandId");
  if (!brandId) return fail("brandId is required");
  return ok({
    shopify: masked("shopify", integrations.get("shopify", brandId)),
    meta: masked("meta", integrations.get("meta", brandId)),
  });
});

export const PUT = route(async (req: Request) => {
  const b = await body<{ brandId?: string; kind?: Kind; config?: Record<string, unknown> }>(req);
  if (!b.brandId || !brands.get(b.brandId)) return fail("Brand not found", 404);
  if (!b.kind || !KINDS.includes(b.kind)) return fail("kind must be shopify or meta");
  const prev = integrations.get<Record<string, unknown>>(b.kind, b.brandId) ?? {};
  const next: Record<string, unknown> = {};
  for (const k of ALLOWED[b.kind]) {
    const v = b.config?.[k];
    if (typeof v !== "string") continue;
    const t = v.trim();
    // A masked token means "keep what's stored".
    if (SECRET_KEYS[b.kind].includes(k) && t.includes(MASK)) {
      if (prev[k]) next[k] = prev[k];
      continue;
    }
    if (t) next[k] = t;
  }
  if (b.kind === "shopify") {
    if (!next.storeUrl) return fail("Store link is required");
    try {
      next.storeUrl = normalizeStoreUrl(String(next.storeUrl));
    } catch {
      return fail("That doesn't look like a store link");
    }
  }
  if (b.kind === "meta") {
    if (!next.accessToken) return fail("Access token is required");
    if (next.adAccountId) next.adAccountId = String(next.adAccountId).replace(/^act_/, "");
  }
  integrations.set(b.kind, b.brandId, next);
  return ok(masked(b.kind, next));
});

export const DELETE = route(async (req: Request) => {
  const u = new URL(req.url);
  const brandId = u.searchParams.get("brandId");
  const kind = u.searchParams.get("kind") as Kind | null;
  if (!brandId || !kind || !KINDS.includes(kind)) return fail("brandId and kind are required");
  integrations.set(kind, brandId, null);
  return ok({ ok: true });
});
