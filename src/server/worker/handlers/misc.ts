import fs from "node:fs";
import path from "node:path";
import type { Asset, ID } from "@/lib/types";
import { assets, chat, jobs, providers, videos } from "@/server/repo";
import { absPath, phantomHome } from "@/server/paths";
import { listFormats } from "@/server/formats";
import { contactSheet, probe, thumbnail } from "@/server/media";
import { importUrl } from "@/server/tool/web";
import { BRAIN_SECTIONS } from "@/lib/types";
import { UserFacingError, mustBrand } from "../pipeline";
import { publishPausedAd } from "../meta";
import type { HandlerCtx } from "../types";

// ─── library ────────────────────────────────────────────────────────────────
export async function libraryTag(h: HandlerCtx) {
  const ids = [...((h.job.payload.assetIds as ID[]) ?? []), ...(h.job.payload.assetId ? [String(h.job.payload.assetId)] : [])];
  const list = ids.map((id) => assets.get(id)).filter((a): a is Asset => !!a);
  if (!list.length) return;
  const broll = !!h.job.payload.broll;
  const lines: string[] = [];
  for (const a of list) {
    const file = absPath(a.path);
    if (!fs.existsSync(file)) continue;
    // Fill in technical metadata / thumbnails the upload didn't have.
    if ((a.kind === "video" || a.kind === "audio") && a.durationSec == null) {
      const p = await probe(file).catch(() => null);
      if (p) assets.update(a.id, { durationSec: p.durationSec, width: p.width, height: p.height });
    }
    if (a.kind === "video" && !a.thumbPath) {
      const t = path.join(path.dirname(file), `.${path.basename(file)}.thumb.jpg`);
      await thumbnail(file, t).then(() => assets.update(a.id, { thumbPath: path.relative(phantomHome(), t).split(path.sep).join("/") })).catch(() => {});
    }
    let look = file;
    if (a.kind === "video") {
      look = path.join(path.dirname(file), `.${path.basename(file)}.sheet.jpg`);
      if (!fs.existsSync(look)) await contactSheet(file, look, 4).catch(() => (look = ""));
    }
    lines.push(`- ${a.id} (${a.kind}, "${a.name}", folder "${a.folder}")${look && a.kind !== "audio" && a.kind !== "doc" ? `: look at \`${look}\`` : `: file \`${file}\``}${a.description ? ` — current description: ${a.description.slice(0, 200)}` : ""}`);
  }
  if (!lines.length) return;
  const folders = assets.folders(h.job.brandId!);
  await h.agent(`
Organise these library files so they can be found and reused later${broll ? " as B-roll" : ""}.

${lines.join("\n")}

Existing folders: ${folders.length ? folders.map((f) => `"${f}"`).join(", ") : "(none yet)"}

For each file, open the image/contact sheet with your Read tool (docs: skim the file), then run
\`./phantom library tag <id> --json '{"name":"…","description":"…","tags":[…],"folder":"…"${broll ? ',"source":"broll"' : ""}}'\`
- description: 1–2 sentences of what is visibly in it (subject, action, setting, shot type, mood, any product/text visible). This is what future searches match, so be concrete.
- tags: 5–10 lowercase keywords (subject, setting, action, shot type: close-up/wide/handheld/pov, mood, product name if visible, "talking-head" if someone speaks to camera).
- name: short and human ("Woman applies serum at bathroom mirror").
- folder: ${broll ? `"B-roll/<Category>" with a small, reusable set of categories (e.g. B-roll/Product shots, B-roll/Lifestyle, B-roll/Talking heads, B-roll/Kitchen, B-roll/Outdoors). Reuse an existing category when it fits.` : `keep the current folder unless it's empty or clearly wrong; then pick a sensible one, reusing existing folders when they fit (videos of people/places that could be reused go under "B-roll/<Category>").`}
`, { timeoutMs: 15 * 60 * 1000 });
}

export async function libraryImportUrl(h: HandlerCtx) {
  const url = String(h.job.payload.url ?? "").trim();
  if (!/^https?:\/\//.test(url)) throw new UserFacingError("That isn't a link (it should start with http).");
  const b = mustBrand(h.job.brandId!);
  h.progress(0.2, "Downloading");
  const a = await importUrl(b, url, { folder: String(h.job.payload.folder ?? "") || "Imports" });
  h.log(`Imported ${a.name}`);
  jobs.update(h.job.id, { result: { assetId: a.id } });
  if (a.kind === "video" || a.kind === "image") jobs.enqueue("library.tag", { brandId: b.id, payload: { assetIds: [a.id] }, label: `Tagging ${a.name}` });
}

// ─── chat / command bar ─────────────────────────────────────────────────────
export async function chatRun(h: HandlerCtx) {
  const brandId = h.job.brandId;
  const history = chat.list(brandId, 30);
  const msgId = String(h.job.payload.messageId ?? "");
  const msg = history.find((m) => m.id === msgId) ?? history.filter((m) => m.role === "user").pop();
  if (!msg) throw new UserFacingError("No message to answer.");
  const convo = history
    .filter((m) => m.createdAt <= msg.createdAt)
    .slice(-12)
    .map((m) => `**${m.role}:** ${m.content}`)
    .join("\n\n");
  const formats = listFormats().map((f) => `\`${f.slug}\` (${f.label}${f.missing?.length ? `; missing keys: ${f.missing.join(", ")}` : ""})`).join(", ");
  try {
    await h.agent(`
You are the assistant in Phantom Studio's command bar. The user is talking to you from inside the app. Do what they ask by using \`./phantom\`, then reply.

## Conversation so far
${convo}

## What you can do (via ./phantom — see the reference below)
- Answer questions about the brand, the Brain, videos, the library and costs (\`./phantom context\`, \`video list\`, \`video get\`, \`library search\`, \`cost\`).
- Change the Brain: add/update/delete items (sections: ${BRAIN_SECTIONS.join(", ")}). Research with \`./phantom fetch\` or web search when needed.
- Make videos: \`./phantom video create --json '{"format":"<slug>","productId":"…","personaId":"…","angleId":"…","hookIds":[…],"lengthSec":…,"notes":"…","count":N}'\` — this queues the agent to plan each one; the user reviews them on the Create board. Formats: ${formats}.
- Edit a video: \`./phantom job enqueue video.ai_edit --video <id> --json '{"instruction":"…","target":{"sceneId":"…"}}'\`. Regenerate parts: \`job enqueue video.regenerate --video <id> --json '{"target":{"sceneId":"…","what":"image|clip|prompt"}}'\`. Approve a storyboard for rendering: \`./phantom video approve <id>\` — ONLY if the user explicitly asked to approve/render, since it spends their generation credits.
- Other background jobs: brain.fill_from_links {urls}, brain.generate_angles {count, productId?, personaId?}, brain.generate_hooks {angleId, count}, brain.shopify_import {storeUrl}, brain.adlibrary {query}, brain.meta_performance {days}, library.import_url {url}, brain.learn {}.

## Rules
- Resolve names to ids yourself (look them up); don't ask the user for ids.
- Anything that spends generation credits beyond planning (approve/render, gen video) needs the user's explicit go-ahead in this conversation.
- Finish by replying to the user with \`./phantom chat reply --file reply.md\`: short, plain language, say what you did and what's now running ("3 videos are being planned — you'll get a notification when each storyboard is ready"). Don't paste ids unless useful. Exactly one reply.
`, { timeoutMs: 20 * 60 * 1000 });
  } catch (e) {
    chat.add({ brandId, role: "assistant", content: `I couldn't finish that: ${(e as Error).message}`, jobId: h.job.id });
    throw e;
  }
  // Make sure the user gets an answer even if the agent forgot to reply.
  const after = chat.list(brandId, 5);
  if (!after.some((m) => m.role === "assistant" && m.createdAt >= msg.createdAt && m.jobId === h.job.id))
    chat.add({ brandId, role: "assistant", content: "Done.", jobId: h.job.id });
}

// ─── formats ────────────────────────────────────────────────────────────────
export async function formatCreate(h: HandlerCtx) {
  const description = String(h.job.payload.description ?? "").trim();
  const files = ((h.job.payload.assetIds as ID[]) ?? []).map((id) => assets.get(id)).filter((a): a is Asset => !!a);
  if (!description && !files.length) throw new UserFacingError("Describe the format or upload files about it.");
  const example = path.join(process.env.PHANTOM_REPO || process.cwd(), "skills", "formats");
  await h.agent(`
Create a new ad format skill for Phantom Studio from the user's input, and install it.

## User's input
${description || "(no description — use the files)"}
${files.length ? `\nFiles they gave (read them all; videos: \`./phantom library view <id>\` and open the contact sheet):\n${files.map((a) => `- ${a.id} ${a.kind} "${a.name}": \`${absPath(a.path)}\``).join("\n")}` : ""}

## How formats are built
Read \`${path.join(example, "README.md")}\` (the contract: folder layout, frontmatter, capability names, stages) and study two existing formats in \`${example}\` (e.g. ugc-talking-head and reel-7s) for the depth expected.

## Steps
1. Work out the format: structure/beats with timings, script and hook rules, how references are made, prompt patterns per scene, editing/caption rules, QC checklist, common failures and fixes. If the input is thin, research the format on the web. Don't copy text from paid courses or the files verbatim; write the method in your own words.
2. Write it as a folder \`./<slug>/\` here: \`SKILL.md\` with the frontmatter contract (name = slug, description, phantom: label, oneLiner, defaultLengthSec, aspect, needs, optional, stages) and a full body, plus \`references/example.md\` with one worked example for a fictional brand.
3. Install it: \`./phantom format install ./<slug>\`. Fix anything it rejects and install again.
4. Reply with the format's name and one line on when to use it.
`);
}

// ─── custom provider adapter ────────────────────────────────────────────────
export async function providerAdapter(h: HandlerCtx) {
  const p = providers.get(String(h.job.payload.providerId ?? ""));
  if (!p) throw new UserFacingError("That provider was deleted.");
  const out = path.join(phantomHome(), "adapters", `${p.id}.mjs`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const builtin = path.join(process.env.PHANTOM_REPO || process.cwd(), "src", "server", "providers");
  await h.agent(`
Write a generation adapter so Phantom Studio can use the user's custom API key.

Provider: "${p.label}"${p.baseUrl ? `, base URL ${p.baseUrl}` : ""}. The user's notes: ${p.notes || "(none)"}.
Capabilities it should cover: ${p.capabilities.join(", ") || "work them out from the docs"}.
The key is in the environment variable PHANTOM_PROVIDER_KEY when the adapter runs (never hard-code it, never print it).

1. Find the provider's API docs on the web (official docs only) and work out: auth header, the endpoints for each capability, async job polling if any, and how results are returned.
2. Study the built-in adapters in \`${builtin}\` to match the interface (GenRequest → GenResult, files downloaded into opts.outDir).
3. Write \`${out}\` as an ES module exporting \`async function generate(req, opts)\` that returns \`{ files: [absolute paths], model, usd: number|null, credits: number|null }\`, plus \`export const capabilities = [...]\`. Use only Node built-ins (global fetch, fs, path). Poll async jobs with a timeout; throw clear errors with the provider's message.
4. Test it cheaply: \`node -e "import('${out.replace(/\\/g, "/")}').then(m=>console.log(m.capabilities))"\`. Don't run paid generations.
5. Reply with what it supports and any limits.
`);
  if (!fs.existsSync(out)) throw new UserFacingError("The agent didn't write the adapter. Check the log, then try again.");
}

// ─── Meta publish ───────────────────────────────────────────────────────────
export async function metaPublish(h: HandlerCtx) {
  const p = h.job.payload as { videoId?: ID; adSetId?: string; primaryText?: string; headline?: string; link?: string; assetId?: ID };
  const v = p.videoId ? videos.get(p.videoId) : null;
  const assetId = p.assetId ?? v?.outputAssetId;
  const a = assetId ? assets.get(assetId) : null;
  if (!a) throw new UserFacingError("There's no finished video to publish yet.");
  if (!p.adSetId) throw new UserFacingError("Pick the ad set to publish into.");
  h.progress(0.1, "Publishing to Meta (paused)");
  const res = await publishPausedAd(
    a.brandId,
    {
      videoFile: absPath(a.path),
      thumbFile: a.thumbPath ? absPath(a.thumbPath) : null,
      adSetId: p.adSetId,
      name: a.name,
      primaryText: p.primaryText ?? "",
      headline: p.headline ?? "",
      link: p.link,
    },
    h.log,
  );
  jobs.update(h.job.id, { result: res });
  h.log(`Created paused ad ${res.adId}. Review and turn it on in Ads Manager.`);
}
