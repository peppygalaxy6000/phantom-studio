// Google Gemini API (AI Studio key).
// Docs (fetched 2026-12-07):
//   https://ai.google.dev/gemini-api/docs/omni.md.txt              — gemini-omni-1.2-flash: video 3–15 s, native audio, up to 6 reference images
//   https://ai.google.dev/gemini-api/docs/video.md.txt             — Veo 3.1 Preview was SHUT DOWN in the Gemini API on 2026-10-22 → use Omni Flash
//   https://ai.google.dev/gemini-api/docs/image-generation.md.txt  — gemini-nano-banana-2.1 via the Interactions API
//   https://ai.google.dev/gemini-api/docs/pricing.md.txt           — Omni: 5,792 output tokens per second of 720p at $12/M ≈ $0.0695/s;
//                                                                     Nano Banana 2.1: $0.0336 (1K) / $0.0504 (2K) / $0.113 (4K) per image
// Both use POST https://generativelanguage.googleapis.com/v1beta/interactions (header x-goog-api-key).
// Output arrives in steps[].content[] as { type: "video"|"image", data (base64) | uri }.
import fs from "node:fs";
import { download, mimeFor, outBase, poll, request, writeBytes } from "./http";
import { ProviderError, type Adapter, type AdapterCall, type AdapterResult, type ModelSpec } from "./types";

const API = "https://generativelanguage.googleapis.com/v1beta";
const WHO = "Google";
const OMNI = "gemini-omni-1.2-flash";
const NANO = "gemini-nano-banana-2.1";
const API_REVISION = "2026-05-20"; // as shown in the image-generation REST examples

const OMNI_USD_PER_SEC_720P = +((5792 * 12) / 1_000_000).toFixed(4); // 0.0695
const NANO_USD: Record<string, number> = { "1K": 0.0336, "2K": 0.0504, "4K": 0.113 };

export const GOOGLE_MODELS: ModelSpec[] = [
  { capability: "image", model: NANO, label: "Nano Banana 2.1", default: true, price: { unit: "call", usd: NANO_USD["2K"], basis: "docs" }, notes: "Price shown for 2K" },
  { capability: "image_edit", model: NANO, label: "Nano Banana 2.1 (with references)", default: true, price: { unit: "call", usd: NANO_USD["2K"], basis: "docs" } },
  { capability: "video_t2v", model: OMNI, label: "Gemini Omni 1.2 Flash", default: true, audio: true, durations: { min: 3, max: 15 }, price: { unit: "second", usd: OMNI_USD_PER_SEC_720P, basis: "docs" } },
  { capability: "video_i2v", model: OMNI, label: "Gemini Omni 1.2 Flash (first/last frame)", default: true, audio: true, durations: { min: 3, max: 10 }, price: { unit: "second", usd: OMNI_USD_PER_SEC_720P, basis: "docs" } },
  {
    capability: "video_talking",
    model: OMNI,
    label: "Gemini Omni 1.2 Flash (up to 6 references)",
    default: true,
    audio: true,
    maxImages: 6,
    durations: { min: 3, max: 15 },
    price: { unit: "second", usd: OMNI_USD_PER_SEC_720P, basis: "docs" },
    notes: "English is fully supported; other languages vary. Recognisable real people are refused.",
  },
];

const headers = (key: string) => ({ "x-goog-api-key": key, "Api-Revision": API_REVISION });

function imagePart(file: string) {
  return { type: "image", data: fs.readFileSync(file).toString("base64"), mime_type: mimeFor(file) };
}

/** Build the interactions body. Pure (except reading the image files) → unit-testable. */
export function buildGoogleBody(call: Pick<AdapterCall, "req" | "model">): Record<string, unknown> {
  const { req, model } = call;
  if (model.model === NANO) {
    const imgs = (req.images ?? []).map(imagePart);
    const size = req.resolution && ["1K", "2K", "4K"].includes(req.resolution) ? req.resolution : "2K";
    return {
      model: NANO,
      input: imgs.length ? [{ type: "text", text: req.prompt }, ...imgs] : req.prompt,
      response_format: { type: "image", mime_type: "image/png", ...(req.aspect ? { aspect_ratio: req.aspect } : {}), image_size: size },
    };
  }
  // Omni video
  const isFrames = req.capability === "video_i2v";
  const imgs = isFrames ? [req.images?.[0], req.endImage].filter((x): x is string => !!x) : (req.images ?? []).slice(0, 6);
  const maxDur = isFrames && imgs.length === 2 ? 10 : 15;
  const prompt = req.text && !req.prompt.includes(req.text) ? `${req.prompt}\n\nSpoken line (say exactly): "${req.text}"` : req.prompt;
  const resolution = req.resolution && ["360p", "720p", "1080p", "4k"].includes(req.resolution) ? req.resolution : undefined;
  return {
    model: OMNI,
    input: imgs.length ? [...imgs.map(imagePart), { type: "text", text: prompt }] : prompt,
    response_format: {
      type: "video",
      aspect_ratio: req.aspect === "16:9" ? "16:9" : "9:16", // Omni supports 9:16 and 16:9 only
      ...(req.durationSec ? { duration: `${Math.max(3, Math.min(maxDur, Math.round(req.durationSec)))}s` } : {}),
      ...(resolution ? { resolution } : {}),
      delivery: "uri",
    },
  };
}

interface Part {
  type?: string;
  data?: string;
  uri?: string;
  mime_type?: string;
}
interface InteractionResp {
  status?: string;
  steps?: { type?: string; content?: Part[] }[];
  output_video?: Part;
  output_image?: Part;
  error?: { message?: string };
}

/** Media parts in a REST interaction (steps[].content[], or the SDK-style output_* fields). */
export function googleMediaParts(r: InteractionResp, kind: "video" | "image"): Part[] {
  const out: Part[] = [];
  for (const s of r.steps ?? []) if (s.type === "model_output") for (const c of s.content ?? []) if (c.type === kind && (c.data || c.uri)) out.push(c);
  const direct = kind === "video" ? r.output_video : r.output_image;
  if (!out.length && direct && (direct.data || direct.uri)) out.push(direct);
  return out;
}

async function saveVideoUri(uri: string, key: string, outDir: string, signal?: AbortSignal) {
  // uri looks like https://generativelanguage.googleapis.com/v1beta/files/<id>:download?alt=media  (or "files/<id>")
  const m = /files\/([^:/?]+)/.exec(uri);
  if (m) {
    const id = m[1];
    await poll(
      async () => {
        const f = await request<{ state?: string }>(`${API}/files/${id}`, { who: WHO, headers: headers(key), signal });
        if (f?.state === "FAILED") throw new ProviderError(`${WHO} says: video processing failed`);
        return !f?.state || f.state === "ACTIVE" ? true : undefined;
      },
      { signal, who: WHO, startMs: 5000, maxMs: 10_000, timeoutMs: 20 * 60_000 },
    );
    return download(`${API}/files/${id}:download?alt=media`, outDir, outBase("video"), { who: WHO, signal, headers: headers(key), fallbackExt: ".mp4" });
  }
  return download(uri, outDir, outBase("video"), { who: WHO, signal, headers: headers(key), fallbackExt: ".mp4" });
}

async function run(call: AdapterCall): Promise<AdapterResult> {
  const { req, apiKey, signal, log } = call;
  const body = buildGoogleBody(call);
  const isVideo = call.model.model === OMNI;
  log(`Google: generating with ${call.model.model}…`);
  // The interactions call returns when generation finishes (video can take minutes).
  const r = await request<InteractionResp>(`${(call.baseUrl ?? API).replace(/\/$/, "")}/interactions`, {
    who: WHO,
    headers: headers(apiKey),
    json: body,
    signal,
    timeoutMs: isVideo ? 20 * 60_000 : 5 * 60_000,
    retries: 2,
  });
  if (r?.status && r.status !== "completed") throw new ProviderError(`${WHO} says: ${r.error?.message ?? `interaction ${r.status}`}`);
  const parts = googleMediaParts(r, isVideo ? "video" : "image");
  if (!parts.length) throw new ProviderError(`${WHO}: no ${isVideo ? "video" : "image"} in the response (the prompt may have been blocked by safety filters)`);
  const files: string[] = [];
  for (const p of parts) {
    if (p.data) files.push(writeBytes(p.data, call.outDir, outBase(req.capability), isVideo ? ".mp4" : p.mime_type === "image/jpeg" ? ".jpg" : ".png"));
    else if (p.uri) files.push(await saveVideoUri(p.uri, apiKey, call.outDir, signal));
  }
  let usd: number | null = null;
  if (isVideo) {
    const dur = (body.response_format as { duration?: string }).duration;
    const secs = dur ? parseInt(dur) : 10; // Omni defaults to 10 s
    usd = +(secs * OMNI_USD_PER_SEC_720P).toFixed(4); // 1080p/4k are upscaled from 720p; docs only give the 720p rate
  } else {
    const size = (body.response_format as { image_size?: string }).image_size ?? "2K";
    usd = +(files.length * (NANO_USD[size] ?? NANO_USD["2K"])).toFixed(4);
  }
  return { files, usd, credits: null };
}

export const google: Adapter = {
  kind: "google",
  models: GOOGLE_MODELS,
  run,
  async test(apiKey) {
    try {
      const r = await request<{ models?: unknown[] }>(`${API}/models?pageSize=5`, { who: WHO, headers: { "x-goog-api-key": apiKey }, retries: 1 });
      return { ok: true, message: `Key works${r?.models ? "" : ""}. Video and images need a paid-tier key.` };
    } catch (e) {
      return { ok: false, message: (e as Error).message };
    }
  },
};
