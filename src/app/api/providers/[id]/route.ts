import fs from "node:fs";
import { providers } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import { CAPABILITIES, type Capability, type ProviderKind } from "@/lib/types";
import { adapterPath } from "@/server/providers/custom";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route(async (_req: Request, { params }: Ctx) => {
  const p = providers.get((await params).id);
  return p ? ok({ ...p, hasAdapter: p.kind === "custom" ? fs.existsSync(adapterPath(p.id)) : true }) : fail("Provider not found", 404);
});

export const PATCH = route(async (req: Request, { params }: Ctx) => {
  const id = (await params).id;
  const b = await body<{ kind?: ProviderKind; label?: string; apiKey?: string; baseUrl?: string | null; capabilities?: Capability[]; notes?: string | null }>(req);
  const patch: Parameters<typeof providers.update>[1] = {};
  if (b.kind) patch.kind = b.kind;
  if (b.label !== undefined) patch.label = b.label.trim() || "API key";
  // A masked or empty key means "keep the saved one".
  if (b.apiKey && !b.apiKey.includes("••••") && b.apiKey.trim()) patch.apiKey = b.apiKey.trim();
  if (b.baseUrl !== undefined) patch.baseUrl = b.baseUrl?.trim() || null;
  if (b.capabilities) patch.capabilities = b.capabilities.filter((c) => CAPABILITIES.includes(c));
  if (b.notes !== undefined) patch.notes = b.notes?.trim() || null;
  const p = providers.update(id, patch);
  return p ? ok(p) : fail("Provider not found", 404);
});

export const DELETE = route(async (_req: Request, { params }: Ctx) => {
  const id = (await params).id;
  if (!providers.get(id)) return fail("Provider not found", 404);
  providers.remove(id);
  fs.rmSync(adapterPath(id), { force: true });
  return ok({ ok: true });
});
