// Media: probe, thumbnails, frames, contact sheets, final assembly, library import.
// Interface: docs/ARCHITECTURE.md → "Media interface". ffmpeg only (child_process); captions via ./captions.
import fs from "node:fs";
import path from "node:path";
import type { Asset, AssetKind, Brand } from "@/lib/types";
import { assets } from "../repo";
import { brandDir, relPath } from "../paths";
import { mimeOf } from "../serveFile";
import { ffmpeg, ffprobe, run, FFMPEG, MediaError } from "./ffmpeg";
import { renderCaptionTrack, type CaptionPos, type CaptionStyle } from "./captions";

export { MediaError } from "./ffmpeg";
export { chunkWords, captionFrames } from "./captions";

// ─── basics ───────────────────────────────────────────────────────────────────
let ffOk: boolean | null = null;
export async function hasFfmpeg(): Promise<boolean> {
  if (ffOk) return true;
  try {
    await run(FFMPEG(), ["-version"]);
    await ffprobe(["-version"]);
    ffOk = true;
  } catch {
    ffOk = false;
  }
  return ffOk;
}

export interface Probe {
  durationSec: number | null;
  width: number | null;
  height: number | null;
  hasAudio: boolean;
  hasVideo: boolean;
}
export async function probe(file: string): Promise<Probe> {
  const out = await ffprobe(["-show_entries", "format=duration:stream=codec_type,width,height,duration", "-of", "json", file]);
  const j = JSON.parse(out) as { format?: { duration?: string }; streams?: { codec_type: string; width?: number; height?: number; duration?: string }[] };
  const v = j.streams?.find((s) => s.codec_type === "video");
  const d = parseFloat(j.format?.duration ?? v?.duration ?? "");
  return {
    durationSec: Number.isFinite(d) ? d : null,
    width: v?.width ?? null,
    height: v?.height ?? null,
    hasAudio: !!j.streams?.some((s) => s.codec_type === "audio"),
    hasVideo: !!v,
  };
}

/** JPEG thumbnail, 480 px wide. Works for videos (frame at ~1 s) and images. */
export async function thumbnail(file: string, out: string): Promise<string> {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const isVideo = /^video\//.test(mimeOf(file));
  let at = 0;
  if (isVideo) {
    const p = await probe(file).catch(() => null);
    at = p?.durationSec ? Math.min(1, p.durationSec / 3) : 0;
  }
  await ffmpeg([...(isVideo ? ["-ss", at.toFixed(2)] : []), "-i", file, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "4", out]);
  return out;
}

/** One JPEG every `everySec` seconds into outDir. */
export async function frames(file: string, outDir: string, everySec: number): Promise<string[]> {
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = Date.now().toString(36);
  await ffmpeg(["-i", file, "-vf", `fps=1/${Math.max(0.1, everySec)},scale=720:-2`, "-q:v", "4", path.join(outDir, `frame-${stamp}-%03d.jpg`)]);
  return fs
    .readdirSync(outDir)
    .filter((f) => f.startsWith(`frame-${stamp}-`))
    .sort()
    .map((f) => path.join(outDir, f));
}

/** A grid of evenly spaced frames (default 4 columns × 3 rows) — for the agent to look at a whole clip at once. */
export async function contactSheet(file: string, out: string, cols = 4): Promise<string> {
  const p = await probe(file);
  const rows = 3;
  const n = cols * rows;
  const dur = p.durationSec ?? 10;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await ffmpeg(["-i", file, "-vf", `fps=${(n / dur).toFixed(4)},scale=320:-2,tile=${cols}x${rows}:padding=4:color=white`, "-frames:v", "1", "-q:v", "4", out]);
  return out;
}

// ─── assemble ─────────────────────────────────────────────────────────────────
export interface AssembleSpec {
  clips: { file: string; trimStart?: number; trimEnd?: number; volume?: number }[];
  aspect: string;
  width: number;
  height: number;
  voiceover?: string;
  music?: { file: string; volume: number };
  captions?: { words: { w: string; start: number; end: number }[]; style: CaptionStyle; position: CaptionPos };
  out: string;
}

/**
 * Build the final cut: every clip fitted to the frame (cover crop when the aspect is close, otherwise a blurred
 * fill behind the fitted clip — never black bars), concatenated with its own audio, voiceover mixed in, music
 * ducked under speech, captions burned in the lower third. H.264/AAC, 30 fps, faststart.
 */
export async function assemble(spec: AssembleSpec, log?: (s: string) => void): Promise<string> {
  if (!spec.clips.length) throw new MediaError("Nothing to assemble: no clips.");
  const W = even(spec.width);
  const H = even(spec.height);
  const target = W / H;
  const workDir = path.join(path.dirname(spec.out), `.assemble-${Date.now().toString(36)}`);
  fs.mkdirSync(workDir, { recursive: true });
  try {
    const args: string[] = [];
    const filters: string[] = [];
    const vLabels: string[] = [];
    let total = 0;

    for (let i = 0; i < spec.clips.length; i++) {
      const c = spec.clips[i];
      if (!fs.existsSync(c.file)) throw new MediaError(`Clip not found: ${c.file}`);
      const p = await probe(c.file);
      const isImage = !p.hasVideo || /^image\//.test(mimeOf(c.file));
      const start = Math.max(0, c.trimStart ?? 0);
      const srcDur = isImage ? (c.trimEnd ?? 3) : (p.durationSec ?? 0);
      const end = Math.min(c.trimEnd ?? srcDur, srcDur || Infinity);
      const dur = Math.max(0.1, (Number.isFinite(end) ? end : srcDur) - start);
      if (isImage) args.push("-loop", "1", "-t", dur.toFixed(3), "-i", c.file);
      else args.push("-ss", start.toFixed(3), "-t", dur.toFixed(3), "-i", c.file);
      total += dur;

      const ratio = p.width && p.height ? p.width / p.height : target;
      const close = Math.abs(Math.log(ratio / target)) < 0.06;
      const norm = `fps=30,setsar=1`;
      if (close) {
        filters.push(`[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},${norm},format=yuv420p,trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS[v${i}]`);
      } else {
        filters.push(
          `[${i}:v]split=2[bg${i}][fg${i}]`,
          `[bg${i}]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=24:2,eq=brightness=-0.08[bgb${i}]`,
          `[fg${i}]scale=${W}:${H}:force_original_aspect_ratio=decrease[fgs${i}]`,
          `[bgb${i}][fgs${i}]overlay=(W-w)/2:(H-h)/2,${norm},format=yuv420p,trim=duration=${dur.toFixed(3)},setpts=PTS-STARTPTS[v${i}]`,
        );
      }
      const vol = c.volume ?? 1;
      if (p.hasAudio && !isImage) filters.push(`[${i}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${vol},apad,atrim=duration=${dur.toFixed(3)},asetpts=PTS-STARTPTS[a${i}]`);
      else filters.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${dur.toFixed(3)}[a${i}]`);
      vLabels.push(`[v${i}][a${i}]`);
    }
    filters.push(`${vLabels.join("")}concat=n=${spec.clips.length}:v=1:a=1[vcat][acat]`);

    let next = spec.clips.length;
    let speech = "acat";
    if (spec.voiceover) {
      if (!fs.existsSync(spec.voiceover)) throw new MediaError(`Voiceover not found: ${spec.voiceover}`);
      args.push("-i", spec.voiceover);
      filters.push(`[${next}:a]aresample=48000,aformat=channel_layouts=stereo[vo]`, `[acat][vo]amix=inputs=2:duration=first:normalize=0[speech]`);
      speech = "speech";
      next++;
    }
    let aOut = speech;
    if (spec.music) {
      if (!fs.existsSync(spec.music.file)) throw new MediaError(`Music not found: ${spec.music.file}`);
      args.push("-stream_loop", "-1", "-i", spec.music.file);
      filters.push(
        `[${next}:a]aresample=48000,aformat=channel_layouts=stereo,volume=${spec.music.volume},atrim=duration=${total.toFixed(3)},afade=t=out:st=${Math.max(0, total - 1).toFixed(3)}:d=1[mus]`,
        `[${speech}]asplit=2[sp1][sp2]`,
        `[mus][sp2]sidechaincompress=threshold=0.03:ratio=8:attack=15:release=350[duck]`,
        `[sp1][duck]amix=inputs=2:duration=first:normalize=0[mix]`,
      );
      aOut = "mix";
      next++;
    }
    let vOut = "vcat";
    if (spec.captions?.words.length) {
      const track = await renderCaptionTrack(spec.captions.words, { width: W, height: H, style: spec.captions.style, position: spec.captions.position, duration: total, dir: path.join(workDir, "captions") });
      if (track) {
        args.push("-f", "concat", "-safe", "0", "-i", track.list);
        filters.push(`[${next}:v]format=rgba,setpts=PTS-STARTPTS[cap]`, `[vcat][cap]overlay=0:${track.y}:eof_action=pass:format=auto[vcap]`);
        vOut = "vcap";
        log?.(`Captions: ${track.count} frames`);
        next++;
      }
    }
    filters.push(`[${aOut}]alimiter=limit=0.95[aout]`);

    fs.mkdirSync(path.dirname(spec.out), { recursive: true });
    let lastPct = -1;
    await ffmpeg(
      [
        ...args,
        "-filter_complex",
        filters.join(";"),
        "-map",
        `[${vOut}]`,
        "-map",
        "[aout]",
        "-t",
        total.toFixed(3),
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "20",
        "-pix_fmt",
        "yuv420p",
        "-r",
        "30",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        spec.out,
      ],
      {
        onLine: (l) => {
          const m = /time=(\d+):(\d+):([\d.]+)/.exec(l);
          if (m && log) {
            const t = +m[1] * 3600 + +m[2] * 60 + +m[3];
            const pct = Math.min(100, Math.floor((t / total) * 10) * 10);
            if (pct > lastPct) log(`Rendering ${(lastPct = pct)}%`);
          }
        },
      },
    );
    log?.(`Assembled ${spec.clips.length} clip(s), ${total.toFixed(1)} s → ${path.basename(spec.out)}`);
    return spec.out;
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

// ─── library import ───────────────────────────────────────────────────────────
export function kindOf(file: string): AssetKind {
  const m = mimeOf(file);
  if (m.startsWith("video/")) return "video";
  if (m.startsWith("image/")) return "image";
  if (m.startsWith("audio/")) return "audio";
  return "doc";
}

function uniquePath(dir: string, name: string) {
  const ext = path.extname(name);
  const base = path.basename(name, ext).replace(/[^\w.\- ]+/g, "_").slice(0, 80) || "file";
  let p = path.join(dir, base + ext);
  for (let i = 2; fs.existsSync(p); i++) p = path.join(dir, `${base}-${i}${ext}`);
  return p;
}

/**
 * Bring a file into the brand's library: copy (or move) it to
 * $PHANTOM_HOME/brands/<slug>/library/<kind>s/, probe it, make a thumbnail, create the Asset.
 */
export async function importFile(brand: Brand, srcAbs: string, opts: Partial<Asset> & { kind?: AssetKind; move?: boolean } = {}): Promise<Asset> {
  if (!fs.existsSync(srcAbs)) throw new MediaError(`File not found: ${srcAbs}`);
  const kind = opts.kind ?? kindOf(srcAbs);
  const dir = brandDir(brand.slug, "library", `${kind}s`);
  const dest = uniquePath(dir, path.basename(srcAbs));
  if (opts.move) {
    try {
      fs.renameSync(srcAbs, dest);
    } catch {
      fs.copyFileSync(srcAbs, dest); // across devices
      fs.rmSync(srcAbs, { force: true });
    }
  } else fs.copyFileSync(srcAbs, dest);

  let meta: Probe | null = null;
  let thumbRel: string | null = null;
  if (kind === "video" || kind === "image" || kind === "audio") meta = await probe(dest).catch(() => null);
  if (kind === "video" || kind === "image") {
    try {
      const t = await thumbnail(dest, path.join(brandDir(brand.slug, "library", "thumbs"), `${path.basename(dest, path.extname(dest))}-${Date.now().toString(36)}.jpg`));
      thumbRel = relPath(t);
    } catch {
      thumbRel = null; // no ffmpeg / unreadable: the UI falls back to the file itself
    }
  }
  return assets.create({
    brandId: brand.id,
    kind,
    source: opts.source ?? "upload",
    name: opts.name ?? path.basename(srcAbs, path.extname(srcAbs)),
    path: relPath(dest),
    thumbPath: thumbRel,
    mime: mimeOf(dest),
    bytes: fs.statSync(dest).size,
    durationSec: kind === "image" ? null : (meta?.durationSec ?? null),
    width: meta?.width ?? null,
    height: meta?.height ?? null,
    folder: opts.folder ?? "",
    tags: opts.tags ?? [],
    description: opts.description ?? "",
    videoId: opts.videoId ?? null,
    sourceUrl: opts.sourceUrl ?? null,
  });
}
