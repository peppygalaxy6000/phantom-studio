import { brain, brands, jobs } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";
import type { JobKind } from "@/lib/types";

const BRAIN_KINDS: JobKind[] = [
  "brain.fill_from_links",
  "brain.import_file",
  "brain.shopify_import",
  "brain.meta_performance",
  "brain.adlibrary",
  "brain.generate_angles",
  "brain.generate_hooks",
  "brain.ai_edit",
  "brain.learn",
];

function label(kind: JobKind, p: Record<string, unknown>): string {
  switch (kind) {
    case "brain.fill_from_links": {
      const n = Array.isArray(p.urls) ? p.urls.length : 0;
      return `Reading ${n} link${n === 1 ? "" : "s"} to fill your Brain`;
    }
    case "brain.import_file":
      return "Reading an imported file";
    case "brain.shopify_import":
      return `Importing products from ${String(p.storeUrl ?? "Shopify").replace(/^https?:\/\//, "")}`;
    case "brain.meta_performance":
      return "Pulling Meta ad performance";
    case "brain.adlibrary":
      return `Pulling competitor ads: ${String(p.query ?? "")}`;
    case "brain.generate_angles":
      return `Generating ${p.count ?? 5} angles`;
    case "brain.generate_hooks": {
      const a = typeof p.angleId === "string" ? brain.get(p.angleId) : null;
      return `Writing ${p.count ?? 8} hooks${a ? ` for "${a.title}"` : ""}`;
    }
    case "brain.ai_edit": {
      const it = typeof p.itemId === "string" ? brain.get(p.itemId) : null;
      return `Editing ${it ? `"${it.title}"` : "item"} with AI`;
    }
    case "brain.learn":
      return "Learning from results";
    default:
      return kind;
  }
}

export const POST = route(async (req: Request) => {
  const b = await body<{ kind?: JobKind; brandId?: string; payload?: Record<string, unknown> }>(req);
  if (!b.kind || !BRAIN_KINDS.includes(b.kind)) return fail("Unknown Brain job kind");
  if (!b.brandId || !brands.get(b.brandId)) return fail("Valid brandId is required");
  const payload = b.payload ?? {};
  // Light validation so jobs never start with empty input.
  if (b.kind === "brain.fill_from_links") {
    const urls = (Array.isArray(payload.urls) ? payload.urls : []).map(String).map((s) => s.trim()).filter(Boolean);
    if (!urls.length) return fail("Paste at least one link");
    payload.urls = urls.map((u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`));
  }
  if (b.kind === "brain.shopify_import" && !String(payload.storeUrl ?? "").trim()) return fail("Store URL is required");
  if (b.kind === "brain.adlibrary" && !String(payload.query ?? "").trim()) return fail("Competitor name or Ad Library URL is required");
  if (b.kind === "brain.generate_hooks" && !payload.angleId) return fail("Pick an angle first");
  if (b.kind === "brain.ai_edit" && (!payload.itemId || !String(payload.instruction ?? "").trim())) return fail("Say what to change");
  const job = jobs.enqueue(b.kind, { brandId: b.brandId, payload, label: label(b.kind, payload) });
  return ok(job, 201);
});
