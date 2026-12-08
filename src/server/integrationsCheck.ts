// Validation helpers for the optional Shopify / Meta connections (used by /api/integrations/*/test).
// Meta: Graph API GET /me and GET /act_<id>?fields=name,account_status,currency (and the Page if given).
// Shopify: the public storefront GET <store>/products.json works with no login; with an Admin token,
// GET https://<shop>.myshopify.com/admin/api/<version>/shop.json (an unsupported version falls forward to the oldest supported one).
import { request } from "./providers/http";

export const MASK = "••••";
export const maskToken = (t: unknown) => (typeof t === "string" && t ? (t.length <= 8 ? MASK : t.slice(0, 4) + MASK + t.slice(-4)) : t);

const GRAPH = "https://graph.facebook.com";

export function normalizeStoreUrl(input: string): string {
  let s = input.trim();
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  const u = new URL(s);
  return `${u.protocol}//${u.host}`;
}

export async function testMeta(c: { accessToken?: string; adAccountId?: string; pageId?: string }): Promise<{ ok: boolean; message: string }> {
  if (!c.accessToken) return { ok: false, message: "Paste an access token first." };
  try {
    const me = await request<{ id: string; name?: string }>(`${GRAPH}/me?fields=id,name&access_token=${encodeURIComponent(c.accessToken)}`, { who: "Meta", retries: 1 });
    const parts = [`Token works${me.name ? ` (${me.name})` : ""}.`];
    if (c.adAccountId) {
      const id = c.adAccountId.trim().replace(/^act_/, "");
      const acct = await request<{ name?: string; account_status?: number; currency?: string }>(
        `${GRAPH}/act_${encodeURIComponent(id)}?fields=name,account_status,currency&access_token=${encodeURIComponent(c.accessToken)}`,
        { who: "Meta", retries: 1 },
      );
      const status = acct.account_status === 1 ? "active" : `status ${acct.account_status}`;
      parts.push(`Ad account "${acct.name ?? id}" is ${status}${acct.currency ? ` (${acct.currency})` : ""}.`);
    }
    if (c.pageId) {
      const page = await request<{ name?: string }>(`${GRAPH}/${encodeURIComponent(c.pageId.trim())}?fields=name&access_token=${encodeURIComponent(c.accessToken)}`, { who: "Meta", retries: 1 });
      parts.push(`Page "${page.name ?? c.pageId}" found.`);
    }
    return { ok: true, message: parts.join(" ") };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
}

export async function testShopify(c: { storeUrl?: string; adminToken?: string }): Promise<{ ok: boolean; message: string }> {
  if (!c.storeUrl) return { ok: false, message: "Enter your store link first." };
  let base: string;
  try {
    base = normalizeStoreUrl(c.storeUrl);
  } catch {
    return { ok: false, message: "That doesn't look like a store link." };
  }
  const parts: string[] = [];
  try {
    const r = await request<{ products?: unknown[] }>(`${base}/products.json?limit=250`, { who: "Shopify", retries: 1 });
    parts.push(`Store found: ${r.products?.length ?? 0}${r.products?.length === 250 ? "+" : ""} public products.`);
  } catch (e) {
    if (!c.adminToken) return { ok: false, message: `Couldn't read ${base}/products.json. Is it a Shopify store? (${(e as Error).message})` };
    parts.push("Public product list isn't available.");
  }
  if (c.adminToken) {
    try {
      const host = new URL(base).host;
      const shop = await request<{ shop?: { name?: string; myshopify_domain?: string } }>(`https://${host}/admin/api/2026-01/shop.json`, {
        who: "Shopify",
        headers: { "X-Shopify-Access-Token": c.adminToken },
        retries: 1,
      });
      parts.push(`Admin token works (${shop.shop?.name ?? host}).`);
    } catch (e) {
      return {
        ok: false,
        message: `${parts.join(" ")} Admin token rejected: ${(e as Error).message}. Admin calls need your *.myshopify.com address as the store link.`.trim(),
      };
    }
  }
  return { ok: true, message: parts.join(" ") };
}
