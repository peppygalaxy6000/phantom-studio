// KIE.ai — one key for Seedance, Kling, Veo, Nano Banana, GPT Image, Suno and ElevenLabs TTS.
// Docs (fetched 2026-12-07): https://docs.kie.ai/llms.txt
//   create   POST https://api.kie.ai/api/v1/jobs/createTask {model, input}        → data.taskId
//   poll     GET  https://api.kie.ai/api/v1/jobs/recordInfo?taskId=             → data.state, resultJson (string), creditsConsumed, failMsg
//   upload   POST https://kieai.redpandaai.co/api/file-stream-upload (multipart) → data.downloadUrl (temporary, ~24 h)
//   credits  GET  https://api.kie.ai/api/v1/chat/credit                         → data (remaining credits)
// Model pages: market/bytedance/seedance-2-5, market/kling/v4-flash-keyframe-to-video, veo3-api/generate-veo-3-video,
//   market/google/nanobanana-2-1, market/google/nano-banana-edit, market/gpt/gpt-image-2-{text,image}-to-image,
//   suno-api/generate-music, market/elevenlabs/text-to-speech-v4
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { phantomHome } from "../paths";
import { download, mimeFor, outBase, poll, request } from "./http";
import { ProviderError, type Adapter, type AdapterCall, type AdapterResult, type ModelSpec } from "./types";

const API = "https://api.kie.ai";
const UPLOAD = "https://kieai.redpandaai.co/api/file-stream-upload";
const WHO = "KIE";
/** KIE sells credits at about $0.005 each (observed on real receipts; plans vary). */
export const KIE_USD_PER_CREDIT = 0.005;

const SEEDANCE = "bytedance/seedance-2-5";
const KLING_FLASH = "kling-4.0/flash-keyframe-to-video";
const VEO = "veo-3-1";
const NANO = "nano-banana-2-1";
const NANO_EDIT = "google/nano-banana-edit";
const GPT_T2I = "gpt-image-2-text-to-image";
const GPT_I2I = "gpt-image-2-image-to-image";
const SUNO = "ai-music-api/generate";
const TTS = "elevenlabs/text-to-speech-v4";

export const KIE_MODELS: ModelSpec[] = [
  { capability: "image", model: NANO, label: "Nano Banana 2.1", default: true, maxImages: 10 },
  {
    capability: "image",
    model: GPT_T2I,
    label: "GPT Image 2",
    price: { unit: "call", credits: 10, basis: "observed" },
    notes: "10 credits per 2K image on real receipts",
  },
  { capability: "image_edit", model: NANO, label: "Nano Banana 2.1 (with references)", default: true, maxImages: 10 },
  {
    capability: "image_edit",
    model: GPT_I2I,
    label: "GPT Image 2 (image to image)",
    maxImages: 16,
    price: { unit: "call", credits: 10, basis: "observed" },
  },
  { capability: "image_edit", model: NANO_EDIT, label: "Nano Banana Edit", maxImages: 10 },
  { capability: "video_t2v", model: SEEDANCE, label: "Seedance 2.5", default: true, audio: true, durations: { min: 2, max: 30 } },
  { capability: "video_t2v", model: KLING_FLASH, label: "Kling 4.0 Flash", durations: { min: 3, max: 20 } },
  { capability: "video_t2v", model: VEO, label: "Veo 3.1 Fast", audio: true, durations: { min: 4, max: 8 } },
  { capability: "video_i2v", model: SEEDANCE, label: "Seedance 2.5 (first/last frame)", default: true, audio: true, durations: { min: 2, max: 30 } },
  { capability: "video_i2v", model: KLING_FLASH, label: "Kling 4.0 Flash (first frame)", durations: { min: 3, max: 20 } },
  { capability: "video_i2v", model: VEO, label: "Veo 3.1 Fast (first/last frame)", audio: true, durations: { min: 4, max: 8 } },
  {
    capability: "video_talking",
    model: SEEDANCE,
    label: "Seedance 2.5 (references + native audio)",
    default: true,
    audio: true,
    maxImages: 30,
    durations: { min: 2, max: 30 },
    notes: "Put the exact spoken line in the prompt. Reference images keep the actor and product consistent.",
  },
  { capability: "video_talking", model: VEO, label: "Veo 3.1 Fast (reference images)", audio: true, maxImages: 3, durations: { min: 8, max: 8 } },
  {
    capability: "tts",
    model: TTS,
    label: "ElevenLabs v4 (via KIE)",
    default: true,
    price: { unit: "1k_chars", credits: 10, basis: "observed" },
    notes: "About 2 credits per 200 characters on real receipts",
  },
  { capability: "music", model: SUNO, label: "Suno V6 (via KIE)", default: true, price: { unit: "call", credits: 12, basis: "observed" } },
];

function auth(key: string) {
  return { authorization: `Bearer ${key}` };
}

// ─── uploads (local file → temporary public URL), cached by content hash ──────
type UploadCache = Record<string, { url: string; at: number }>;
const cacheFile = () => path.join(phantomHome(), "cache", "kie-uploads.json");
function readCache(): UploadCache {
  try {
    return JSON.parse(fs.readFileSync(cacheFile(), "utf8"));
  } catch {
    return {};
  }
}
function writeCache(c: UploadCache) {
  fs.mkdirSync(path.dirname(cacheFile()), { recursive: true });
  fs.writeFileSync(cacheFile(), JSON.stringify(c));
}

export async function kieUpload(file: string, key: string, signal?: AbortSignal): Promise<string> {
  if (/^https?:\/\//.test(file)) return file;
  const sha = crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16);
  const cache = readCache();
  const hit = cache[sha];
  if (hit && Date.now() - hit.at < 20 * 3600_000) return hit.url; // KIE keeps uploads about 24 h
  const fd = new FormData();
  const name = `${sha}-${path.basename(file).replace(/[^\w.\-]/g, "_")}`;
  fd.append("file", await fs.openAsBlob(file, { type: mimeFor(file) }), name);
  fd.append("uploadPath", "phantom-studio");
  fd.append("fileName", name);
  const r = await request<{ code?: number; msg?: string; data?: { downloadUrl?: string; fileUrl?: string } }>(UPLOAD, {
    who: WHO,
    headers: auth(key),
    body: fd,
    method: "POST",
    signal,
    timeoutMs: 300_000,
  });
  const url = r?.data?.downloadUrl ?? r?.data?.fileUrl;
  if (!url) throw new ProviderError(`${WHO} says: upload failed (${r?.msg ?? "no URL returned"})`);
  cache[sha] = { url, at: Date.now() };
  writeCache(cache);
  return url;
}

// ─── request builders (pure → unit-testable) ──────────────────────────────────
const SEEDANCE_AR = ["1:1", "4:3", "3:4", "16:9", "9:16", "21:9"];
const NANO_AR = ["1:1", "2:3", "3:2", "1:4", "4:1", "3:4", "4:3", "4:5", "5:4", "1:8", "8:1", "9:16", "16:9"];
const KLING_AR = ["16:9", "9:16", "1:1", "21:9", "4:3", "3:4"];

/** Nearest supported ratio (by numeric value) — "4:5" on a model without it becomes "3:4". */
export function nearestAspect(want: string | undefined, allowed: string[], fallback: string): string {
  if (!want) return fallback;
  if (allowed.includes(want)) return want;
  const val = (s: string) => {
    const [a, b] = s.split(":").map(Number);
    return a && b ? a / b : NaN;
  };
  const w = val(want);
  if (Number.isNaN(w)) return fallback;
  let best = fallback;
  let bestD = Infinity;
  for (const a of allowed) {
    const d = Math.abs(Math.log(val(a) / w));
    if (d < bestD) (bestD = d), (best = a);
  }
  return best;
}
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(n)));

function withLine(prompt: string, text?: string) {
  if (!text || prompt.includes(text)) return prompt;
  return `${prompt}\n\nSpoken line (say exactly): "${text}"`;
}

/** Build the createTask body. `urls` are the already-uploaded image URLs (same order as req.images). */
export function buildKieTask(call: Pick<AdapterCall, "req" | "model">, urls: string[], endUrl?: string): { model: string; input: Record<string, unknown> } {
  const { req, model } = call;
  const m = model.model;
  const aspect = req.aspect;
  switch (m) {
    case SEEDANCE: {
      const input: Record<string, unknown> = {
        prompt: req.capability === "video_talking" ? withLine(req.prompt, req.text) : req.prompt,
        duration: clamp(req.durationSec ?? 8, 2, 30),
        resolution: req.resolution ?? "720p",
        aspect_ratio: nearestAspect(aspect, SEEDANCE_AR, "9:16"),
        generate_audio: req.withAudio ?? true,
      };
      if (req.capability === "video_i2v" && urls[0]) {
        input.first_frame_url = urls[0];
        if (endUrl) input.last_frame_url = endUrl;
      } else if (urls.length) {
        input.reference_image_urls = urls.slice(0, 30);
      }
      return { model: m, input };
    }
    case KLING_FLASH: {
      const input: Record<string, unknown> = {
        prompt: urls[0] && !req.prompt.includes("@first_frame") ? `@first_frame ${req.prompt}` : req.prompt,
        duration: clamp(req.durationSec ?? 5, 3, 20),
        resolution: "720p",
      };
      if (urls[0]) input.first_frame_url = urls[0];
      else input.aspect_ratio = nearestAspect(aspect, KLING_AR, "9:16");
      return { model: m, input };
    }
    case VEO: {
      const imgs = req.capability === "video_i2v" ? [urls[0], endUrl].filter(Boolean) : urls.slice(0, 3);
      const input: Record<string, unknown> = {
        prompt: req.capability === "video_talking" ? withLine(req.prompt, req.text) : req.prompt,
        model: "veo3_fast",
        aspect_ratio: nearestAspect(aspect, ["16:9", "9:16"], "9:16"),
        duration: req.capability === "video_talking" && imgs.length ? 8 : [4, 6, 8].reduce((a, b) => (Math.abs(b - (req.durationSec ?? 8)) < Math.abs(a - (req.durationSec ?? 8)) ? b : a)),
      };
      if (imgs.length) {
        input.image_urls = imgs;
        input.generation_type = req.capability === "video_i2v" ? "FIRST_AND_LAST_FRAMES_2_VIDEO" : "REFERENCE_2_VIDEO";
      } else input.generation_type = "TEXT_2_VIDEO";
      return { model: m, input };
    }
    case NANO: {
      const input: Record<string, unknown> = {
        prompt: req.prompt,
        aspect_ratio: nearestAspect(aspect, NANO_AR, "1:1"),
        resolution: req.resolution ?? "2K",
        output_format: "png",
      };
      if (urls.length) input.image_input = urls.slice(0, 10);
      return { model: m, input };
    }
    case NANO_EDIT:
      return {
        model: m,
        input: { prompt: req.prompt, image_urls: urls.slice(0, 10), aspect_ratio: nearestAspect(aspect, ["1:1", "9:16", "16:9", "3:4", "4:3", "3:2", "2:3", "5:4", "4:5", "21:9"], "auto") },
      };
    case GPT_T2I:
    case GPT_I2I: {
      const res = req.resolution ?? "2K";
      // 2K doesn't support 5:4 / 4:5 (docs) — fall back to the nearest supported ratio.
      const allowed = ["1:1", "2:3", "3:2", "3:4", "4:3", "9:16", "16:9", ...(res === "1K" ? ["4:5", "5:4"] : [])];
      const input: Record<string, unknown> = { prompt: req.prompt, aspect_ratio: nearestAspect(aspect, allowed, "auto"), resolution: res };
      if (m === GPT_I2I) input.input_urls = urls.slice(0, 16);
      return { model: m, input };
    }
    case SUNO: {
      const lyrics = req.lyrics?.trim();
      const instrumental = req.instrumental ?? !lyrics;
      const input: Record<string, unknown> = {
        model: "V6",
        custom_mode: true,
        instrumental,
        title: (req.title ?? "Phantom Studio track").slice(0, 80),
        style: (req.style ?? req.prompt).slice(0, 1000),
      };
      if (!instrumental && lyrics) input.lyrics = lyrics.slice(0, 5000);
      if (req.durationSec) input.duration = Math.round(req.durationSec);
      return { model: m, input };
    }
    case TTS:
      return {
        model: m,
        input: { text: (req.text ?? req.prompt).slice(0, 10000), voice: req.voiceId ?? "pNInz6obpgDQGcFmaJgB" /* Adam, a KIE built-in voice */ },
      };
    default:
      // Unknown KIE market model the user typed: pass the common fields through.
      return { model: m, input: { prompt: req.prompt, ...(urls.length ? { image_urls: urls } : {}), ...(aspect ? { aspect_ratio: aspect } : {}) } };
  }
}

/** Pull media URLs out of KIE's resultJson (string or object). Handles resultUrls and Suno's data[].audio_url. */
export function kieResultUrls(resultJson: unknown): string[] {
  let r = resultJson;
  if (typeof r === "string") {
    try {
      r = JSON.parse(r);
    } catch {
      return [];
    }
  }
  const out: string[] = [];
  const o = r as { resultUrls?: string[]; data?: { audio_url?: string; audioUrl?: string }[] };
  if (Array.isArray(o?.resultUrls)) out.push(...o.resultUrls);
  if (Array.isArray(o?.data)) for (const d of o.data) if (d?.audio_url || d?.audioUrl) out.push((d.audio_url ?? d.audioUrl)!);
  if (!out.length) {
    const walk = (v: unknown, k = "") => {
      if (typeof v === "string" && /^https?:\/\//.test(v) && !/stream|cover|image_url/i.test(k)) out.push(v);
      else if (Array.isArray(v)) v.forEach((x) => walk(x, k));
      else if (v && typeof v === "object") for (const [kk, vv] of Object.entries(v)) walk(vv, kk);
    };
    walk(r);
  }
  return Array.from(new Set(out));
}

interface RecordInfo {
  code?: number;
  msg?: string;
  data?: { state?: string; resultJson?: unknown; failMsg?: string; failCode?: string; creditsConsumed?: number; progress?: number };
}

async function run(call: AdapterCall): Promise<AdapterResult> {
  const { req, apiKey, signal, log } = call;
  const base = (call.baseUrl ?? API).replace(/\/$/, "");
  const urls: string[] = [];
  for (const img of req.images ?? []) urls.push(await kieUpload(img, apiKey, signal));
  const endUrl = req.endImage ? await kieUpload(req.endImage, apiKey, signal) : undefined;
  if (urls.length || endUrl) log(`Uploaded ${urls.length + (endUrl ? 1 : 0)} reference file(s)`);

  const body = buildKieTask(call, urls, endUrl);
  const created = await request<{ code?: number; msg?: string; data?: { taskId?: string } }>(`${base}/api/v1/jobs/createTask`, {
    who: WHO,
    headers: auth(apiKey),
    json: body,
    signal,
  });
  if (created?.code && created.code !== 200) throw new ProviderError(`${WHO} says: ${created.msg ?? "request refused"} (code ${created.code})`, created.code);
  const taskId = created?.data?.taskId;
  if (!taskId) throw new ProviderError(`${WHO} says: no task id returned (${created?.msg ?? "unknown error"})`);
  log(`KIE task ${taskId} created (${body.model})`);

  let lastState = "";
  const info = await poll<NonNullable<RecordInfo["data"]>>(
    async () => {
      const r = await request<RecordInfo>(`${base}/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`, { who: WHO, headers: auth(apiKey), signal });
      const d = r?.data;
      if (!d) return undefined;
      if (d.state !== lastState) {
        lastState = d.state ?? "";
        log(`KIE: ${lastState}`);
      }
      if (d.state === "success") return d;
      if (d.state === "fail") throw new ProviderError(`${WHO} says: ${d.failMsg || "generation failed"}${d.failCode ? ` (${d.failCode})` : ""}`);
      return undefined;
    },
    { signal, who: WHO, startMs: req.capability.startsWith("video") ? 10_000 : 3000, maxMs: 20_000 },
  );

  const resultUrls = kieResultUrls(info.resultJson);
  if (!resultUrls.length) throw new ProviderError(`${WHO}: task succeeded but returned no files`);
  const limit = req.capability === "music" ? resultUrls.length : Math.max(1, req.n ?? resultUrls.length);
  const files: string[] = [];
  for (const u of resultUrls.slice(0, limit)) files.push(await download(u, call.outDir, outBase(req.capability), { who: WHO, signal }));
  const credits = typeof info.creditsConsumed === "number" ? info.creditsConsumed : null;
  return { files, credits, usd: credits === null ? null : +(credits * KIE_USD_PER_CREDIT).toFixed(4) };
}

export const kie: Adapter = {
  kind: "kie",
  models: KIE_MODELS,
  run,
  async test(apiKey, baseUrl) {
    try {
      const r = await request<{ code?: number; msg?: string; data?: number }>(`${(baseUrl ?? API).replace(/\/$/, "")}/api/v1/chat/credit`, {
        who: WHO,
        headers: auth(apiKey),
        retries: 1,
      });
      if (r?.code && r.code !== 200) return { ok: false, message: `${WHO} says: ${r.msg ?? "key rejected"} (code ${r.code})` };
      return { ok: true, message: `Key works. ${typeof r?.data === "number" ? `${r.data} credits left.` : ""}`.trim() };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  },
};
