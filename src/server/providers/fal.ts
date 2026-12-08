// fal.ai — queue API.
// Docs (fetched 2026-12-07): https://fal.ai/docs/llms.txt
//   submit  POST https://queue.fal.run/{endpoint_id}   (Authorization: Key <key>) → { request_id, status_url, response_url }
//   status  GET  status_url → { status: IN_QUEUE | IN_PROGRESS | COMPLETED }   (failed/cancelled also end as COMPLETED)
//   result  GET  response_url → model output (or the model's error)
//   upload  POST https://rest.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3 {content_type, file_name} → {upload_url, file_url}; PUT bytes
//           (from the official @fal-ai/client 1.11 source: src/storage.js)
//   pricing GET  https://api.fal.ai/v1/models/pricing?endpoint_id=… → prices[{ unit_price, unit, currency }]
//   billing GET  https://api.fal.ai/v1/account/billing?expand=credits
// Endpoint ids and input fields from the live catalogue: GET https://api.fal.ai/v1/models?endpoint_id=…&expand=openapi-3.0
import fs from "node:fs";
import path from "node:path";
import { download, mimeFor, outBase, poll, request } from "./http";
import { ProviderError, type Adapter, type AdapterCall, type AdapterResult, type ModelSpec, type Transcript } from "./types";

const QUEUE = "https://queue.fal.run";
const REST = "https://rest.fal.ai";
const PLATFORM = "https://api.fal.ai/v1";
const WHO = "fal";

const SD_T2V = "bytedance/seedance-2.5/us/text-to-video";
const SD_I2V = "bytedance/seedance-2.5/us/image-to-video";
const SD_REF = "bytedance/seedance-2.5/us/reference-to-video";
const KLING_I2V = "kling/v4/image-to-video";
const NANO = "google/nano-banana-2.1";
const NANO_EDIT = "google/nano-banana-2.1/edit";
const TTS = "elevenlabs/tts/eleven-v4";
const MUSIC = "elevenlabs/music/v2.5";
const SFX = "elevenlabs/sound-effects/v3";
const STT = "fal-ai/elevenlabs/speech-to-text/scribe-v2";

export const FAL_MODELS: ModelSpec[] = [
  { capability: "image", model: NANO, label: "Nano Banana 2.1", default: true },
  { capability: "image_edit", model: NANO_EDIT, label: "Nano Banana 2.1 Edit", default: true },
  { capability: "video_t2v", model: SD_T2V, label: "Seedance 2.5", default: true, audio: true, durations: { min: 4, max: 15 } },
  { capability: "video_i2v", model: SD_I2V, label: "Seedance 2.5 (first/last frame)", default: true, audio: true, durations: { min: 4, max: 15 } },
  { capability: "video_i2v", model: KLING_I2V, label: "Kling 4.0 (start/end frame)", durations: { min: 3, max: 15 } },
  { capability: "video_talking", model: SD_REF, label: "Seedance 2.5 (references + native audio)", default: true, audio: true, durations: { min: 4, max: 15 } },
  { capability: "tts", model: TTS, label: "ElevenLabs v4 (via fal)", default: true },
  { capability: "music", model: MUSIC, label: "ElevenLabs Music v2.5 (via fal)", default: true },
  { capability: "sfx", model: SFX, label: "ElevenLabs Sound Effects v3 (via fal)", default: true },
];

const auth = (key: string) => ({ authorization: `Key ${key}` });

export async function falUpload(file: string, key: string, signal?: AbortSignal): Promise<string> {
  if (/^https?:\/\//.test(file)) return file;
  const type = mimeFor(file);
  const init = await request<{ upload_url: string; file_url: string }>(`${REST}/storage/upload/initiate?storage_type=fal-cdn-v3`, {
    who: WHO,
    headers: auth(key),
    json: { content_type: type, file_name: path.basename(file) },
    signal,
  });
  await request<Response>(init.upload_url, {
    who: WHO,
    method: "PUT",
    headers: { "content-type": type },
    body: await fs.openAsBlob(file, { type }),
    raw: true,
    signal,
    timeoutMs: 600_000,
  });
  return init.file_url;
}

const SD_AR = ["auto", "21:9", "16:9", "4:3", "1:1", "3:4", "9:16"];
function nearest(want: string | undefined, allowed: string[], fallback: string) {
  if (!want) return fallback;
  if (allowed.includes(want)) return want;
  const v = (s: string) => {
    const [a, b] = s.split(":").map(Number);
    return a / b;
  };
  const w = v(want);
  if (!Number.isFinite(w)) return fallback;
  return allowed.filter((a) => a.includes(":")).reduce((best, a) => (Math.abs(Math.log(v(a) / w)) < Math.abs(Math.log(v(best) / w)) ? a : best), allowed.find((a) => a.includes(":"))!);
}
const sdDuration = (s?: number) => (s ? String(Math.max(4, Math.min(15, Math.round(s)))) : "auto");

/** Build the fal input for an endpoint. Pure → unit-testable. */
export function buildFalInput(call: Pick<AdapterCall, "req" | "model">, urls: string[], endUrl?: string): Record<string, unknown> {
  const { req, model } = call;
  const line = req.text && !req.prompt.includes(req.text) ? `${req.prompt}\n\nSpoken line (say exactly): "${req.text}"` : req.prompt;
  switch (model.model) {
    case NANO:
      return { prompt: req.prompt, num_images: req.n ?? 1, resolution: req.resolution ?? "2K", aspect_ratio: req.aspect ?? "auto", output_format: "png" };
    case NANO_EDIT:
      return { prompt: req.prompt, image_urls: urls.slice(0, 10), num_images: req.n ?? 1, resolution: req.resolution ?? "2K", aspect_ratio: req.aspect ?? "auto", output_format: "png" };
    case SD_T2V:
      return { prompt: req.prompt, resolution: req.resolution ?? "720p", aspect_ratio: nearest(req.aspect, SD_AR, "9:16"), duration: sdDuration(req.durationSec), generate_audio: req.withAudio ?? true };
    case SD_I2V: {
      if (!urls[0]) throw new ProviderError("Seedance image-to-video needs a start frame image");
      const o: Record<string, unknown> = { prompt: req.prompt, image_url: urls[0], resolution: req.resolution ?? "720p", aspect_ratio: nearest(req.aspect, SD_AR, "auto"), duration: sdDuration(req.durationSec), generate_audio: req.withAudio ?? true };
      if (endUrl) o.end_image_url = endUrl;
      return o;
    }
    case SD_REF:
      return { prompt: line, image_urls: urls, resolution: req.resolution ?? "720p", aspect_ratio: nearest(req.aspect, SD_AR, "9:16"), duration: sdDuration(req.durationSec), generate_audio: req.withAudio ?? true };
    case KLING_I2V: {
      if (!urls[0]) throw new ProviderError("Kling image-to-video needs a start frame image");
      const o: Record<string, unknown> = { prompt: req.prompt, start_image_url: urls[0], duration: Math.max(3, Math.min(15, Math.round(req.durationSec ?? 5))), resolution: req.resolution ?? "1080p" };
      if (endUrl) o.end_image_url = endUrl;
      return o;
    }
    case TTS:
      return { text: req.text ?? req.prompt, voice: req.voiceId ?? "Rachel", output_format: "mp3_44100_128" };
    case MUSIC: {
      const prompt = [req.style ?? req.prompt, req.lyrics ? `Lyrics:\n${req.lyrics}` : ""].filter(Boolean).join("\n\n");
      return { prompt, force_instrumental: req.instrumental ?? !req.lyrics, ...(req.durationSec ? { music_length_ms: Math.round(req.durationSec * 1000) } : {}) };
    }
    case SFX:
      return { text: req.prompt, ...(req.durationSec ? { duration_seconds: Math.max(0.5, Math.min(30, req.durationSec)) } : {}) };
    default:
      return { prompt: req.prompt, ...(urls.length ? { image_urls: urls } : {}), ...(req.aspect ? { aspect_ratio: req.aspect } : {}) };
  }
}

/** Media URLs from a fal result: video.url, images[].url, audio.url, audio_file.url … (never last_frame). */
export function falResultUrls(out: unknown): string[] {
  const o = (out ?? {}) as Record<string, unknown>;
  const urls: string[] = [];
  const take = (v: unknown) => {
    if (!v) return;
    if (Array.isArray(v)) return v.forEach(take);
    if (typeof v === "object" && typeof (v as { url?: unknown }).url === "string") urls.push((v as { url: string }).url);
    else if (typeof v === "string" && /^https?:\/\//.test(v)) urls.push(v);
  };
  for (const k of ["video", "videos", "images", "image", "audio", "audio_file", "audio_url", "output"]) take(o[k]);
  return Array.from(new Set(urls));
}

async function submitAndWait(endpoint: string, input: Record<string, unknown>, key: string, log: (s: string) => void, signal?: AbortSignal, isVideo = false) {
  const sub = await request<{ request_id: string; status_url: string; response_url: string }>(`${QUEUE}/${endpoint}`, { who: WHO, headers: auth(key), json: input, signal });
  log(`fal request ${sub.request_id} queued (${endpoint})`);
  let last = "";
  await poll(
    async () => {
      const s = await request<{ status: string; queue_position?: number }>(sub.status_url, { who: WHO, headers: auth(key), signal });
      const label = s.status + (s.queue_position ? ` (#${s.queue_position} in queue)` : "");
      if (label !== last) log(`fal: ${(last = label)}`);
      return s.status === "COMPLETED" ? true : undefined;
    },
    { signal, who: WHO, startMs: isVideo ? 8000 : 2000, maxMs: 15_000 },
  );
  // A failed request also ends as COMPLETED: the result call returns the model's error, which request() raises.
  return request<Record<string, unknown>>(sub.response_url, { who: WHO, headers: auth(key), signal });
}

// ─── live pricing (cached) ────────────────────────────────────────────────────
const priceCache = new Map<string, { at: number; unitPrice: number; unit: string } | null>();
export function falCachedPrice(endpoint: string) {
  return priceCache.get(endpoint) ?? null;
}
export async function falFetchPrice(endpoint: string, key: string) {
  const hit = priceCache.get(endpoint);
  if (hit && Date.now() - hit.at < 24 * 3600_000) return hit;
  try {
    const r = await request<{ prices?: { endpoint_id: string; unit_price: number; unit: string; currency: string }[] }>(
      `${PLATFORM}/models/pricing?endpoint_id=${encodeURIComponent(endpoint)}`,
      { who: WHO, headers: auth(key), retries: 1 },
    );
    const p = r?.prices?.find((x) => x.endpoint_id === endpoint && x.currency === "USD");
    const v = p ? { at: Date.now(), unitPrice: p.unit_price, unit: p.unit } : null;
    priceCache.set(endpoint, v);
    return v;
  } catch {
    return null;
  }
}
/** USD for one call given fal's billing unit ("image", "second", "video", …). */
export function falUsd(p: { unitPrice: number; unit: string } | null, req: { durationSec?: number; n?: number; text?: string; prompt: string }): number | null {
  if (!p) return null;
  const u = p.unit.toLowerCase();
  if (u.includes("second")) return req.durationSec ? +(p.unitPrice * req.durationSec).toFixed(4) : null;
  if (u.includes("image")) return +(p.unitPrice * (req.n ?? 1)).toFixed(4);
  if (u.includes("1000 char") || u.includes("1k char")) return +(p.unitPrice * ((req.text ?? req.prompt).length / 1000)).toFixed(4);
  if (u.includes("video") || u.includes("request") || u.includes("generation") || u.includes("audio")) return +p.unitPrice.toFixed(4);
  return null; // GPU-time or unknown units: don't guess
}

async function run(call: AdapterCall): Promise<AdapterResult> {
  const { req, apiKey, signal, log } = call;
  const urls: string[] = [];
  for (const img of req.images ?? []) urls.push(await falUpload(img, apiKey, signal));
  const endUrl = req.endImage ? await falUpload(req.endImage, apiKey, signal) : undefined;
  if (urls.length || endUrl) log(`Uploaded ${urls.length + (endUrl ? 1 : 0)} reference file(s) to fal`);
  const input = buildFalInput(call, urls, endUrl);
  const [out, price] = await Promise.all([
    submitAndWait(call.model.model, input, apiKey, log, signal, req.capability.startsWith("video")),
    falFetchPrice(call.model.model, apiKey),
  ]);
  const resultUrls = falResultUrls(out);
  if (!resultUrls.length) throw new ProviderError(`${WHO}: request finished but returned no files`);
  const files: string[] = [];
  for (const u of resultUrls) files.push(await download(u, call.outDir, outBase(req.capability), { who: WHO, signal }));
  return { files, usd: falUsd(price, req), credits: null };
}

export const fal: Adapter = {
  kind: "fal",
  models: FAL_MODELS,
  run,
  async test(apiKey) {
    try {
      const r = await request<{ credits?: { current_balance: number; currency: string } }>(`${PLATFORM}/account/billing?expand=credits`, {
        who: WHO,
        headers: auth(apiKey),
        retries: 1,
      });
      return { ok: true, message: r?.credits ? `Key works. Balance: ${r.credits.current_balance} ${r.credits.currency}.` : "Key works." };
    } catch (e) {
      const status = (e as ProviderError).status;
      // 403 = valid key without the billing:usage:read scope. Still a working key.
      if (status === 403) return { ok: true, message: "Key works (it can't read the balance, which is fine)." };
      return { ok: false, message: (e as Error).message };
    }
  },
  async transcribe(file, apiKey, _baseUrl, signal): Promise<Transcript | null> {
    const url = await falUpload(file, apiKey, signal);
    const out = (await submitAndWait(STT, { audio_url: url, diarize: false, tag_audio_events: false }, apiKey, () => {}, signal)) as {
      text?: string;
      words?: { text: string; type?: string; start?: number; end?: number }[];
    };
    return {
      text: out.text ?? "",
      words: (out.words ?? []).filter((w) => (w.type ?? "word") === "word" && w.start != null).map((w) => ({ w: w.text, start: w.start!, end: w.end ?? w.start! })),
    };
  },
};
