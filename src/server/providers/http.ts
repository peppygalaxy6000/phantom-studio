// Small HTTP toolkit shared by the adapters: retries on 429/5xx, abort, polling, downloads.
import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { ProviderError } from "./types";

/** Swappable for tests. */
export const net = { fetch: (...a: Parameters<typeof fetch>) => fetch(...a) };

export function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new ProviderError("Cancelled"));
    const t = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(t);
      reject(new ProviderError("Cancelled"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export interface ReqOpts {
  method?: string;
  headers?: Record<string, string>;
  json?: unknown;
  body?: BodyInit;
  signal?: AbortSignal;
  /** Prefix for error messages, e.g. "KIE". */
  who: string;
  retries?: number;
  /** Return the raw Response (binary bodies). */
  raw?: boolean;
  timeoutMs?: number;
}

/** Best-effort human message out of a provider's error body. */
function errorText(body: string): string {
  try {
    const j = JSON.parse(body);
    const m =
      j?.msg ?? j?.message ?? j?.error?.message ?? j?.error ?? j?.detail?.message ?? (Array.isArray(j?.detail) ? j.detail.map((d: { msg?: string }) => d.msg).join("; ") : j?.detail);
    if (m) return typeof m === "string" ? m : JSON.stringify(m);
  } catch {}
  if (/^\s*</.test(body)) {
    const title = /<title[^>]*>([^<]{1,120})<\/title>/i.exec(body)?.[1]?.trim();
    return title ? `unexpected web page ("${title}")` : "unexpected web page instead of an API response";
  }
  return body.slice(0, 300) || "no details";
}

/**
 * fetch with retries: 429 and 5xx retry with exponential backoff (honours Retry-After),
 * network errors retry, 4xx fail fast with the provider's own message.
 */
export async function request<T = unknown>(url: string, o: ReqOpts): Promise<T> {
  const retries = o.retries ?? 4;
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (o.signal?.aborted) throw new ProviderError("Cancelled");
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    o.signal?.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => ctrl.abort(), o.timeoutMs ?? 120_000);
    try {
      const res = await net.fetch(url, {
        method: o.method ?? (o.json !== undefined || o.body ? "POST" : "GET"),
        headers: { ...(o.json !== undefined ? { "content-type": "application/json" } : {}), ...o.headers },
        body: o.json !== undefined ? JSON.stringify(o.json) : o.body,
        signal: ctrl.signal,
      });
      if (res.ok) {
        if (o.raw) return res as unknown as T;
        const text = await res.text();
        return (text ? JSON.parse(text) : null) as T;
      }
      const body = await res.text().catch(() => "");
      const msg = `${o.who} says: ${errorText(body)} (HTTP ${res.status})`;
      if (res.status === 429 || res.status >= 500) {
        lastErr = new ProviderError(msg, res.status, true);
        if (attempt < retries) {
          const ra = Number(res.headers.get("retry-after"));
          await sleep(ra > 0 ? ra * 1000 : Math.min(30_000, 1500 * 2 ** attempt), o.signal);
          continue;
        }
      }
      throw new ProviderError(msg, res.status, false);
    } catch (e) {
      if (e instanceof ProviderError && !e.retryable) throw e;
      if (o.signal?.aborted) throw new ProviderError("Cancelled");
      lastErr = e instanceof ProviderError ? e : new ProviderError(`${o.who}: network error (${(e as Error).message})`, undefined, true);
      if (attempt < retries) await sleep(Math.min(30_000, 1500 * 2 ** attempt), o.signal);
    } finally {
      clearTimeout(timer);
      o.signal?.removeEventListener("abort", onAbort);
    }
  }
  throw lastErr instanceof Error ? lastErr : new ProviderError(`${o.who}: request failed`);
}

/**
 * Poll `check` until it returns a value. Backoff starts at `startMs` and grows to `maxMs`.
 * `check` returns undefined to keep waiting.
 */
export async function poll<T>(
  check: () => Promise<T | undefined>,
  o: { signal?: AbortSignal; startMs?: number; maxMs?: number; timeoutMs?: number; who: string },
): Promise<T> {
  const start = Date.now();
  let wait = o.startMs ?? 3000;
  // The task keeps running on the provider while we poll, so a dropped connection here must not
  // fail the job: keep waiting through retryable (network / 5xx) errors for up to 10 minutes.
  let failingSince: number | null = null;
  for (;;) {
    let r: T | undefined;
    try {
      r = await check();
      failingSince = null;
    } catch (e) {
      if (!(e instanceof ProviderError) || !e.retryable || o.signal?.aborted) throw e;
      failingSince ??= Date.now();
      if (Date.now() - failingSince > 10 * 60_000) throw e;
    }
    if (r !== undefined) return r;
    if (Date.now() - start > (o.timeoutMs ?? 45 * 60_000)) throw new ProviderError(`${o.who}: timed out waiting for the result`);
    await sleep(wait, o.signal);
    wait = Math.min(o.maxMs ?? 20_000, Math.round(wait * 1.5));
  }
}

const EXT_BY_TYPE: Record<string, string> = {
  "video/mp4": ".mp4",
  "video/quicktime": ".mov",
  "video/webm": ".webm",
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "audio/mpeg": ".mp3",
  "audio/mp3": ".mp3",
  "audio/wav": ".wav",
  "audio/x-wav": ".wav",
  "audio/mp4": ".m4a",
};
export const extFor = (contentType: string | null, fallback: string) => EXT_BY_TYPE[(contentType ?? "").split(";")[0].trim()] ?? fallback;

function uniqueName(dir: string, base: string, ext: string) {
  fs.mkdirSync(dir, { recursive: true });
  let p = path.join(dir, base + ext);
  for (let i = 2; fs.existsSync(p); i++) p = path.join(dir, `${base}-${i}${ext}`);
  return p;
}

/** Download a URL into outDir. Name = `${base}${ext}` (ext from URL or content-type). */
export async function download(url: string, outDir: string, base: string, o: { signal?: AbortSignal; who: string; headers?: Record<string, string>; fallbackExt?: string }) {
  const res = await request<Response>(url, { who: o.who, signal: o.signal, raw: true, headers: o.headers, timeoutMs: 600_000 });
  const urlExt = path.extname(new URL(url).pathname).toLowerCase();
  const ext = /^\.(mp4|mov|webm|png|jpe?g|webp|mp3|wav|m4a|aac)$/.test(urlExt) ? urlExt : extFor(res.headers.get("content-type"), o.fallbackExt ?? ".bin");
  const out = uniqueName(outDir, base, ext);
  if (!res.body) throw new ProviderError(`${o.who}: empty download`);
  await pipeline(Readable.fromWeb(res.body as import("node:stream/web").ReadableStream), fs.createWriteStream(out));
  return out;
}

/** Write bytes (base64 or Buffer) into outDir. */
export function writeBytes(data: string | Buffer, outDir: string, base: string, ext: string) {
  const out = uniqueName(outDir, base, ext);
  fs.writeFileSync(out, typeof data === "string" ? Buffer.from(data, "base64") : data);
  return out;
}

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
};
export const mimeFor = (file: string) => MIME_BY_EXT[path.extname(file).toLowerCase()] ?? "application/octet-stream";

/** Short random-ish base name for outputs. */
export const outBase = (prefix: string) => `${prefix}-${Date.now().toString(36)}`;
