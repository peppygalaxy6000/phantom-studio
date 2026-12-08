import { providers } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import { CAPABILITIES, type Capability, type ProviderKind } from "@/lib/types";
import { defaultCapabilities, KIND_LABEL } from "@/server/providers";

const KINDS: ProviderKind[] = ["kie", "fal", "google", "openai", "elevenlabs", "custom"];

export const GET = route(async () => ok(providers.list()));

export const POST = route(async (req: Request) => {
  const b = await body<{ kind?: ProviderKind; label?: string; apiKey?: string; baseUrl?: string | null; capabilities?: Capability[]; notes?: string | null }>(req);
  if (!b.kind || !KINDS.includes(b.kind)) return fail(`kind must be one of ${KINDS.join(", ")}`);
  if (!b.apiKey?.trim()) return fail("Paste the API key");
  const caps = (b.capabilities?.length ? b.capabilities : defaultCapabilities(b.kind)).filter((c) => CAPABILITIES.includes(c));
  if (b.kind === "custom" && !b.notes?.trim()) return fail("Say what this key is for, so the agent knows how to use it");
  const p = providers.create({
    kind: b.kind,
    label: b.label?.trim() || `My ${KIND_LABEL[b.kind]} key`,
    apiKey: b.apiKey.trim(),
    baseUrl: b.baseUrl?.trim() || null,
    capabilities: caps,
    notes: b.notes?.trim() || null,
  });
  return ok(p, 201);
});
