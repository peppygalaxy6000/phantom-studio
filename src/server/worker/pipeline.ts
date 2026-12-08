// Deterministic generation steps shared by the worker and the `phantom` agent tool:
// reference images, scene start frames, scene clips, cost estimates. Code, not prompts, so it's reliable.
import fs from "node:fs";
import path from "node:path";
import type { Brand, Capability, CostEstimate, ID, Scene, Storyboard, Video } from "@/lib/types";
import { assets, brain, brands, providers, videos } from "@/server/repo";
import { absPath, brandDir } from "@/server/paths";
import { generate, estimate, pickProvider, type GenRequest } from "@/server/providers";
import { importFile } from "@/server/media";
import { getFormat } from "@/server/formats";

export interface PipeCtx {
  log: (s: string) => void;
  signal?: AbortSignal;
}

export class UserFacingError extends Error {}

const CAP_LABEL: Record<Capability, string> = {
  image: "image generation",
  image_edit: "image editing (reference images)",
  video_t2v: "text-to-video",
  video_i2v: "image-to-video",
  video_talking: "talking video (native audio)",
  tts: "voiceover (TTS)",
  music: "music",
  sfx: "sound effects",
};
export function noProviderError(cap: Capability): UserFacingError {
  return new UserFacingError(
    `No provider connected for ${CAP_LABEL[cap]}. Add an API key that covers it in Settings → Providers (e.g. KIE.ai or fal.ai), then press Regenerate.`,
  );
}

export function mustVideo(id: ID): Video {
  const v = videos.get(id);
  if (!v) throw new UserFacingError(`Video ${id} not found (it may have been deleted).`);
  return v;
}
export function mustBrand(id: ID): Brand {
  const b = brands.get(id);
  if (!b) throw new UserFacingError(`Brand ${id} not found.`);
  return b;
}

/**
 * Read-modify-write the storyboard atomically. `fn` must be synchronous (node:sqlite is sync, so no other
 * writer can interleave between the read and the write inside this process).
 */
export function mutateStoryboard(videoId: ID, fn: (sb: Storyboard) => void, versionNote?: string): Storyboard {
  const v = mustVideo(videoId);
  if (!v.storyboard) throw new UserFacingError("This video has no storyboard yet.");
  const sb = structuredClone(v.storyboard);
  fn(sb);
  videos.update(videoId, { storyboard: sb }, versionNote);
  return sb;
}

const assetAbs = (id: ID | null | undefined): string | null => {
  if (!id) return null;
  const a = assets.get(id);
  if (!a) return null;
  const p = absPath(a.path);
  return fs.existsSync(p) ? p : null;
};

/** Product photos from the Brain product linked to the brief (falls back to the brand's first product with images). */
export function productImagePaths(v: Video, max = 3): string[] {
  const ids: ID[] = [];
  const prod = v.brief.productId ? brain.get(v.brief.productId) : null;
  const fromItem = (it: ReturnType<typeof brain.get>) => ((it?.data?.imageAssetIds as ID[] | undefined) ?? []).forEach((x) => ids.push(x));
  if (prod) fromItem(prod);
  if (!ids.length) for (const p of brain.list(v.brandId, "product")) if (!ids.length) fromItem(p);
  for (const r of v.brief.referenceAssetIds ?? []) {
    const a = assets.get(r);
    if (a?.kind === "image" && /product/i.test(`${a.folder} ${a.tags.join(" ")} ${a.name}`)) ids.push(r);
  }
  return [...new Set(ids)].map(assetAbs).filter((p): p is string => !!p).slice(0, max);
}

function outDir(v: Video, sub: string) {
  const b = mustBrand(v.brandId);
  return brandDir(b.slug, "generated", v.id, sub);
}

async function saveGenerated(v: Video, file: string, kind: "image" | "video" | "audio", folder: string, name: string, description: string) {
  const b = mustBrand(v.brandId);
  return importFile(b, file, { kind, source: "generated", folder, videoId: v.id, name, description, move: true });
}

const titleFolder = (v: Video) => (v.storyboard?.title || v.title).replace(/[\\/]/g, "-").slice(0, 60);

// ─── references ─────────────────────────────────────────────────────────────
export async function generateReference(videoId: ID, refId: ID, ctx: PipeCtx): Promise<void> {
  let v = mustVideo(videoId);
  const ref = v.storyboard?.references.find((r) => r.id === refId);
  if (!ref) throw new UserFacingError(`Reference ${refId} not found in the storyboard.`);
  const productImgs = ref.kind === "product" || ref.kind === "set" ? productImagePaths(v) : [];
  const styleImgs = (v.brief.referenceAssetIds ?? [])
    .map((id) => assets.get(id))
    .filter((a) => a?.kind === "image" && ref.kind === "style")
    .map((a) => assetAbs(a!.id))
    .filter((p): p is string => !!p);
  const images = [...productImgs, ...styleImgs].slice(0, 4);
  let cap: Capability = images.length ? "image_edit" : "image";
  let provider = pickProvider(cap);
  if (!provider && cap === "image_edit" && pickProvider("image")) {
    ctx.log("No image-editing provider: generating the reference from the prompt only (product may look less exact).");
    cap = "image";
    provider = pickProvider("image");
    images.length = 0;
  }
  if (!provider) {
    mutateStoryboard(videoId, (sb) => {
      const r = sb.references.find((x) => x.id === refId);
      if (r) r.status = "failed";
    });
    throw noProviderError(cap);
  }
  mutateStoryboard(videoId, (sb) => {
    const r = sb.references.find((x) => x.id === refId);
    if (r) r.status = "generating";
  });
  ctx.log(`Generating reference “${ref.name}” (${cap}${images.length ? `, ${images.length} product image(s)` : ""})`);
  try {
    const aspect = ref.kind === "character" ? "16:9" : ref.kind === "set" ? v.brief.aspect || "9:16" : "1:1";
    const res = await generate(
      { capability: cap, prompt: ref.prompt, images: images.length ? images : undefined, aspect, providerId: provider.id },
      { outDir: outDir(v, "references"), log: ctx.log, signal: ctx.signal, ctx: { brandId: v.brandId, videoId, what: `Reference: ${ref.name}` } },
    );
    if (!res.files[0]) throw new Error("The provider returned no image.");
    v = mustVideo(videoId);
    const a = await saveGenerated(v, res.files[0], "image", `References/${titleFolder(v)}`, `${ref.name}`, ref.prompt);
    mutateStoryboard(videoId, (sb) => {
      const r = sb.references.find((x) => x.id === refId);
      if (r) {
        r.assetId = a.id;
        r.status = "ready";
      }
      // Start frames built on the old reference are stale now.
      for (const sc of sb.scenes) if (sc.referenceIds.includes(refId) && sc.startFrameAssetId) sc.startFrameAssetId = null;
    });
  } catch (e) {
    mutateStoryboard(videoId, (sb) => {
      const r = sb.references.find((x) => x.id === refId);
      if (r) r.status = "failed";
    });
    throw e;
  }
}

// ─── start frames ───────────────────────────────────────────────────────────
export function sceneReferencePaths(v: Video, sc: Scene): string[] {
  const refs = v.storyboard?.references ?? [];
  const chosen = sc.referenceIds.length ? refs.filter((r) => sc.referenceIds.includes(r.id)) : refs;
  return chosen.map((r) => assetAbs(r.assetId)).filter((p): p is string => !!p).slice(0, 4);
}

export async function generateFrame(videoId: ID, sceneId: ID, ctx: PipeCtx, override?: Partial<Scene>): Promise<ID> {
  let v = mustVideo(videoId);
  const base = v.storyboard?.scenes.find((s) => s.id === sceneId);
  if (!base) throw new UserFacingError(`Scene ${sceneId} not found.`);
  const sc = { ...base, ...(override ?? {}) };
  if (!sc.imagePrompt.trim()) throw new UserFacingError(`Scene ${sc.index + 1} has no image prompt.`);
  const images = sceneReferencePaths(v, sc);
  const cap: Capability = images.length ? "image_edit" : "image";
  const provider = pickProvider(cap) ?? (cap === "image_edit" ? pickProvider("image") : null);
  if (!provider) throw noProviderError(cap);
  const useCap: Capability = provider.capabilities.includes(cap) ? cap : "image";
  ctx.log(`Start frame for scene ${sc.index + 1}${override ? " (hook variant)" : ""} (${useCap})`);
  const res = await generate(
    {
      capability: useCap,
      prompt: sc.imagePrompt,
      images: useCap === "image_edit" ? images : undefined,
      aspect: v.brief.aspect || "9:16",
      providerId: provider.id,
    },
    { outDir: outDir(v, "frames"), log: ctx.log, signal: ctx.signal, ctx: { brandId: v.brandId, videoId, what: `Start frame: scene ${sc.index + 1}` } },
  );
  if (!res.files[0]) throw new Error("The provider returned no image.");
  v = mustVideo(videoId);
  const a = await saveGenerated(v, res.files[0], "image", `Frames/${titleFolder(v)}`, `Scene ${sc.index + 1} frame`, sc.imagePrompt);
  if (!override) {
    mutateStoryboard(videoId, (sb) => {
      const s = sb.scenes.find((x) => x.id === sceneId);
      if (s) {
        s.startFrameAssetId = a.id;
        s.clipAssetId = null;
        s.status = "pending";
      }
    });
  }
  return a.id;
}

// ─── clips ──────────────────────────────────────────────────────────────────
/** Which video capability a scene renders with, given the format and the connected providers. */
export function clipCapability(v: Video, sc: Scene): { cap: Capability; needsFrame: boolean } | null {
  const fmt = getFormat(v.brief.format);
  const allowed = new Set([...(fmt?.needs ?? []), ...(fmt?.optional ?? [])]);
  const anyVideo = !fmt || ![...allowed].some((c) => c.startsWith("video_"));
  const ok = (c: Capability) => (anyVideo || allowed.has(c)) && !!pickProvider(c);
  if (sc.dialogue.trim() && ok("video_talking")) return { cap: "video_talking", needsFrame: !!(sc.startFrameAssetId || sc.imagePrompt) };
  if (ok("video_i2v")) return { cap: "video_i2v", needsFrame: true };
  if (ok("video_t2v")) return { cap: "video_t2v", needsFrame: false };
  if (pickProvider("video_i2v")) return { cap: "video_i2v", needsFrame: true };
  if (pickProvider("video_t2v")) return { cap: "video_t2v", needsFrame: false };
  return null;
}

export function videoPromptFor(sc: Scene, cap: Capability): string {
  let p = sc.videoPrompt || sc.shot;
  if (cap === "video_talking" && sc.dialogue.trim() && !p.includes(sc.dialogue.trim().slice(0, 20)))
    p += `\nThey say, word for word: "${sc.dialogue.trim()}"`;
  return p;
}

/**
 * Render one scene's clip. Returns the clip asset id. With `override` (hook variant), renders a separate clip
 * and leaves the storyboard scene untouched.
 */
export async function renderScene(videoId: ID, sceneId: ID, ctx: PipeCtx, override?: Partial<Scene>): Promise<ID> {
  let v = mustVideo(videoId);
  const base = v.storyboard?.scenes.find((s) => s.id === sceneId);
  if (!base) throw new UserFacingError(`Scene ${sceneId} not found.`);
  const sc: Scene = { ...base, ...(override ?? {}) };
  if (!override && sc.brollAssetId && assets.get(sc.brollAssetId)) {
    ctx.log(`Scene ${sc.index + 1}: reusing library clip instead of generating`);
    mutateStoryboard(videoId, (sb) => {
      const s = sb.scenes.find((x) => x.id === sceneId);
      if (s) {
        s.clipAssetId = sc.brollAssetId;
        s.status = "ready";
      }
    });
    return sc.brollAssetId;
  }
  const choice = clipCapability(v, sc);
  if (!choice) throw noProviderError("video_i2v");
  let frameId = sc.startFrameAssetId;
  const changedImage = override && override.imagePrompt && override.imagePrompt !== base.imagePrompt;
  if (choice.needsFrame && (!frameId || changedImage)) {
    if (pickProvider("image") || pickProvider("image_edit")) frameId = await generateFrame(videoId, sceneId, ctx, changedImage ? override : undefined);
    else if (choice.cap === "video_i2v") throw noProviderError("image");
  }
  if (!override)
    mutateStoryboard(videoId, (sb) => {
      const s = sb.scenes.find((x) => x.id === sceneId);
      if (s) s.status = "generating";
    });
  v = mustVideo(videoId);
  const frame = assetAbs(frameId);
  const provider = pickProvider(choice.cap)!;
  ctx.log(`Scene ${sc.index + 1}${override ? " (hook variant)" : ""}: ${choice.cap} via ${provider.label}, ${sc.durationSec}s`);
  try {
    const res = await generate(
      {
        capability: choice.cap,
        prompt: videoPromptFor(sc, choice.cap),
        images: frame ? [frame] : choice.cap === "video_talking" ? sceneReferencePaths(v, sc) : undefined,
        durationSec: sc.durationSec,
        aspect: v.brief.aspect || "9:16",
        withAudio: choice.cap === "video_talking",
        text: choice.cap === "video_talking" ? sc.dialogue : undefined,
        providerId: provider.id,
      },
      { outDir: outDir(v, "clips"), log: ctx.log, signal: ctx.signal, ctx: { brandId: v.brandId, videoId, what: `Clip: scene ${sc.index + 1}` } },
    );
    if (!res.files[0]) throw new Error("The provider returned no video.");
    v = mustVideo(videoId);
    const a = await saveGenerated(
      v,
      res.files[0],
      "video",
      `Clips/${titleFolder(v)}`,
      `Scene ${sc.index + 1}${override ? " (hook variant)" : ""}`,
      `${sc.shot}\n${sc.videoPrompt}`.trim(),
    );
    if (!override)
      mutateStoryboard(videoId, (sb) => {
        const s = sb.scenes.find((x) => x.id === sceneId);
        if (s) {
          s.clipAssetId = a.id;
          s.status = "ready";
          s.qc = null;
        }
      });
    return a.id;
  } catch (e) {
    if (!override)
      mutateStoryboard(videoId, (sb) => {
        const s = sb.scenes.find((x) => x.id === sceneId);
        if (s) s.status = "failed";
      });
    throw e;
  }
}

// ─── music / voice ──────────────────────────────────────────────────────────
export const totalDuration = (sb: Storyboard) => sb.scenes.reduce((t, s) => t + s.durationSec, 0);

export async function generateMusic(v: Video, ctx: PipeCtx): Promise<string | null> {
  const sb = v.storyboard!;
  if (!sb.music.trim() || /^(none|no music)/i.test(sb.music.trim()) || !pickProvider("music")) return null;
  ctx.log(`Music: ${sb.music.slice(0, 80)}`);
  const res = await generate(
    { capability: "music", prompt: sb.music, style: sb.music, instrumental: true, durationSec: Math.ceil(totalDuration(sb)) + 2 },
    { outDir: outDir(v, "audio"), log: ctx.log, signal: ctx.signal, ctx: { brandId: v.brandId, videoId: v.id, what: "Music bed" } },
  );
  return res.files[0] ?? null;
}

export async function generateVoiceover(v: Video, text: string, ctx: PipeCtx): Promise<string | null> {
  if (!text.trim() || !pickProvider("tts")) return null;
  ctx.log("Voiceover (TTS)");
  const res = await generate(
    { capability: "tts", prompt: text, text },
    { outDir: outDir(v, "audio"), log: ctx.log, signal: ctx.signal, ctx: { brandId: v.brandId, videoId: v.id, what: "Voiceover" } },
  );
  return res.files[0] ?? null;
}

// ─── cost estimate ──────────────────────────────────────────────────────────
export function estimateVideo(v: Video): CostEstimate {
  const sb = v.storyboard;
  const lines: CostEstimate["lines"] = [];
  const add = (label: string, req: GenRequest, qty = 1) => {
    const e = estimate(req);
    const prov = e.providerId ? (providers.get(e.providerId)?.label ?? e.providerId) : "no provider";
    lines.push({
      label,
      provider: prov,
      model: e.model,
      qty,
      unit: req.capability.startsWith("video") ? `${req.durationSec ?? 5}s clip` : req.capability,
      usd: e.usd == null ? null : e.usd * qty,
      credits: e.credits == null ? null : e.credits * qty,
    });
  };
  if (!sb) return { lines, totalUsd: null, totalCredits: null };
  const pendingRefs = sb.references.filter((r) => r.status !== "ready");
  if (pendingRefs.length) add("Reference images", { capability: "image_edit", prompt: "", aspect: "1:1" }, pendingRefs.length);
  const variants = Math.max(1, sb.hookVariants.length + 1);
  for (const sc of sb.scenes) {
    if (sc.brollAssetId || (sc.clipAssetId && sc.status === "ready")) continue;
    const c = clipCapability(v, sc);
    if (!c) {
      lines.push({ label: `Scene ${sc.index + 1}`, provider: "no provider", model: "—", qty: 1, unit: "clip", usd: null, credits: null });
      continue;
    }
    if (c.needsFrame && !sc.startFrameAssetId) add(`Scene ${sc.index + 1} start frame`, { capability: "image_edit", prompt: "", aspect: v.brief.aspect });
    add(`Scene ${sc.index + 1} clip`, { capability: c.cap, prompt: "", durationSec: sc.durationSec, aspect: v.brief.aspect, withAudio: c.cap === "video_talking" });
  }
  if (variants > 1 && sb.scenes[0]) {
    const sc = sb.scenes[0];
    const c = clipCapability(v, sc);
    if (c) add("Hook variant clips", { capability: c.cap, prompt: "", durationSec: sc.durationSec, aspect: v.brief.aspect }, variants - 1);
  }
  if (sb.music.trim() && !/^(none|no music)/i.test(sb.music.trim()) && pickProvider("music"))
    add("Music bed", { capability: "music", prompt: "", durationSec: totalDuration(sb) });
  const known = lines.filter((l) => l.usd != null);
  const knownC = lines.filter((l) => l.credits != null);
  return {
    lines,
    totalUsd: known.length ? Math.round(known.reduce((t, l) => t + (l.usd ?? 0), 0) * 100) / 100 : null,
    totalCredits: knownC.length ? Math.round(knownC.reduce((t, l) => t + (l.credits ?? 0), 0)) : null,
  };
}

export function fileExists(p: string | null | undefined): p is string {
  return !!p && fs.existsSync(p);
}
export const assetPath = assetAbs;
export { path };
