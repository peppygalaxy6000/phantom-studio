// POST /api/integrations/{meta|shopify}/test { brandId, config? } → { ok, message }
// Tests the unsaved form values when `config` is given (masked tokens fall back to the saved ones), else the saved config.
import { integrations } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import { MASK, testMeta, testShopify } from "@/server/integrationsCheck";

export const POST = route(async (req: Request, { params }: { params: Promise<{ kind: string }> }) => {
  const kind = (await params).kind;
  if (kind !== "meta" && kind !== "shopify") return fail("Unknown integration", 404);
  const b = await body<{ brandId?: string; config?: Record<string, string> }>(req).catch(() => ({}) as { brandId?: string; config?: Record<string, string> });
  const saved = b.brandId ? (integrations.get<Record<string, string>>(kind, b.brandId) ?? {}) : {};
  const cfg: Record<string, string> = { ...saved };
  for (const [k, v] of Object.entries(b.config ?? {})) {
    if (typeof v !== "string") continue;
    if (v.includes(MASK)) continue; // keep saved secret
    cfg[k] = v.trim();
  }
  return ok(kind === "meta" ? await testMeta(cfg) : await testShopify(cfg));
});
