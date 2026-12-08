// GET → { installed, version } for ffmpeg (and ffprobe).
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { ok, route } from "@/server/http";

const pexec = promisify(execFile);

export const GET = route(async () => {
  try {
    const { stdout } = await pexec("ffmpeg", ["-version"], { timeout: 8000 });
    await pexec("ffprobe", ["-version"], { timeout: 8000 });
    const version = /ffmpeg version (\S+)/.exec(stdout)?.[1] ?? null;
    return ok({ installed: true, version });
  } catch {
    return ok({ installed: false, version: null });
  }
});
