// Saves an uploaded file into the brand's library and creates the Asset.
// TODO(media): swap to media.importFile from src/server/media once it lands — it does the same plus richer probing.
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { assets } from "@/server/repo";
import { brandDir, relPath } from "@/server/paths";
import { mimeOf } from "@/server/serveFile";
import type { Asset, AssetKind, AssetSource, Brand } from "@/lib/types";

const pexec = promisify(execFile);

export function kindOf(mime: string, name: string): AssetKind {
  const m = !mime || mime === "application/octet-stream" ? mimeOf(name) : mime;
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("image/")) return "image";
  if (m.startsWith("audio/")) return "audio";
  return "doc";
}

function safeName(name: string) {
  const base = path.basename(name).replace(/[^\w.\- ()&]+/g, "_").slice(-120) || "file";
  return base;
}

function uniquePath(dir: string, name: string) {
  let p = path.join(dir, name);
  const ext = path.extname(name);
  const stem = name.slice(0, name.length - ext.length);
  for (let i = 2; fs.existsSync(p); i++) p = path.join(dir, `${stem} (${i})${ext}`);
  return p;
}

async function probe(abs: string) {
  try {
    const { stdout } = await pexec("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", abs], { timeout: 20000 });
    const d = JSON.parse(stdout);
    const v = (d.streams ?? []).find((s: { codec_type: string }) => s.codec_type === "video");
    const dur = parseFloat(d.format?.duration);
    return { durationSec: isFinite(dur) ? dur : null, width: v?.width ?? null, height: v?.height ?? null };
  } catch {
    return { durationSec: null, width: null, height: null };
  }
}

async function thumb(abs: string, durationSec: number | null): Promise<string | null> {
  const out = path.join(path.dirname(abs), ".thumbs", path.basename(abs) + ".jpg");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  try {
    const at = durationSec ? Math.min(1, durationSec / 3) : 0;
    await pexec("ffmpeg", ["-y", "-v", "error", "-ss", String(at), "-i", abs, "-frames:v", "1", "-vf", "scale=480:-2", out], { timeout: 30000 });
    return fs.existsSync(out) ? out : null;
  } catch {
    return null;
  }
}

export async function saveToLibrary(
  brand: Brand,
  data: Buffer,
  name: string,
  opts: { mime?: string; folder?: string; source?: AssetSource; kind?: AssetKind; sourceUrl?: string | null; tags?: string[] } = {},
): Promise<Asset> {
  const mime = !opts.mime || opts.mime === "application/octet-stream" ? mimeOf(name) : opts.mime;
  const kind = opts.kind ?? kindOf(mime, name);
  const dir = brandDir(brand.slug, "library", `${kind}s`);
  const abs = uniquePath(dir, safeName(name));
  fs.writeFileSync(abs, data);
  const meta = kind === "video" || kind === "image" || kind === "audio" ? await probe(abs) : { durationSec: null, width: null, height: null };
  const t = kind === "video" ? await thumb(abs, meta.durationSec) : null;
  return assets.create({
    brandId: brand.id,
    kind,
    source: opts.source ?? "upload",
    name: path.basename(abs),
    path: relPath(abs),
    thumbPath: t ? relPath(t) : null,
    mime,
    bytes: data.length,
    durationSec: meta.durationSec,
    width: meta.width,
    height: meta.height,
    folder: opts.folder ?? "",
    tags: opts.tags ?? [],
    description: "",
    videoId: null,
    sourceUrl: opts.sourceUrl ?? null,
  });
}
