// Custom providers: an adapter module the agent writes for any API the user brings.
// File: $PHANTOM_HOME/adapters/<providerId>.mjs  (written by the `provider.adapter` job)
// It must export:
//   export async function generate(req, { apiKey, baseUrl, outDir, log, signal }) → { files: string[], usd?: number|null, credits?: number|null }
//   export async function test({ apiKey, baseUrl }) → { ok: boolean, message: string }        (optional)
//   export const models = [{ capability, model, label, default? }]                         (optional)
// `req` is the GenRequest from docs/ARCHITECTURE.md (images are absolute local paths).
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { phantomHome } from "../paths";
import type { GenRequest, ModelSpec } from "./types";
import { ProviderError } from "./types";

export interface CustomModule {
  generate: (req: GenRequest, o: { apiKey: string; baseUrl: string | null; outDir: string; log: (s: string) => void; signal?: AbortSignal; model?: string }) => Promise<{ files: string[]; usd?: number | null; credits?: number | null }>;
  test?: (o: { apiKey: string; baseUrl: string | null }) => Promise<{ ok: boolean; message: string }>;
  models?: ModelSpec[];
}

export const adapterPath = (providerId: string) => path.join(phantomHome(), "adapters", `${providerId}.mjs`);

export async function loadCustom(providerId: string): Promise<CustomModule> {
  const p = adapterPath(providerId);
  if (!fs.existsSync(p)) {
    throw new ProviderError(
      'This custom provider has no adapter yet. Open Settings → Providers and click "Write adapter with AI": the agent reads the provider\'s docs and writes one.',
    );
  }
  // Cache-bust on file change so a rewritten adapter is picked up without a restart.
  const url = pathToFileURL(p).href + `?v=${fs.statSync(p).mtimeMs}`;
  const mod = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)) as Partial<CustomModule> & { default?: Partial<CustomModule> };
  const m = { ...(mod.default ?? {}), ...mod } as Partial<CustomModule>;
  if (typeof m.generate !== "function") throw new ProviderError(`The adapter at ${p} doesn't export a generate() function.`);
  return m as CustomModule;
}
