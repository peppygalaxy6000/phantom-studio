import fs from "node:fs";
import path from "node:path";

const MIME: Record<string, string> = {
  ".mp4": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".m4v": "video/mp4",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif", ".svg": "image/svg+xml",
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".m4a": "audio/mp4", ".aac": "audio/aac",
  ".pdf": "application/pdf", ".json": "application/json", ".txt": "text/plain; charset=utf-8", ".md": "text/markdown; charset=utf-8",
  ".srt": "text/plain; charset=utf-8", ".csv": "text/csv; charset=utf-8",
};
export const mimeOf = (p: string) => MIME[path.extname(p).toLowerCase()] ?? "application/octet-stream";

/** Stream a file with HTTP Range support (needed for <video> seeking). */
export function serveFile(abs: string, req: Request, download = false): Response {
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return new Response("Not found", { status: 404 });
  const size = fs.statSync(abs).size;
  const type = mimeOf(abs);
  const headers: Record<string, string> = { "content-type": type, "accept-ranges": "bytes", "cache-control": "private, max-age=60" };
  if (download) headers["content-disposition"] = `attachment; filename="${path.basename(abs).replace(/"/g, "")}"`;
  const range = req.headers.get("range");
  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range);
    const start = m?.[1] ? parseInt(m[1]) : 0;
    const end = m?.[2] ? Math.min(parseInt(m[2]), size - 1) : size - 1;
    if (start >= size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    const stream = fs.createReadStream(abs, { start, end });
    return new Response(stream as unknown as ReadableStream, {
      status: 206,
      headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    });
  }
  return new Response(fs.createReadStream(abs) as unknown as ReadableStream, { headers: { ...headers, "content-length": String(size) } });
}
