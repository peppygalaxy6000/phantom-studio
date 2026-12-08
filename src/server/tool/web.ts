// Web helpers for agents and jobs: readable page text, Shopify product feed, importing media from URLs.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { Asset, AssetKind, Brand } from "@/lib/types";
import { brandDir } from "@/server/paths";
import { importFile } from "@/server/media";

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

function decode(s: string) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

export function htmlToText(html: string): string {
  return decode(
    html
      .replace(/<head[\s>][\s\S]*?<\/head>/i, " ")
      .replace(/<(script|style|noscript|svg|iframe)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/article|\/header|\/footer)[^>]*>/gi, "\n")
      .replace(/<li(\s[^>]*)?>/gi, "• ")
      .replace(/<h([1-6])[^>]*>/gi, (_, n) => "\n" + "#".repeat(Number(n)) + " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

function meta(html: string, name: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${name}["']`, "i");
  const m = re.exec(html);
  return m ? decode(m[1] ?? m[2] ?? "") : null;
}

export interface ShopifyProduct {
  title: string;
  handle: string;
  url: string;
  price: string | null;
  description: string;
  images: string[];
  type: string;
  tags: string[];
}

/** Public Shopify product feed (no login). Returns null if the site isn't a Shopify store. */
export async function shopifyProducts(storeUrl: string, max = 250): Promise<ShopifyProduct[] | null> {
  const base = new URL(storeUrl.startsWith("http") ? storeUrl : `https://${storeUrl}`);
  const out: ShopifyProduct[] = [];
  for (let page = 1; page <= 5 && out.length < max; page++) {
    const r = await fetch(`${base.origin}/products.json?limit=250&page=${page}`, { headers: { "user-agent": UA, accept: "application/json" } }).catch(() => null);
    if (!r || !r.ok || !(r.headers.get("content-type") ?? "").includes("json")) return page === 1 ? null : out;
    const data = (await r.json().catch(() => null)) as { products?: Record<string, unknown>[] } | null;
    if (!data?.products) return page === 1 ? null : out;
    if (!data.products.length) break;
    for (const p of data.products) {
      const variants = (p.variants as { price?: string }[] | undefined) ?? [];
      out.push({
        title: String(p.title ?? ""),
        handle: String(p.handle ?? ""),
        url: `${base.origin}/products/${p.handle}`,
        price: variants[0]?.price ?? null,
        description: htmlToText(String(p.body_html ?? "")).slice(0, 3000),
        images: ((p.images as { src?: string }[] | undefined) ?? []).map((i) => i.src!).filter(Boolean),
        type: String(p.product_type ?? ""),
        tags: Array.isArray(p.tags) ? (p.tags as string[]) : String(p.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
      });
    }
  }
  return out.slice(0, max);
}

/** Readable text of a web page (title, description, headings, body, image URLs). Adds Shopify products when present. */
export async function fetchPage(url: string, maxChars = 30000): Promise<{ url: string; title: string; description: string; text: string; images: string[]; shopify: ShopifyProduct[] | null }> {
  const u = url.startsWith("http") ? url : `https://${url}`;
  const r = await fetch(u, { headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,*/*" }, redirect: "follow", signal: AbortSignal.timeout(30000) });
  const ct = r.headers.get("content-type") ?? "";
  const body = await r.text();
  if (!r.ok) throw new Error(`${u} answered ${r.status}`);
  if (!ct.includes("html")) return { url: r.url, title: "", description: "", text: body.slice(0, maxChars), images: [], shopify: null };
  const title = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1]?.trim() ?? "");
  const description = meta(body, "description") ?? meta(body, "og:description") ?? "";
  const imgs = new Set<string>();
  const og = meta(body, "og:image");
  if (og) imgs.add(og);
  for (const m of body.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) {
    try {
      const abs = new URL(m[1].startsWith("//") ? `https:${m[1]}` : m[1], r.url).toString();
      if (!/\.svg|data:|pixel|spacer|1x1/i.test(abs)) imgs.add(abs);
    } catch {}
    if (imgs.size > 40) break;
  }
  const isShopify = /cdn\.shopify\.com|Shopify\.theme|shopify-section/i.test(body);
  const shopify = isShopify ? await shopifyProducts(r.url, 60).catch(() => null) : null;
  const colors = [...new Set([...body.matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toLowerCase()))].slice(0, 12);
  let text = htmlToText(body);
  if (colors.length) text += `\n\n[Hex colors found in page source: ${colors.join(", ")}]`;
  return { url: r.url, title, description, text: text.slice(0, maxChars), images: [...imgs].slice(0, 40), shopify };
}

const EXT_KIND: Record<string, AssetKind> = {
  ".mp4": "video", ".mov": "video", ".webm": "video", ".m4v": "video",
  ".jpg": "image", ".jpeg": "image", ".png": "image", ".webp": "image", ".gif": "image",
  ".mp3": "audio", ".wav": "audio", ".m4a": "audio", ".aac": "audio",
  ".pdf": "doc", ".txt": "doc", ".md": "doc", ".csv": "doc", ".docx": "doc", ".json": "doc",
};
export const kindOf = (file: string): AssetKind => EXT_KIND[path.extname(file).toLowerCase()] ?? "doc";
const CT_EXT: Record<string, string> = {
  "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif",
  "video/mp4": ".mp4", "video/quicktime": ".mov", "video/webm": ".webm",
  "audio/mpeg": ".mp3", "audio/wav": ".wav", "audio/mp4": ".m4a", "application/pdf": ".pdf",
};

function hasYtDlp() {
  return spawnSync(process.platform === "win32" ? "where" : "which", ["yt-dlp"]).status === 0;
}

/**
 * Download a URL into the brand's library. Direct media URLs are downloaded; social/video pages
 * (TikTok, Instagram, YouTube, Facebook Ad Library…) go through yt-dlp when it's installed.
 */
export async function importUrl(brand: Brand, url: string, opts: Partial<Asset> = {}): Promise<Asset> {
  const dir = brandDir(brand.slug, "imports");
  const stamp = Date.now().toString(36);
  const head = await fetch(url, { headers: { "user-agent": UA }, redirect: "follow", signal: AbortSignal.timeout(60000) }).catch((e) => {
    throw new Error(`Couldn't reach ${url}: ${(e as Error).message}`);
  });
  const ct = (head.headers.get("content-type") ?? "").split(";")[0].trim();
  if (head.ok && (ct.startsWith("image/") || ct.startsWith("video/") || ct.startsWith("audio/") || ct === "application/pdf")) {
    const urlName = decodeURIComponent(path.basename(new URL(head.url).pathname)) || "file";
    const ext = path.extname(urlName) || CT_EXT[ct] || "";
    const file = path.join(dir, `${stamp}-${path.basename(urlName, path.extname(urlName)).slice(0, 60)}${ext}`);
    fs.writeFileSync(file, Buffer.from(await head.arrayBuffer()));
    return importFile(brand, file, { source: "link", sourceUrl: url, name: opts.name ?? urlName, kind: kindOf(file), move: true, ...opts });
  }
  try {
    await head.body?.cancel();
  } catch {}
  if (!hasYtDlp())
    throw new Error(
      `${url} is a web page, not a media file. To import videos from TikTok, Instagram or YouTube links, install yt-dlp (https://github.com/yt-dlp/yt-dlp#installation), or download the video and upload it.`,
    );
  const tmpl = path.join(dir, `${stamp}-%(title).60B.%(ext)s`);
  const r = spawnSync("yt-dlp", ["-f", "mp4/bv*+ba/b", "--merge-output-format", "mp4", "--no-playlist", "-o", tmpl, "--print", "after_move:filepath", url], {
    encoding: "utf8",
    timeout: 10 * 60 * 1000,
  });
  const file = r.stdout?.trim().split(/\r?\n/).pop();
  if (r.status !== 0 || !file || !fs.existsSync(file)) throw new Error(`yt-dlp couldn't download ${url}: ${(r.stderr ?? "").trim().split("\n").pop()}`);
  return importFile(brand, file, { source: "link", sourceUrl: url, name: opts.name ?? path.basename(file).replace(/^[a-z0-9]+-/, ""), kind: kindOf(file), move: true, ...opts });
}
