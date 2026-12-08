import type { Job } from "@/lib/types";

export interface HandlerCtx {
  job: Job;
  signal: AbortSignal;
  log: (line: string) => void;
  progress: (p: number, label?: string) => void;
  /** Run the user's agent CLI on a markdown task in this job's workdir. */
  agent: (task: string, opts?: { sub?: string; timeoutMs?: number; addDirs?: string[] }) => Promise<{ finalText: string; dir: string }>;
}
export type Handler = (h: HandlerCtx) => Promise<void>;
