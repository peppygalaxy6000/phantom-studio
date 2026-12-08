import fs from "node:fs";
import path from "node:path";
import { assets, brands } from "@/server/repo";
import { brandDir, relPath } from "@/server/paths";
import { mimeOf } from "@/server/serveFile";
import { HttpError } from "@/server/http";
import type { Asset, AssetKind, ID } from "@/lib/types";

export function kindOf(mime: string, name: string): AssetKind {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  const ext = path.extname(name).toLowerCase();
  if ([".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(ext)) return "image";
  if ([".mp4", ".mov", ".webm", ".m4v"].includes(ext)) return "video";
  if ([".mp3", ".wav", ".m4a", ".aac"].includes(ext)) return "audio";
  return "doc";
}

const SUBDIR: Record<AssetKind, string> = { image: "images", video: "videos", audio: "audio", doc: "docs" };

/** Save an uploaded File into the brand's library folder and create its Asset row. */
export async function saveUpload(brandId: ID, file: File, folder: string): Promise<Asset> {
  const brand = brands.get(brandId);
  if (!brand) throw new HttpError(404, "Brand not found");
  const safe = path.basename(file.name || "upload").replace(/[^\w.\- ]+/g, "_").slice(-120) || "upload";
  const mime = file.type || mimeOf(safe);
  const kind = kindOf(mime, safe);
  const dir = brandDir(brand.slug, "library", SUBDIR[kind]);
  let target = path.join(dir, safe);
  if (fs.existsSync(target)) {
    const ext = path.extname(safe);
    target = path.join(dir, `${path.basename(safe, ext)}-${Date.now().toString(36)}${ext}`);
  }
  const buf = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(target, buf);
  return assets.create({
    brandId,
    kind,
    source: "upload",
    name: safe,
    path: relPath(target),
    thumbPath: null,
    mime,
    bytes: buf.length,
    durationSec: null,
    width: null,
    height: null,
    folder,
    tags: [],
    description: "",
    videoId: null,
    sourceUrl: null,
  });
}
