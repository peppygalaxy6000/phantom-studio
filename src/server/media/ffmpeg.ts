// ffmpeg / ffprobe via child_process. Override binaries with FFMPEG_PATH / FFPROBE_PATH.
import { spawn } from "node:child_process";

export const FFMPEG = () => process.env.FFMPEG_PATH || "ffmpeg";
export const FFPROBE = () => process.env.FFPROBE_PATH || "ffprobe";

export class MediaError extends Error {}

/** Run a binary; resolves stdout, rejects with the tail of stderr. `onLine` gets stderr lines (ffmpeg progress). */
export function run(bin: string, args: string[], o: { cwd?: string; onLine?: (l: string) => void; signal?: AbortSignal } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(bin, args, { cwd: o.cwd, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    } catch (e) {
      return reject(new MediaError(`Couldn't start ${bin}: ${(e as Error).message}`));
    }
    let out = "";
    let err = "";
    const kill = () => child.kill("SIGKILL");
    o.signal?.addEventListener("abort", kill, { once: true });
    child.stdout.on("data", (d: Buffer) => (out += d.toString()));
    child.stderr.on("data", (d: Buffer) => {
      const s = d.toString();
      err = (err + s).slice(-8000);
      if (o.onLine) for (const l of s.split(/\r|\n/)) if (l.trim()) o.onLine(l.trim());
    });
    child.on("error", (e: NodeJS.ErrnoException) =>
      reject(new MediaError(e.code === "ENOENT" ? `${bin} isn't installed. Install ffmpeg (https://ffmpeg.org/download.html, or "brew install ffmpeg" on a Mac).` : e.message)),
    );
    child.on("close", (code: number | null) => {
      o.signal?.removeEventListener("abort", kill);
      if (o.signal?.aborted) return reject(new MediaError("Cancelled"));
      if (code === 0) resolve(out);
      else reject(new MediaError(`${bin} failed: ${err.split("\n").filter(Boolean).slice(-6).join(" | ")}`));
    });
  });
}

export const ffmpeg = (args: string[], o?: Parameters<typeof run>[2]) => run(FFMPEG(), ["-hide_banner", "-y", ...args], o);
export const ffprobe = (args: string[]) => run(FFPROBE(), ["-v", "error", ...args]);
