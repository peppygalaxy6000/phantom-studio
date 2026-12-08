// video.render: references → clips (with b-roll reuse) → auto-QC with up to 2 re-renders → edit/assemble
// (voiceover, music, captions) → one final per hook variant → Library ("Finished") → Completed.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { ID, QcResult, Scene, Storyboard, Video } from "@/lib/types";
import { assets, brands, jobs, videos } from "@/server/repo";
import { absPath, brandDir } from "@/server/paths";
import { pickProvider, transcribe } from "@/server/providers";
import { assemble, contactSheet, importFile, probe, type AssembleSpec } from "@/server/media";
import { getSettings } from "@/server/repo";
import {
  UserFacingError,
  assetPath,
  clipCapability,
  generateMusic,
  generateReference,
  generateVoiceover,
  mustBrand,
  mustVideo,
  mutateStoryboard,
  renderScene,
  type PipeCtx,
} from "./pipeline";
import type { HandlerCtx } from "./types";

const DIMS: Record<string, [number, number]> = { "9:16": [1080, 1920], "1:1": [1080, 1080], "4:5": [1080, 1350], "16:9": [1920, 1080] };

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  const q = [...items];
  await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) await fn(q.shift()!); }));
}

// ─── QC ─────────────────────────────────────────────────────────────────────
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
/** Share of the script's words that appear in the transcript (order-insensitive). */
export function speechMatch(script: string, heard: string): number {
  const want = norm(script);
  if (!want.length) return 1;
  const got = new Map<string, number>();
  for (const w of norm(heard)) got.set(w, (got.get(w) ?? 0) + 1);
  let hit = 0;
  for (const w of want) {
    const c = got.get(w) ?? 0;
    if (c > 0) {
      hit++;
      got.set(w, c - 1);
    }
  }
  return hit / want.length;
}

async function speechQc(v: Video, sc: Scene, h: HandlerCtx): Promise<string[]> {
  if (!sc.dialogue.trim() || !sc.clipAssetId || sc.brollAssetId) return [];
  const c = clipCapability(v, sc);
  if (c?.cap !== "video_talking") return [];
  const file = assetPath(sc.clipAssetId);
  if (!file) return [];
  const t = await transcribe(file).catch(() => null);
  if (!t) return [];
  const score = speechMatch(sc.dialogue, t.text);
  h.log(`QC scene ${sc.index + 1} speech: ${Math.round(score * 100)}% of the script heard`);
  return score < 0.7 ? [`Spoken words don't match the script (${Math.round(score * 100)}% match). Heard: "${t.text.slice(0, 160)}"`] : [];
}

/** Visual QC by the agent: looks at contact sheets of each clip next to the references. */
async function visualQc(v: Video, scenes: Scene[], h: HandlerCtx, round: number): Promise<Map<ID, string[]>> {
  const out = new Map<ID, string[]>();
  if (!getSettings().agentCli || !scenes.length) return out;
  const dir = path.join(absPath(""), "work", h.job.id, `qc-${round}`);
  fs.mkdirSync(dir, { recursive: true });
  const sheets: string[] = [];
  for (const sc of scenes) {
    const file = assetPath(sc.clipAssetId);
    if (!file) continue;
    const sheet = path.join(dir, `scene-${sc.index + 1}.jpg`);
    try {
      await contactSheet(file, sheet, 4);
      sheets.push(`- Scene ${sc.index + 1} (id ${sc.id}): contact sheet \`${sheet}\`\n  Shot: ${sc.shot}\n  Dialogue: ${sc.dialogue || "(none)"}\n  On-screen text planned: ${sc.onScreenText || "(none)"}`);
    } catch (e) {
      h.log(`QC: couldn't make a contact sheet for scene ${sc.index + 1}: ${(e as Error).message}`);
    }
  }
  if (!sheets.length) return out;
  const refs = v.storyboard!.references
    .filter((r) => r.assetId)
    .map((r) => `- ${r.kind} "${r.name}": \`${assetPath(r.assetId)}\``)
    .join("\n");
  const skill = v.brief.format;
  await h.agent(
    `
Quality-check rendered video clips before they're edited into an ad. Be strict but fair: flag only problems a viewer would notice.

## References (what things must look like)
${refs || "(none)"}

## Clips to check (each contact sheet shows frames across the clip, left→right, top→bottom)
${sheets.join("\n")}

Open every reference image and contact sheet with your Read tool. For each scene, check:
1. Garbled, misspelled or random text/letters anywhere in frame (labels, signs, packaging).
2. Broken anatomy: extra/missing fingers, melted or warped faces, limbs merging, eyes wrong.
3. Product doesn't match the product reference (wrong shape, colour, label, logo).
4. Character doesn't match their reference (different face, hair, age) or changes mid-clip.
5. The clip doesn't show what the shot describes, or it's frozen / nearly static when it should move.
Also read the QC checklist in the format skill if one exists (\`./phantom format skill ${skill}\` gives its path).

Write \`qc.json\` in this folder: an array with one entry per scene:
\`[{"sceneId": "…", "pass": true|false, "issues": ["short, specific issue a re-render could fix"]}]\`
Then you're done. Don't regenerate anything yourself.
`,
    { sub: `qc-${round}`, timeoutMs: 15 * 60 * 1000 },
  ).then(({ dir: d }) => {
    try {
      const arr = JSON.parse(fs.readFileSync(path.join(d, "qc.json"), "utf8")) as { sceneId: string; pass: boolean; issues?: string[] }[];
      for (const r of arr) if (!r.pass) out.set(r.sceneId, (r.issues ?? ["Failed visual QC"]).map(String));
    } catch {
      h.log("QC: the agent didn't write a readable qc.json; skipping visual QC this round.");
    }
  });
  return out;
}

// ─── assembly ───────────────────────────────────────────────────────────────
function captionStyle(sb: Storyboard): "tiktok" | "bold" | "minimal" | null {
  const c = sb.captions.toLowerCase();
  if (/\b(none|no captions|off)\b/.test(c)) return null;
  if (c.includes("minimal")) return "minimal";
  if (c.includes("bold")) return "bold";
  return "tiktok";
}
const captionPos = (sb: Storyboard): "lower" | "center" => (/center|middle/i.test(sb.captions) ? "center" : "lower");

function cacheFile(dir: string, key: string, ext: string) {
  return path.join(dir, `${crypto.createHash("sha1").update(key).digest("hex").slice(0, 12)}${ext}`);
}

async function editCut(
  v: Video,
  clips: { file: string; dur: number }[],
  audio: { voiceover: string | null; music: string | null },
  out: string,
  h: HandlerCtx,
): Promise<string> {
  const sb = v.storyboard!;
  const [width, height] = DIMS[v.brief.aspect] ?? DIMS["9:16"];
  const specClips: AssembleSpec["clips"] = [];
  for (const c of clips) {
    const p = await probe(c.file).catch(() => null);
    const len = p?.durationSec ?? c.dur;
    specClips.push({ file: c.file, trimStart: 0, trimEnd: Math.min(len, c.dur + 0.25), volume: audio.voiceover ? 0 : 1 });
  }
  const base: AssembleSpec = {
    clips: specClips,
    aspect: v.brief.aspect || "9:16",
    width,
    height,
    voiceover: audio.voiceover ?? undefined,
    music: audio.music ? { file: audio.music, volume: audio.voiceover || sb.scenes.some((s) => s.dialogue.trim()) ? 0.18 : 0.6 } : undefined,
    out,
  };
  const style = captionStyle(sb);
  if (!style) return assemble(base, h.log);
  // Pass 1 without captions → transcribe for word timings → pass 2 with captions.
  const rough = out.replace(/\.mp4$/, ".rough.mp4");
  await assemble({ ...base, out: rough }, h.log);
  const t = await transcribe(rough).catch(() => null);
  if (!t?.words?.length) {
    h.log(t ? "Captions: no word timings returned; exporting without captions." : "Captions: no speech-to-text provider connected; exporting without captions.");
    fs.renameSync(rough, out);
    return out;
  }
  await assemble({ ...base, captions: { words: t.words, style, position: captionPos(sb) } }, h.log);
  fs.rmSync(rough, { force: true });
  return out;
}

// ─── main ───────────────────────────────────────────────────────────────────
export async function renderVideo(videoId: ID, h: HandlerCtx, opts: { skipQcIfUnchanged?: boolean; editOnly?: boolean }) {
  const ctx: PipeCtx = { log: h.log, signal: h.signal };
  let v = mustVideo(videoId);
  if (!v.storyboard) throw new UserFacingError("Approve a storyboard before rendering.");
  const brand = mustBrand(v.brandId);
  const clipsBefore = new Set(v.storyboard.scenes.map((s) => s.clipAssetId).filter(Boolean));

  // 1. References (anything still missing)
  videos.update(videoId, { stage: "generating", status: "working", error: null });
  for (const r of v.storyboard.references.filter((r) => r.status !== "ready" || !r.assetId)) {
    h.progress(0.05, `Reference: ${r.name}`);
    await generateReference(videoId, r.id, ctx);
  }

  // 2. Clips
  const renderMissing = async (label: string) => {
    v = mustVideo(videoId);
    const todo = v.storyboard!.scenes.filter((s) => !s.clipAssetId || s.status !== "ready" || !assetPath(s.clipAssetId));
    let done = 0;
    await pool(todo, 2, async (s) => {
      await renderScene(videoId, s.id, ctx);
      done++;
      h.progress(0.1 + 0.55 * (done / Math.max(1, todo.length)), `${label} ${done}/${todo.length}`);
    });
    return todo.map((s) => s.id);
  };
  const rendered = await renderMissing("Rendering clips");

  // 3. Auto-QC. Failed scenes are flagged for the user; re-rendering them automatically is opt-in
  //    (brief.qcRetries), because one video clip can cost dollars.
  v = mustVideo(videoId);
  if (v.brief.autoQc && !opts.editOnly) {
    let check = v.storyboard!.scenes.filter((s) => !s.brollAssetId && (!opts.skipQcIfUnchanged || rendered.includes(s.id) || !clipsBefore.has(s.clipAssetId)));
    const maxRetries = Math.max(0, Math.min(2, v.brief.qcRetries ?? 0));
    for (let round = 1; round <= maxRetries + 1 && check.length; round++) {
      h.progress(0.66, `Quality check${round > 1 ? ` (round ${round})` : ""}`);
      v = mustVideo(videoId);
      const fresh = check.map((s) => v.storyboard!.scenes.find((x) => x.id === s.id)!).filter(Boolean);
      const visual = await visualQc(v, fresh, h, round).catch((e) => {
        if (h.signal.aborted) throw e;
        h.log(`QC skipped: ${(e as Error).message}`);
        return new Map<ID, string[]>();
      });
      const failed: Scene[] = [];
      for (const sc of fresh) {
        const issues = [...(visual.get(sc.id) ?? []), ...(await speechQc(v, sc, h))];
        const qc: QcResult = { pass: !issues.length, issues, checkedAt: Date.now() };
        mutateStoryboard(videoId, (sb) => {
          const s = sb.scenes.find((x) => x.id === sc.id);
          if (s) s.qc = qc;
        });
        if (issues.length) failed.push(sc);
      }
      if (!failed.length) {
        h.log("QC passed");
        break;
      }
      if (round > maxRetries) {
        h.log(
          maxRetries
            ? `QC: ${failed.length} scene(s) still have issues after ${maxRetries} re-render(s); keeping the latest takes. See each scene's QC notes.`
            : `QC flagged ${failed.length} scene(s). Kept the takes; see each scene's QC notes and press "Regenerate clip" on any you want redone.`,
        );
        break;
      }
      h.log(`QC: re-rendering ${failed.map((s) => s.index + 1).join(", ")} (attempt ${round}/${maxRetries})`);
      for (const sc of failed) {
        mutateStoryboard(videoId, (sb) => {
          const s = sb.scenes.find((x) => x.id === sc.id);
          if (s) {
            s.clipAssetId = null;
            s.status = "pending";
          }
        });
        await renderScene(videoId, sc.id, ctx);
      }
      check = failed;
    }
  }

  // 4. Hook-variant opening clips
  v = mustVideo(videoId);
  const sb = v.storyboard!;
  const first = sb.scenes[0];
  const cuts: { name: string; firstClip: string | null }[] = [{ name: sb.hookVariants.length ? `${v.title} – Hook 1` : v.title, firstClip: null }];
  for (const [i, hv] of sb.hookVariants.entries()) {
    if (!first) break;
    h.progress(0.72, `Hook variant ${i + 2}`);
    const override: Partial<Scene> = { ...(hv.sceneOverride ?? {}) };
    if (!override.dialogue && hv.hook && first.dialogue) override.dialogue = hv.hook;
    if (!override.onScreenText && hv.hook && first.onScreenText) override.onScreenText = hv.hook;
    const clipId = await renderScene(videoId, first.id, ctx, override);
    cuts.push({ name: `${v.title} – Hook ${i + 2}`, firstClip: assetPath(clipId) });
  }

  // 5. Edit
  videos.update(videoId, { stage: "editing" });
  h.progress(0.8, "Editing");
  const audioDir = brandDir(brand.slug, "generated", videoId, "audio");
  const talking = sb.scenes.some((s) => s.dialogue.trim() && clipCapability(v, s)?.cap === "video_talking");
  let voiceover: string | null = null;
  const voText = sb.scenes.map((s) => s.dialogue.trim()).filter(Boolean).join(" ");
  if (!talking && voText) {
    const cached = cacheFile(audioDir, voText, ".mp3");
    voiceover = fs.existsSync(cached) ? cached : await generateVoiceover(v, voText, ctx).then((f) => (f ? (fs.renameSync(f, cached), cached) : null));
    if (!voiceover) h.log("No voiceover: connect a TTS provider (e.g. ElevenLabs) for scenes with dialogue that aren't talking clips.");
  }
  let music: string | null = null;
  if (sb.music.trim()) {
    const cached = cacheFile(audioDir, `${sb.music}|${sb.scenes.length}`, ".mp3");
    music = fs.existsSync(cached) ? cached : await generateMusic(v, ctx).then((f) => (f ? (fs.renameSync(f, cached), cached) : null));
    if (!music && !/^(none|no music)/i.test(sb.music.trim()) && !pickProvider("music")) h.log("No music bed: no music provider connected.");
  }

  const finalsDir = brandDir(brand.slug, "finals");
  const finals: ID[] = [];
  for (const [i, cut] of cuts.entries()) {
    h.progress(0.82 + 0.15 * (i / cuts.length), cuts.length > 1 ? `Editing cut ${i + 1}/${cuts.length}` : "Editing");
    const clips = sb.scenes.map((s, j) => ({ file: (j === 0 && cut.firstClip) || assetPath(s.clipAssetId)!, dur: s.durationSec }));
    const missing = clips.findIndex((c) => !c.file);
    if (missing >= 0) throw new UserFacingError(`Scene ${missing + 1} has no clip. Re-render it from the video panel.`);
    const safe = cut.name.replace(/[\\/:*?"<>|]+/g, "-").slice(0, 80);
    const out = path.join(finalsDir, `${safe} ${Date.now().toString(36)}.mp4`);
    await editCut(v, clips, { voiceover, music }, out, h);
    const a = await importFile(brand, out, { kind: "video", source: "final", folder: "Finished", name: cut.name, videoId, description: sb.concept, move: true });
    finals.push(a.id);
  }

  // Replace older finals of this video in the card (they stay in the Library as history).
  videos.update(videoId, { outputAssetId: finals[0], thumbAssetId: finals[0], stage: "completed", status: "done", error: null, costEstimate: v.costEstimate });
  h.progress(1, "Completed");
  h.log(`Done: ${finals.length} final video${finals.length > 1 ? "s" : ""} saved to Library → Finished`);

  // 6. Auto-organise new clips into the B-roll library.
  const newClips = mustVideo(videoId).storyboard!.scenes.map((s) => s.clipAssetId).filter((id): id is string => !!id && !clipsBefore.has(id) && assets.get(id)?.source === "generated");
  if (newClips.length) jobs.enqueue("library.tag", { brandId: v.brandId, payload: { assetIds: newClips, broll: true }, label: "Filing clips into B-roll" });
}

export { brands };
