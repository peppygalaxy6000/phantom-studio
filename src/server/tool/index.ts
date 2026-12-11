// The `phantom` tool: the CLI the user's agent calls to read and change studio state.
// Every command prints one JSON document to stdout. Errors print {"error": "..."} and exit 1.
import fs from "node:fs";
import path from "node:path";
import type { Ad, Asset, BrainItem, BrainSection, Capability, CompetitorAd, ID, JobKind, VideoBrief } from "@/lib/types";
import { AD_STATUSES, BRAIN_SECTIONS } from "@/lib/types";
import { ads, assets, brain, brands, chat, competitorAds, costs, getSettings, jobs, providers, videos } from "@/server/repo";
import { absPath, brandDir } from "@/server/paths";
import { listFormats, getFormat, installFormat, skillPath } from "@/server/formats";
import { generate, pickProvider } from "@/server/providers";
import { contactSheet, importFile } from "@/server/media";
import { normalizeStoryboard } from "./storyboard";
import { fetchPage, importUrl, kindOf } from "./web";
import { estimateVideo, generateFrame, generateReference, mustBrand, mustVideo, renderScene } from "@/server/worker/pipeline";

// ─── args ───────────────────────────────────────────────────────────────────
export interface Args {
  _: string[];
  flags: Record<string, string | true | string[]>;
}
export function parseArgs(argv: string[]): Args {
  const a: Args = { _: [], flags: {} };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t.startsWith("--")) {
      const eq = t.indexOf("=");
      const k = eq > 0 ? t.slice(2, eq) : t.slice(2);
      const inline = eq > 0 ? t.slice(eq + 1) : undefined;
      const v = inline !== undefined ? inline : argv[i + 1] !== undefined && !argv[i + 1].startsWith("--") ? argv[++i] : true;
      const cur = a.flags[k];
      if (cur === undefined) a.flags[k] = v;
      else a.flags[k] = [...(Array.isArray(cur) ? cur : [String(cur)]), String(v)];
    } else a._.push(t);
  }
  return a;
}
const flag = (a: Args, k: string): string | undefined => {
  const v = a.flags[k];
  return v === undefined || v === true ? undefined : Array.isArray(v) ? v[v.length - 1] : v;
};
const flags = (a: Args, k: string): string[] => {
  const v = a.flags[k];
  return v === undefined || v === true ? [] : Array.isArray(v) ? v : [v];
};
/** JSON from --json '<inline>', --file <path>, or stdin (--json -). */
function jsonInput<T = unknown>(a: Args): T {
  const f = flag(a, "file");
  let raw = f ? fs.readFileSync(path.resolve(f), "utf8") : flag(a, "json");
  if (raw === "-") raw = fs.readFileSync(0, "utf8");
  if (raw === undefined) throw new Error("This command needs JSON: --json '{...}' or --file path.json");
  try {
    return JSON.parse(raw) as T;
  } catch (e) {
    throw new Error(`Invalid JSON: ${(e as Error).message}`);
  }
}

const env = {
  brandId: () => process.env.PS_BRAND_ID || getSettings().activeBrandId || null,
  videoId: () => process.env.PS_VIDEO_ID || null,
  jobId: () => process.env.PS_JOB_ID || null,
};
const needBrand = (a: Args): ID => {
  const id = flag(a, "brand") || env.brandId();
  if (!id) throw new Error("No brand. Pass --brand <id>.");
  return id;
};
const needVideo = (a: Args, pos?: string): ID => {
  const id = pos || flag(a, "video") || env.videoId();
  if (!id) throw new Error("No video. Pass a video id.");
  return id;
};
const log = (line: string) => {
  const j = env.jobId();
  if (j) jobs.log(j, env.videoId(), "tool", line);
};
const ctx = () => ({ log, signal: undefined });

/** Resolve "ast_xxx" or a path to an absolute file path. */
function fileArg(x: string): string {
  if (x.startsWith("ast_")) {
    const a = assets.get(x);
    if (!a) throw new Error(`Asset ${x} not found`);
    return absPath(a.path);
  }
  const p = path.resolve(x);
  if (!fs.existsSync(p)) throw new Error(`File not found: ${x}`);
  return p;
}

const slimAsset = (a: Asset) => ({
  id: a.id,
  kind: a.kind,
  source: a.source,
  name: a.name,
  folder: a.folder,
  tags: a.tags,
  description: a.description.slice(0, 300),
  durationSec: a.durationSec,
  width: a.width,
  height: a.height,
  file: absPath(a.path),
});

function brainDigest(brandId: ID) {
  const out: Record<string, { id: ID; title: string; body: string; data: Record<string, unknown>; source: string; sourceUrl: string | null }[]> = {};
  for (const it of brain.list(brandId))
    (out[it.section] ??= []).push({ id: it.id, title: it.title, body: it.body, data: it.data, source: it.source, sourceUrl: it.sourceUrl });
  return out;
}

// ─── commands ───────────────────────────────────────────────────────────────
type Cmd = (a: Args) => Promise<unknown> | unknown;

const commands: Record<string, Cmd> = {
  help: () => ({ help: "See TOOL.md in this folder for the full reference.", commands: Object.keys(commands).sort() }),

  context: (a) => {
    const brandId = needBrand(a);
    const b = mustBrand(brandId);
    const videoId = flag(a, "video") || env.videoId();
    const v = videoId ? videos.get(videoId) : null;
    const fmtSlug = v?.brief.format ?? flag(a, "format");
    const fmt = fmtSlug ? getFormat(fmtSlug) : null;
    return {
      brand: b,
      brain: brainDigest(brandId),
      format: fmt ? { slug: fmt.slug, label: fmt.label, skill: path.join(fmt.path, "SKILL.md"), referencesDir: path.join(fmt.path, "references"), needs: fmt.needs, optional: fmt.optional } : null,
      video: v ? { id: v.id, title: v.title, stage: v.stage, status: v.status, brief: v.brief, storyboard: v.storyboard } : null,
      referenceAssets: v ? v.brief.referenceAssetIds.map((id) => assets.get(id)).filter(Boolean).map((x) => slimAsset(x!)) : [],
      capabilities: [...new Set(providers.list().flatMap((p) => p.capabilities))],
      library: { counts: Object.fromEntries((["video", "image", "audio", "doc"] as const).map((k) => [k, assets.list(brandId, { kind: k }).length])), folders: assets.folders(brandId) },
    };
  },

  // brand
  brand: (a) => {
    const sub = a._[1];
    const id = needBrand(a);
    if (sub === "get" || !sub) return mustBrand(id);
    if (sub === "set") {
      const p = jsonInput<Record<string, unknown>>(a);
      const patch: Record<string, unknown> = {};
      for (const k of ["name", "website", "colors", "fonts", "logoAssetId"]) if (p[k] !== undefined) patch[k] = p[k];
      return brands.update(id, patch);
    }
    throw new Error("brand get | brand set --json '{name,website,colors,fonts,logoAssetId}'");
  },

  // brain
  brain: (a) => {
    const sub = a._[1];
    const brandId = needBrand(a);
    if (sub === "list") {
      const section = flag(a, "section") as BrainSection | undefined;
      const q = flag(a, "q")?.toLowerCase();
      return brain.list(brandId, section).filter((i) => !q || `${i.title} ${i.body} ${JSON.stringify(i.data)}`.toLowerCase().includes(q));
    }
    if (sub === "add") {
      const input = jsonInput<Partial<BrainItem> | Partial<BrainItem>[]>(a);
      const items = Array.isArray(input) ? input : [input];
      const existing = brain.list(brandId);
      const created = items.map((it) => {
        if (!it.section || !BRAIN_SECTIONS.includes(it.section)) throw new Error(`section must be one of ${BRAIN_SECTIONS.join(", ")}`);
        if (!it.title?.trim()) throw new Error("title is required");
        const dup = existing.find((e) => e.section === it.section && e.title.trim().toLowerCase() === it.title!.trim().toLowerCase());
        if (dup) return { ...brain.update(dup.id, { body: it.body ?? dup.body, data: { ...dup.data, ...(it.data ?? {}) }, sourceUrl: it.sourceUrl ?? dup.sourceUrl }), merged: true };
        return brain.create({
          brandId,
          section: it.section,
          title: it.title.trim(),
          body: it.body ?? "",
          data: it.data ?? {},
          source: it.source ?? "agent",
          sourceUrl: it.sourceUrl ?? null,
        });
      });
      log(`Brain: saved ${created.length} item(s)`);
      return created;
    }
    if (sub === "update") {
      const id = a._[2];
      if (!id) throw new Error("brain update <id> --json '{...}'");
      const p = jsonInput<Partial<BrainItem>>(a);
      const cur = brain.get(id);
      if (!cur) throw new Error(`Brain item ${id} not found`);
      return brain.update(id, { ...p, data: p.data ? { ...cur.data, ...p.data } : cur.data });
    }
    if (sub === "delete") {
      const id = a._[2];
      if (!id) throw new Error("brain delete <id>");
      brain.remove(id);
      return { ok: true };
    }
    throw new Error("brain list|add|update|delete");
  },

  // competitor ads (Competitors page)
  competitor: (a) => {
    const sub = a._[1];
    const brandId = needBrand(a);
    if (sub === "ads") return competitorAds.list(brandId, a._[2]);
    if (sub === "add-ads") {
      const id = a._[2];
      const comp = id ? brain.get(id) : null;
      if (!comp || comp.section !== "competitor" || comp.brandId !== brandId) throw new Error("competitor add-ads <competitorBrainItemId> --file ads.json");
      const input = jsonInput<Partial<CompetitorAd> | Partial<CompetitorAd>[]>(a);
      const list = Array.isArray(input) ? input : [input];
      const saved = list.map((x) =>
        competitorAds.upsert({
          brandId,
          competitorId: comp.id,
          libraryUrl: x.libraryUrl ?? null,
          startDate: x.startDate ?? null,
          daysRunning:
            typeof x.daysRunning === "number" ? x.daysRunning : x.startDate ? Math.max(0, Math.floor((Date.now() - new Date(x.startDate).getTime()) / 86_400_000)) : null,
          active: x.active ?? true,
          format: x.format ?? "",
          hook: x.hook ?? "",
          copy: x.copy ?? "",
          platforms: Array.isArray(x.platforms) ? x.platforms.map(String) : [],
          notes: x.notes ?? "",
        }),
      );
      log(`Competitors: saved ${saved.length} ad(s) for ${comp.title}`);
      return saved;
    }
    if (sub === "delete-ad") {
      if (!a._[2]) throw new Error("competitor delete-ad <id>");
      competitorAds.remove(a._[2]);
      return { ok: true };
    }
    throw new Error("competitor ads [competitorId] | add-ads <competitorId> --file ads.json | delete-ad <id>");
  },

  // ads on the Tree map (ideas and live ads)
  ad: (a) => {
    const sub = a._[1];
    const brandId = needBrand(a);
    if (sub === "list") return ads.list(brandId);
    if (sub === "add") {
      const input = jsonInput<Partial<Ad> | Partial<Ad>[]>(a);
      const list = Array.isArray(input) ? input : [input];
      return list.map((x) => {
        if (!x.title?.trim()) throw new Error("title is required");
        if (x.status && !AD_STATUSES.includes(x.status)) throw new Error(`status must be one of ${AD_STATUSES.join(", ")}`);
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { id: _i, brandId: _b, createdAt: _c, updatedAt: _u, ...rest } = x;
        return ads.create({ ...rest, brandId, title: x.title.trim(), source: x.source ?? "idea" });
      });
    }
    if (sub === "update") {
      const id = a._[2];
      if (!id || !ads.get(id)) throw new Error("ad update <id> --json '{...}'");
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { id: _i, brandId: _b, createdAt: _c, updatedAt: _u, ...patch } = jsonInput<Partial<Ad>>(a);
      return ads.update(id, patch);
    }
    if (sub === "delete") {
      if (!a._[2]) throw new Error("ad delete <id>");
      ads.remove(a._[2]);
      return { ok: true };
    }
    throw new Error("ad list|add|update|delete");
  },

  // videos
  video: async (a) => {
    const sub = a._[1];
    if (sub === "get") {
      const v = mustVideo(needVideo(a, a._[2]));
      return v;
    }
    if (sub === "list") return videos.list(needBrand(a)).map((v) => ({ id: v.id, title: v.title, stage: v.stage, status: v.status, format: v.brief.format }));
    if (sub === "set-storyboard") {
      const id = needVideo(a, a._[2]);
      const v = mustVideo(id);
      const sb = normalizeStoryboard(jsonInput(a), v.storyboard);
      if (!sb.scenes.length) throw new Error("Storyboard has no scenes.");
      const note = flag(a, "note");
      videos.update(id, { storyboard: sb, title: v.title === "Untitled video" || a.flags.retitle !== undefined ? sb.title : v.title }, v.storyboard ? (note ?? "Agent rewrite") : undefined);
      log(`Storyboard saved: ${sb.scenes.length} scenes, ${sb.references.length} references`);
      return { ok: true, scenes: sb.scenes.map((s) => ({ id: s.id, durationSec: s.durationSec })), references: sb.references.map((r) => ({ id: r.id, name: r.name })) };
    }
    if (sub === "patch-scene" || sub === "patch-reference") {
      const id = needVideo(a);
      const target = a._[2];
      if (!target) throw new Error(`video ${sub} <id> --json '{...}'`);
      const v = mustVideo(id);
      if (!v.storyboard) throw new Error("No storyboard yet.");
      const sb = structuredClone(v.storyboard);
      const list = (sub === "patch-scene" ? sb.scenes : sb.references) as unknown as Record<string, unknown>[];
      const i = list.findIndex((x) => x.id === target);
      if (i < 0) throw new Error(`${target} not found`);
      list[i] = { ...list[i], ...jsonInput<Record<string, unknown>>(a) };
      const next = normalizeStoryboard(sb, v.storyboard);
      videos.update(id, { storyboard: next }, flag(a, "note") ?? `Agent edit: ${target}`);
      return sub === "patch-scene" ? next.scenes.find((s) => s.id === target) : next.references.find((r) => r.id === target);
    }
    if (sub === "set-title") {
      const id = needVideo(a);
      return videos.update(id, { title: a._.slice(2).join(" ") || flag(a, "title") || "Untitled video" });
    }
    if (sub === "create") {
      const brandId = needBrand(a);
      const p = jsonInput<Partial<VideoBrief> & { title?: string; count?: number }>(a);
      const fmt = getFormat(p.format ?? "");
      if (!fmt) throw new Error(`Unknown format "${p.format}". Run: phantom formats`);
      const brief: VideoBrief = {
        format: fmt.slug,
        productId: p.productId ?? null,
        personaId: p.personaId ?? null,
        angleId: p.angleId ?? null,
        hookIds: p.hookIds ?? [],
        lengthSec: p.lengthSec ?? fmt.defaultLengthSec,
        aspect: p.aspect ?? fmt.aspect,
        referenceVideoUrl: p.referenceVideoUrl ?? null,
        referenceAssetIds: p.referenceAssetIds ?? [],
        notes: p.notes ?? "",
        language: p.language ?? "English",
        autoQc: p.autoQc ?? true,
      };
      const n = Math.min(Math.max(1, p.count ?? 1), 20);
      const batch = n > 1 ? "bat_" + Date.now().toString(36) : null;
      const made = [];
      for (let i = 0; i < n; i++) {
        const v = videos.create(brandId, `${p.title ?? fmt.label}${n > 1 ? ` #${i + 1}` : ""}`, brief, batch);
        jobs.enqueue("video.plan", { brandId, videoId: v.id, label: "Writing script & storyboard", payload: n > 1 ? { variantIndex: i, variantCount: n } : {} });
        made.push({ id: v.id, title: v.title });
      }
      log(`Created ${made.length} video(s)`);
      return made;
    }
    if (sub === "approve") {
      const id = needVideo(a, a._[2]);
      const v = mustVideo(id);
      if (!v.storyboard) throw new Error("Nothing to approve: no storyboard yet.");
      videos.update(id, { status: "approved", attention: false });
      jobs.enqueue("video.render", { brandId: v.brandId, videoId: id, label: "Rendering" });
      return { ok: true };
    }
    if (sub === "log") {
      log(a._.slice(2).join(" "));
      return { ok: true };
    }
    throw new Error("video get|list|set-storyboard|patch-scene|patch-reference|set-title|create|approve|log");
  },

  // generation
  gen: async (a) => {
    const sub = a._[1];
    if (sub === "reference") {
      const id = needVideo(a);
      await generateReference(id, a._[2], ctx());
      return mustVideo(id).storyboard?.references.find((r) => r.id === a._[2]);
    }
    if (sub === "frame") {
      const id = needVideo(a);
      const assetId = await generateFrame(id, a._[2], ctx());
      return { assetId, file: absPath(assets.get(assetId)!.path) };
    }
    if (sub === "clip") {
      const id = needVideo(a);
      const assetId = await renderScene(id, a._[2], ctx());
      return { assetId, file: absPath(assets.get(assetId)!.path) };
    }
    const capMap: Record<string, Capability> = { tts: "tts", music: "music", sfx: "sfx" };
    if (!capMap[sub] && sub !== "image" && sub !== "video") throw new Error("gen reference <refId> | frame <sceneId> | clip <sceneId> | image | video | tts | music | sfx");
    const brandId = needBrand(a);
    const b = mustBrand(brandId);
    const images = flags(a, "image").map(fileArg);
    const cap: Capability =
      sub === "image" ? (images.length ? "image_edit" : "image") : sub === "video" ? (a.flags.talking ? "video_talking" : images.length ? "video_i2v" : "video_t2v") : capMap[sub];
    if (!pickProvider(cap)) throw new Error(`No provider connected for ${cap}. The user can add one in Settings → Providers.`);
    const prompt = flag(a, "prompt") ?? flag(a, "text") ?? "";
    if (!prompt) throw new Error("--prompt is required (or --text for tts)");
    const outDir = brandDir(b.slug, "generated", env.videoId() ?? "misc");
    const res = await generate(
      {
        capability: cap,
        prompt,
        images: images.length ? images : undefined,
        aspect: flag(a, "aspect"),
        durationSec: flag(a, "duration") ? Number(flag(a, "duration")) : undefined,
        withAudio: cap === "video_talking" || !!a.flags.audio,
        text: flag(a, "text"),
        style: flag(a, "style"),
        instrumental: !!a.flags.instrumental,
        model: flag(a, "model"),
      },
      { outDir, log, ctx: { brandId, videoId: env.videoId(), what: flag(a, "name") ?? `Agent ${sub}` } },
    );
    const kind = sub === "image" ? "image" : sub === "video" ? "video" : "audio";
    const saved = [];
    for (const f of res.files)
      saved.push(
        slimAsset(
          await importFile(b, f, { kind, source: "generated", folder: flag(a, "folder") ?? "Generated", name: flag(a, "name") ?? `${sub} ${new Date().toLocaleString()}`, description: prompt, videoId: env.videoId(), move: true }),
        ),
      );
    return { assets: saved, model: res.model, usd: res.usd, credits: res.credits };
  },

  // library
  library: async (a) => {
    const sub = a._[1];
    const brandId = needBrand(a);
    if (sub === "search") {
      const q = flag(a, "q");
      const words = q?.toLowerCase().split(/\s+/).filter((w) => w.length > 2) ?? [];
      let list = assets.list(brandId, { kind: flag(a, "kind") as Asset["kind"], source: flag(a, "source") as Asset["source"], folder: flag(a, "folder") });
      if (words.length)
        list = list
          .map((x) => ({ x, score: words.filter((w) => `${x.name} ${x.tags.join(" ")} ${x.description} ${x.folder}`.toLowerCase().includes(w)).length }))
          .filter((s) => s.score > 0)
          .sort((p, q2) => q2.score - p.score)
          .map((s) => s.x);
      return list.slice(0, Number(flag(a, "limit") ?? 30)).map(slimAsset);
    }
    if (sub === "import") {
      const src = a._[2];
      if (!src) throw new Error("library import <path|url> [--folder F] [--name N]");
      const b = mustBrand(brandId);
      const opts = { folder: flag(a, "folder") ?? "", name: flag(a, "name"), tags: flags(a, "tag"), source: (flag(a, "source") as Asset["source"]) ?? undefined, videoId: env.videoId() };
      const clean = Object.fromEntries(Object.entries(opts).filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length)));
      const asset = /^https?:\/\//.test(src) ? await importUrl(b, src, clean) : await importFile(b, fileArg(src), { kind: kindOf(src), source: "upload", ...clean });
      log(`Imported ${asset.name}`);
      return slimAsset(asset);
    }
    if (sub === "tag") {
      const id = a._[2];
      if (!id) throw new Error("library tag <assetId> --json '{tags,folder,description,name}'");
      const p = jsonInput<Partial<Asset>>(a);
      const patch: Partial<Asset> = {};
      if (p.tags) patch.tags = p.tags.map(String);
      if (p.folder !== undefined) patch.folder = String(p.folder).replace(/^\/+|\/+$/g, "");
      if (p.description !== undefined) patch.description = String(p.description);
      if (p.name) patch.name = String(p.name);
      if (p.source === "broll") patch.source = "broll";
      const r = assets.update(id, patch);
      if (!r) throw new Error(`Asset ${id} not found`);
      return slimAsset(r);
    }
    if (sub === "view") {
      const id = a._[2];
      const x = id ? assets.get(id) : null;
      if (!x) throw new Error("library view <assetId>");
      const file = absPath(x.path);
      if (x.kind === "video") {
        const out = path.join(path.dirname(file), `.${path.basename(file)}.sheet.jpg`);
        if (!fs.existsSync(out)) await contactSheet(file, out, 4);
        return { image: out, note: "Contact sheet of frames across the clip. Open it with your Read tool to look at it." };
      }
      return { image: x.kind === "image" ? file : null, file, note: x.kind === "image" ? "Open with your Read tool." : "Not an image." };
    }
    throw new Error("library search|import|tag|view");
  },

  fetch: async (a) => {
    const url = a._[1];
    if (!url) throw new Error("fetch <url>");
    const r = await fetchPage(url, Number(flag(a, "max") ?? 30000));
    log(`Fetched ${r.url}`);
    return r;
  },

  cost: (a) => {
    const id = needVideo(a, a._[2]);
    const v = mustVideo(id);
    if (a._[1] === "estimate") {
      const est = estimateVideo(v);
      videos.update(id, { costEstimate: est });
      return est;
    }
    return { actualUsd: v.costActualUsd, entries: costs.list({ videoId: id }) };
  },

  chat: (a) => {
    if (a._[1] !== "reply") throw new Error('chat reply "text" (or --file reply.md)');
    const f = flag(a, "file");
    const text = f ? fs.readFileSync(path.resolve(f), "utf8") : a._.slice(2).join(" ");
    if (!text.trim()) throw new Error("Empty reply");
    return chat.add({ brandId: env.brandId(), role: "assistant", content: text.trim(), jobId: env.jobId() });
  },

  formats: () => listFormats().map((f) => ({ slug: f.slug, label: f.label, oneLiner: f.oneLiner, needs: f.needs, missing: f.missing, skill: path.join(f.path, "SKILL.md") })),
  format: (a) => {
    if (a._[1] === "install") {
      const dir = a._[2];
      if (!dir) throw new Error("format install <folder containing SKILL.md>");
      const f = installFormat(path.resolve(dir));
      log(`Installed format ${f.label}`);
      return f;
    }
    if (a._[1] === "skill") return { skill: skillPath(a._[2] ?? "") };
    throw new Error("format install <dir> | format skill <slug>");
  },

  providers: () => providers.list().map((p) => ({ id: p.id, kind: p.kind, label: p.label, capabilities: p.capabilities, notes: p.notes })),

  job: (a) => {
    const sub = a._[1];
    const jobId = env.jobId();
    if (sub === "progress") {
      if (!jobId) return { ok: false };
      const p = Math.max(0, Math.min(1, Number(a._[2] ?? 0)));
      jobs.update(jobId, { progress: p, ...(a._[3] ? { label: a._.slice(3).join(" ") } : {}) });
      return { ok: true };
    }
    if (sub === "enqueue") {
      const kind = a._[2] as JobKind;
      if (!kind) throw new Error("job enqueue <kind> --json '{payload}' [--video id]");
      const payload = a.flags.json || a.flags.file ? jsonInput<Record<string, unknown>>(a) : {};
      const j = jobs.enqueue(kind, { brandId: needBrand(a), videoId: flag(a, "video") ?? null, payload, label: flag(a, "label") ?? kind });
      return { id: j.id, kind: j.kind };
    }
    throw new Error("job progress <0..1> [label] | job enqueue <kind>");
  },

  result: (a) => {
    const jobId = env.jobId();
    if (!jobId) throw new Error("Not running inside a job");
    const r = jsonInput<Record<string, unknown>>(a);
    jobs.update(jobId, { result: r });
    return { ok: true };
  },
};

export async function runTool(argv: string[]): Promise<number> {
  const a = parseArgs(argv);
  const cmd = a._[0] ?? "help";
  const fn = commands[cmd];
  try {
    if (!fn) throw new Error(`Unknown command "${cmd}". Commands: ${Object.keys(commands).sort().join(", ")}`);
    const out = await fn(a);
    process.stdout.write(JSON.stringify(out ?? { ok: true }, null, 2) + "\n");
    return 0;
  } catch (e) {
    const msg = (e as Error).message || String(e);
    log(`✗ ${cmd}: ${msg}`);
    process.stdout.write(JSON.stringify({ error: msg }) + "\n");
    return 1;
  }
}
