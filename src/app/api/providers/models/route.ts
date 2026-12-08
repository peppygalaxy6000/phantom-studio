import { ok, route } from "@/server/http";
import { defaultCapabilities, KIND_KEY_URL, KIND_LABEL, modelsFor } from "@/server/providers";
import type { ProviderKind } from "@/lib/types";

const KINDS: ProviderKind[] = ["kie", "fal", "google", "openai", "elevenlabs", "custom"];

/** GET ?kind=kie → models for that kind. Without kind → every kind with label, key URL, default capabilities, models. */
export const GET = route(async (req: Request) => {
  const kind = new URL(req.url).searchParams.get("kind") as ProviderKind | null;
  if (kind) return ok(modelsFor(kind));
  return ok(KINDS.map((k) => ({ kind: k, label: KIND_LABEL[k], keyUrl: KIND_KEY_URL[k], capabilities: defaultCapabilities(k), models: modelsFor(k) })));
});
