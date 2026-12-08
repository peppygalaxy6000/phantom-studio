// Word-by-word captions rendered to transparent PNGs (resvg-wasm + bundled Inter ExtraBold, OFL),
// so they burn in with plain ffmpeg — no libass/freetype build needed.
// Style rules: short chunks (≤3 words), the spoken word highlighted, lower third, never over the centre
// (that's where the product sits), small TikTok-native size.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { repoRoot } from "../paths";

export type CaptionStyle = "tiktok" | "bold" | "minimal";
export type CaptionPos = "lower" | "center";
export interface Word {
  w: string;
  start: number;
  end: number;
}

// ─── chunking (pure) ──────────────────────────────────────────────────────────
export interface Chunk {
  words: Word[];
  start: number;
  end: number;
}
/** Group words into caption chunks: ≤maxWords, ≤maxSec long, break after sentence punctuation or long pauses. */
export function chunkWords(words: Word[], maxWords = 3, maxSec = 1.4): Chunk[] {
  const clean = words.map((w) => ({ ...w, w: w.w.trim() })).filter((w) => w.w && Number.isFinite(w.start));
  const chunks: Chunk[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) chunks.push({ words: cur, start: cur[0].start, end: cur[cur.length - 1].end });
    cur = [];
  };
  for (let i = 0; i < clean.length; i++) {
    const w = clean[i];
    const prev = cur[cur.length - 1];
    if (cur.length && (cur.length >= maxWords || w.end - cur[0].start > maxSec || (prev && w.start - prev.end > 0.6))) flush();
    cur.push(w);
    if (/[.!?…]$/.test(w.w)) flush();
  }
  flush();
  // Hold each chunk until the next starts (no flicker), but never longer than 0.8 s past its last word.
  for (let i = 0; i < chunks.length; i++) {
    const next = chunks[i + 1];
    chunks[i].end = next ? Math.min(next.start, chunks[i].end + 0.8) : chunks[i].end + 0.5;
  }
  return chunks;
}

/** One frame per (chunk, active word): the time ranges the overlay shows. Gaps are blank. */
export interface CaptionFrame {
  start: number;
  end: number;
  words: string[];
  active: number; // index of the highlighted word, -1 = none
}
export function captionFrames(words: Word[], style: CaptionStyle): CaptionFrame[] {
  const frames: CaptionFrame[] = [];
  for (const c of chunkWords(words, style === "bold" ? 2 : 3)) {
    const text = c.words.map((w) => w.w);
    if (style === "minimal") {
      frames.push({ start: c.start, end: c.end, words: text, active: -1 });
      continue;
    }
    c.words.forEach((w, i) => {
      const end = i < c.words.length - 1 ? c.words[i + 1].start : c.end;
      if (end > w.start) frames.push({ start: w.start, end, words: text, active: i });
    });
  }
  return frames;
}

// ─── rendering ────────────────────────────────────────────────────────────────
let wasmReady: Promise<typeof import("@resvg/resvg-wasm")> | null = null;
function resvg() {
  if (!wasmReady) {
    wasmReady = (async () => {
      const req = createRequire(path.join(repoRoot(), "package.json"));
      const mod = (await import("@resvg/resvg-wasm")) as typeof import("@resvg/resvg-wasm");
      const wasm = fs.readFileSync(req.resolve("@resvg/resvg-wasm/index_bg.wasm"));
      try {
        await mod.initWasm(wasm);
      } catch (e) {
        if (!/already/i.test((e as Error).message)) throw e;
      }
      return mod;
    })();
  }
  return wasmReady;
}
let fontBufs: Uint8Array[] | null = null;
function fonts() {
  if (!fontBufs) {
    const dir = path.join(repoRoot(), "assets", "fonts");
    fontBufs = ["Inter-ExtraBold-latin.ttf", "Inter-ExtraBold-latin-ext.ttf"].map((f) => new Uint8Array(fs.readFileSync(path.join(dir, f))));
  }
  return fontBufs;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** SVG for one caption frame across the full video width. Exported for tests. */
export function captionSvg(f: CaptionFrame, width: number, height: number, style: CaptionStyle, pos: CaptionPos): { svg: string; bandH: number; y: number } {
  const size = Math.round(width * (style === "bold" ? 0.068 : style === "minimal" ? 0.046 : 0.054));
  const lineH = Math.round(size * 1.25);
  const words = style === "bold" ? f.words.map((w) => w.toUpperCase()) : f.words;
  // Wrap to two lines if wider than ~82% of the frame (rough width: 0.58em per char for Inter ExtraBold).
  const maxW = width * 0.82;
  const lines: { text: string; idx: number }[][] = [[]];
  let lw = 0;
  words.forEach((w, i) => {
    const ww = (w.length + 1) * size * 0.58;
    if (lw + ww > maxW && lines[lines.length - 1].length) (lines.push([]), (lw = 0));
    lines[lines.length - 1].push({ text: w, idx: i });
    lw += ww;
  });
  const bandH = lineH * lines.length + Math.round(size * 0.8);
  const stroke = Math.max(2, Math.round(size * 0.14));
  const active = style === "minimal" ? "#FFFFFF" : "#FFE14D";
  const tspans = lines
    .map((line, li) => {
      const spans = line
        .map((w, k) => `<tspan fill="${w.idx === f.active ? active : "#FFFFFF"}">${esc(w.text)}${k < line.length - 1 ? " " : ""}</tspan>`)
        .join("");
      return `<text x="${width / 2}" y="${Math.round(size * 0.4) + lineH * (li + 1) - Math.round(size * 0.25)}" text-anchor="middle">${spans}</text>`;
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${bandH}" viewBox="0 0 ${width} ${bandH}">
<g font-family="Inter" font-weight="800" font-size="${size}" stroke="#000000" stroke-width="${stroke}" stroke-linejoin="round" paint-order="stroke">${tspans}</g></svg>`;
  // Lower third: band bottom sits ~19% above the frame bottom (clear of platform UI), never in the centre.
  const y = pos === "center" ? Math.round(height * 0.62) : Math.round(height * 0.81 - bandH);
  return { svg, bandH, y };
}

/**
 * Render all caption frames into `dir` and write an ffconcat list that plays them on a transparent canvas.
 * Returns the list path and the overlay y position.
 */
export async function renderCaptionTrack(
  words: Word[],
  o: { width: number; height: number; style: CaptionStyle; position: CaptionPos; duration: number; dir: string },
): Promise<{ list: string; y: number; count: number } | null> {
  const frames = captionFrames(words, o.style).filter((f) => f.start < o.duration);
  if (!frames.length) return null;
  const mod = await resvg();
  fs.mkdirSync(o.dir, { recursive: true });
  let bandH = 0;
  let y = 0;
  const entries: { file: string; dur: number }[] = [];
  const render = (svg: string, name: string) => {
    const png = new mod.Resvg(svg, { font: { fontBuffers: fonts(), loadSystemFonts: false, defaultFontFamily: "Inter" } }).render().asPng();
    const p = path.join(o.dir, name);
    fs.writeFileSync(p, png);
    return name;
  };
  // Measure the tallest band first so every PNG (incl. blanks) has the same size.
  for (const f of frames) bandH = Math.max(bandH, captionSvg(f, o.width, o.height, o.style, o.position).bandH);
  const blank = render(`<svg xmlns="http://www.w3.org/2000/svg" width="${o.width}" height="${bandH}"/>`, "blank.png");
  let t = 0;
  frames.forEach((f, i) => {
    const r = captionSvg(f, o.width, o.height, o.style, o.position);
    y = o.position === "center" ? r.y : Math.round(o.height * 0.81 - bandH);
    const padded = r.svg.replace(`height="${r.bandH}" viewBox="0 0 ${o.width} ${r.bandH}"`, `height="${bandH}" viewBox="0 0 ${o.width} ${bandH}"`);
    const start = Math.max(f.start, t);
    if (start - t > 0.001) entries.push({ file: blank, dur: start - t });
    const end = Math.min(f.end, o.duration);
    if (end - start > 0.001) entries.push({ file: render(padded, `c${String(i).padStart(4, "0")}.png`), dur: end - start });
    t = Math.max(t, end);
  });
  if (o.duration - t > 0.001) entries.push({ file: blank, dur: o.duration - t });
  // ffconcat: the last file must be repeated without a duration for it to be honoured.
  const lines = ["ffconcat version 1.0", ...entries.flatMap((e) => [`file '${e.file}'`, `duration ${e.dur.toFixed(3)}`]), `file '${entries[entries.length - 1].file}'`];
  const list = path.join(o.dir, "captions.ffconcat");
  fs.writeFileSync(list, lines.join("\n") + "\n");
  return { list, y, count: frames.length };
}
