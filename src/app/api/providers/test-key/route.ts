import { ok, fail, route, body } from "@/server/http";
import { testKey } from "@/server/providers";
import type { ProviderKind } from "@/lib/types";

/** Test a key before saving it (setup wizard). Body: { kind, apiKey, baseUrl? } */
export const POST = route(async (req: Request) => {
  const b = await body<{ kind?: ProviderKind; apiKey?: string; baseUrl?: string | null }>(req);
  if (!b.kind || !b.apiKey?.trim()) return fail("kind and apiKey are required");
  return ok(await testKey(b.kind, b.apiKey.trim(), b.baseUrl ?? null));
});
