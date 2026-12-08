import path from "node:path";
import type { ID, Video } from "@/lib/types";
import { STAGE_LABEL } from "@/lib/types";
import { assets, brain, jobs, videos } from "@/server/repo";
import { getFormat } from "@/server/formats";
import { pickProvider } from "@/server/providers";
import { STORYBOARD_SCHEMA } from "@/server/tool/storyboard";
import { runAgentTask } from "../agentTask";
import {
  UserFacingError,
  estimateVideo,
  generateFrame,
  generateReference,
  mustVideo,
  renderScene,
  type PipeCtx,
} from "../pipeline";
import { renderVideo } from "../render";
import type { HandlerCtx } from "../types";

// ─── brief → words ──────────────────────────────────────────────────────────
function describeBrief(v: Video): string {
  const b = v.brief;
  const name = (id: ID | null) => (id ? brain.get(id) : null);
  const product = name(b.productId);
  const persona = name(b.personaId);
  const angle = name(b.angleId);
  const hooks = b.hookIds.map((h) => brain.get(h)).filter(Boolean);
  const refs = b.referenceAssetIds.map((id) => assets.get(id)).filter(Boolean);
  const lines = [
    `- Format: ${getFormat(b.format)?.label ?? b.format}`,
    `- Length: about ${b.lengthSec} seconds · aspect ${b.aspect} · language: ${b.language}`,
    product ? `- Product: "${product.title}" (Brain id ${product.id})` : "- Product: not chosen — pick the best-fitting product from the Brain (or the brand itself if there are none).",
    persona ? `- Audience / persona: "${persona.title}" (${persona.id})` : "- Persona: not chosen — use the Brain's main persona.",
    angle ? `- Angle: "${angle.title}" — ${angle.body.slice(0, 300)}` : "- Angle: not chosen — choose the strongest angle for this product and persona from the Brain (or write one grounded in it).",
    hooks.length ? `- Hooks to use (in this order): ${hooks.map((h) => `"${h!.title}"`).join(" | ")}` : "- Hooks: none chosen — write the hook yourself following the skill's hook rules.",
    b.referenceVideoUrl ? `- Reference video (copy its structure, pacing and shot types; never its words, people or brand): ${b.referenceVideoUrl}` : "",
    refs.length ? `- Reference files from the Library: ${refs.map((a) => `${a!.id} (${a!.kind}, "${a!.name}")`).join(", ")} — look at each one with \`./phantom library view <id>\`.` : "",
    b.notes.trim() ? `- Notes from the user (follow them): ${b.notes.trim()}` : "",
  ];
  return lines.filter(Boolean).join("\n");
}

function skillLine(v: Video) {
  const f = getFormat(v.brief.format);
  if (!f) throw new UserFacingError(`The format "${v.brief.format}" is no longer installed. Pick another format.`);
  return { f, skill: path.join(f.path, "SKILL.md"), refs: path.join(f.path, "references") };
}

function siblingsNote(v: Video, payload: Record<string, unknown>): string {
  const n = Number(payload.variantCount ?? 0);
  if (!v.batchId || n < 2) return "";
  const sibs = videos
    .list(v.brandId)
    .filter((x) => x.batchId === v.batchId && x.id !== v.id && x.storyboard)
    .map((x) => `- "${x.storyboard!.hook}" (${x.storyboard!.title})`);
  return `\n## Batch\nThis is video ${Number(payload.variantIndex ?? 0) + 1} of ${n} in a batch made from the same brief. Each one must be clearly different: different hook (archetype and opening words), different scene/setting, different first shot. ${
    sibs.length ? `Already taken by the others:\n${sibs.join("\n")}` : "Pick a hook archetype that a test would learn something from."
  }\n`;
}

function planTask(v: Video, payload: Record<string, unknown>, fresh: boolean): string {
  const { f, skill, refs } = skillLine(v);
  const hookN = Math.max(0, v.brief.hookIds.length - 1);
  return `
Plan a **${f.label}** video ad: script → storyboard → reference list. ${fresh ? `This is a **fresh take**: the current plan (see \`./phantom video get\`) opens with "${v.storyboard?.hook ?? ""}". Write a clearly different version — new hook, new concept — that still fits the brief.` : ""}

## Steps
1. Run \`./phantom context\` and read all of it: the brand, the whole Brain (overview, products, personas, angles, hooks, voice, rules, insights), the brief and the format.
2. Read the format skill completely: \`${skill}\`. Read the files in \`${refs}\` that it points to (examples, prompt grammar, hooks). Follow its structure, timings, script rules, hook rules, reference method and prompt patterns exactly. The skill beats your own habits.
3. The brief:
${describeBrief(v)}
   If there's a reference video URL, import it (\`./phantom library import "<url>" --folder "References/Inspiration"\`), then \`./phantom library view <assetId>\` and open the contact-sheet image to study it.
4. Respect the Brain's voice and do/don't rules. Use the persona's own words where the Brain has them. Every claim must be backed by the Brain or a fetched page.
5. Reuse before generating: \`./phantom library search --kind video --q "<keywords>"\`. If a library clip truly fits a scene (same product, matching shot, right aspect), set that scene's \`brollAssetId\` to its id.
6. Write the storyboard to \`storyboard.json\` using exactly this schema:
\`\`\`json
${STORYBOARD_SCHEMA}
\`\`\`
   - Scene durations add up to about ${v.brief.lengthSec}s. \`dialogue\` is the exact words spoken in that scene ("" if none).
   - Each \`imagePrompt\` and \`videoPrompt\` stands on its own (the models never see other scenes) and follows the skill's prompt patterns. List the references each scene uses in \`referenceIds\`.
   - \`references\` covers every recurring character, the product, and any recurring set, each with a full image prompt per the skill's reference method.
   - \`hookVariants\`: ${hookN > 0 ? `${hookN} alternatives built from the extra hooks in the brief (each with a sceneOverride for the opening scene).` : `[] unless the skill says to make variants.`}
7. Save it: \`./phantom video set-storyboard --file storyboard.json --retitle\`. If it returns an error, fix the JSON and save again.
8. If you wrote a strong hook or angle that isn't in the Brain yet, add it (\`./phantom brain add --json '{"section":"hook","title":"…","data":{"status":"idea"}}'\`).

Don't generate any images or videos. The studio generates reference images and start frames after you finish, then the user reviews.
${siblingsNote(v, payload)}`;
}

/** After the storyboard exists: generate references + start frames, estimate cost, then hand to the user. */
async function prepareForReview(h: HandlerCtx, videoId: ID) {
  const ctx: PipeCtx = { log: h.log, signal: h.signal };
  let v = mustVideo(videoId);
  if (!v.storyboard) throw new UserFacingError("The agent finished without saving a storyboard. Try Regenerate.");
  videos.update(videoId, { stage: "references" });
  h.progress(0.55, "Generating reference images");
  const problems: string[] = [];
  const pending = v.storyboard.references.filter((r) => !(r.assetId && r.status === "ready"));
  await pool(pending, 2, async (r) => {
    try {
      await generateReference(videoId, r.id, ctx);
    } catch (e) {
      if (h.signal.aborted) throw e;
      problems.push(`Reference “${r.name}”: ${(e as Error).message}`);
    }
  });
  v = mustVideo(videoId);
  const canImage = !!(pickProvider("image") || pickProvider("image_edit"));
  if (canImage && !problems.length) {
    h.progress(0.75, "Generating start frames");
    const scenes = v.storyboard!.scenes.filter((s) => !s.brollAssetId && !s.startFrameAssetId && s.imagePrompt.trim());
    await pool(scenes, 2, async (s) => {
      try {
        await generateFrame(videoId, s.id, ctx);
      } catch (e) {
        if (h.signal.aborted) throw e;
        problems.push(`Scene ${s.index + 1} frame: ${(e as Error).message}`);
      }
    });
  }
  v = mustVideo(videoId);
  const est = estimateVideo(v);
  const unique = [...new Set(problems.map((p) => p.replace(/^[^:]+: /, "")))];
  videos.update(videoId, {
    costEstimate: est,
    status: "needs_review",
    error: unique.length ? unique.slice(0, 3).join(" ") : null,
  });
  h.log(unique.length ? `Ready for review with issues: ${unique.join(" | ")}` : "Ready for review");
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  const q = [...items];
  await Promise.all(
    Array.from({ length: Math.min(n, q.length) }, async () => {
      while (q.length) await fn(q.shift()!);
    }),
  );
}

/** Put the card back where the user expects it after an edit. */
function settle(videoId: ID) {
  const v = mustVideo(videoId);
  if (v.stage === "completed") videos.update(videoId, { status: "done", error: null });
  else if (v.storyboard) videos.update(videoId, { status: "needs_review", costEstimate: estimateVideo(v), error: null });
  else videos.update(videoId, { status: "idle" });
}

// ─── handlers ───────────────────────────────────────────────────────────────
export async function videoPlan(h: HandlerCtx) {
  const videoId = h.job.videoId!;
  const v = mustVideo(videoId);
  videos.update(videoId, { stage: "storyboard", status: "working", error: null });
  h.progress(0.05, "Writing script & storyboard");
  await h.agent(planTask(v, h.job.payload, false), { sub: "plan" });
  await prepareForReview(h, videoId);
}

export async function videoAiEdit(h: HandlerCtx) {
  const videoId = h.job.videoId!;
  const v = mustVideo(videoId);
  if (!v.storyboard) throw new UserFacingError("There's no storyboard to edit yet.");
  const p = h.job.payload as { instruction?: string; target?: { sceneId?: ID; referenceId?: ID; field?: string } };
  if (!p.instruction?.trim()) throw new UserFacingError("Tell the AI what to change.");
  const { skill } = skillLine(v);
  const t = p.target ?? {};
  const scene = t.sceneId ? v.storyboard.scenes.find((s) => s.id === t.sceneId) : null;
  const ref = t.referenceId ? v.storyboard.references.find((r) => r.id === t.referenceId) : null;
  const target = scene
    ? `Scene ${scene.index + 1} (id ${scene.id})${t.field ? `, field "${t.field}"` : ""}`
    : ref
      ? `Reference "${ref.name}" (id ${ref.id})${t.field ? `, field "${t.field}"` : ""}`
      : t.field
        ? `The storyboard field "${t.field}"`
        : "The whole video plan";
  const rendered = ["generating", "editing", "completed"].includes(v.stage);
  h.progress(0.1, "Applying AI edit");
  await h.agent(
    `
Edit this video plan the way the user asked.

**User's request:** ${p.instruction.trim()}
**Applies to:** ${target}
**Current stage:** ${STAGE_LABEL[v.stage]}${rendered ? " (clips already rendered)" : ""}

## Steps
1. \`./phantom video get\` for the current storyboard, and \`./phantom context\` if you need the Brain.
2. Re-read the parts of the format skill (\`${skill}\`) that govern what you're changing, so the edit still follows it.
3. Make the smallest change that fully does what was asked. Keep everything else identical, including all ids.
4. Save: for one scene or reference use \`./phantom video patch-scene <id> --file patch.json --note "AI edit: …"\` / \`patch-reference\`; for wider changes write the whole storyboard and \`./phantom video set-storyboard --file storyboard.json --note "AI edit: …"\`.
5. Regenerate only what the change made stale (changing a prompt clears its old image/clip automatically):
   - a reference's look changed → \`./phantom gen reference <refId>\`
   - a scene's start frame changed → \`./phantom gen frame <sceneId>\`
   ${rendered ? "- a rendered scene changed → `./phantom gen clip <sceneId>` (the studio re-edits the final video afterwards)" : "- don't render video clips; that happens after the user approves."}
`,
    { sub: `edit-${Date.now().toString(36)}` },
  );
  await afterChange(h, videoId);
}

/** After an edit/regenerate: re-render + re-edit if the video was already rendered, else back to review. */
async function afterChange(h: HandlerCtx, videoId: ID) {
  const v = mustVideo(videoId);
  if (["generating", "editing", "completed"].includes(v.stage)) {
    const missing = v.storyboard!.scenes.some((s) => !s.clipAssetId || s.status !== "ready");
    const refsMissing = v.storyboard!.references.some((r) => r.status !== "ready");
    if (missing || refsMissing || h.job.kind === "video.ai_edit") {
      await renderVideo(videoId, h, { skipQcIfUnchanged: true });
      return;
    }
  } else {
    // Make sure images exist for anything the edit invalidated.
    const stale = v.storyboard!.references.some((r) => r.status !== "ready") || v.storyboard!.scenes.some((s) => !s.brollAssetId && !s.startFrameAssetId && s.imagePrompt.trim());
    if (stale && (pickProvider("image") || pickProvider("image_edit"))) {
      await prepareForReview(h, videoId);
      return;
    }
  }
  settle(videoId);
}

export async function videoRegenerate(h: HandlerCtx) {
  const videoId = h.job.videoId!;
  const v = mustVideo(videoId);
  const target = h.job.payload.target as string | { sceneId: ID; what: "image" | "clip" | "prompt" } | { referenceId: ID };
  const ctx: PipeCtx = { log: h.log, signal: h.signal };
  if (target === "script" || target === "storyboard" || !target) {
    videos.update(videoId, { stage: "storyboard" });
    h.progress(0.05, "Rewriting script & storyboard");
    await h.agent(planTask(v, h.job.payload, !!v.storyboard), { sub: `regen-${Date.now().toString(36)}` });
    await prepareForReview(h, videoId);
    return;
  }
  if (typeof target === "object" && "referenceId" in target) {
    h.progress(0.2, "Regenerating reference");
    await generateReference(videoId, target.referenceId, ctx);
    // Frames that used it were cleared; rebuild them.
    const sb = mustVideo(videoId).storyboard!;
    for (const s of sb.scenes.filter((s) => s.referenceIds.includes(target.referenceId) && !s.startFrameAssetId && s.imagePrompt.trim()))
      await generateFrame(videoId, s.id, ctx).catch((e) => h.log(`Scene ${s.index + 1} frame: ${(e as Error).message}`));
    return afterChange(h, videoId);
  }
  if (typeof target === "object" && "sceneId" in target) {
    const sc = v.storyboard?.scenes.find((s) => s.id === target.sceneId);
    if (!sc) throw new UserFacingError("That scene no longer exists.");
    if (target.what === "image") {
      h.progress(0.2, `Regenerating scene ${sc.index + 1} frame`);
      await generateFrame(videoId, sc.id, ctx);
      return afterChange(h, videoId);
    }
    if (target.what === "clip") {
      h.progress(0.2, `Re-rendering scene ${sc.index + 1}`);
      await renderScene(videoId, sc.id, ctx);
      return afterChange(h, videoId);
    }
    if (target.what === "prompt") {
      h.job.payload = { instruction: `Rewrite scene ${sc.index + 1}'s imagePrompt and videoPrompt from scratch so they follow the skill's prompt patterns better and match the shot and dialogue. Keep shot, dialogue, duration and references.`, target: { sceneId: sc.id } };
      return videoAiEdit(h);
    }
  }
  throw new UserFacingError("Unknown regenerate target.");
}

export async function videoRender(h: HandlerCtx) {
  await renderVideo(h.job.videoId!, h, {});
}

export async function videoReedit(h: HandlerCtx) {
  const videoId = h.job.videoId!;
  const v = mustVideo(videoId);
  if (!v.storyboard) throw new UserFacingError("Nothing to edit yet.");
  const instruction = String(h.job.payload.instruction ?? "").trim();
  if (instruction) {
    h.progress(0.05, "Updating edit plan");
    await h.agent(
      `
The user wants the final edit of this video changed: **${instruction}**

Only the edit changes (captions, music, pacing/trims, on-screen text, scene order), not the generated clips.
1. \`./phantom video get\`. Read the editing section of the format skill (\`${skillLine(v).skill}\`).
2. Update the storyboard's \`captions\`, \`music\`, \`editNotes\`, scene \`onScreenText\`, \`durationSec\` (trims) or scene order to do what was asked. Keep all ids and prompts.
3. Save with \`./phantom video set-storyboard --file storyboard.json --note "Edit: ${instruction.replace(/"/g, "'").slice(0, 80)}"\`.
Don't regenerate any images or clips.
`,
      { sub: `reedit-${Date.now().toString(36)}` },
    );
  }
  // Clips are unchanged, so QC only runs on anything that had to be re-rendered.
  await renderVideo(videoId, h, { skipQcIfUnchanged: true });
}
