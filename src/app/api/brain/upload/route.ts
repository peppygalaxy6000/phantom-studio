// Images used by the Brain itself: logo, product photos. No agent job.
import { assets } from "@/server/repo";
import { ok, fail, route } from "@/server/http";
import { saveUpload } from "../_lib/save";

export const GET = route(async (req: Request) => {
  const brandId = new URL(req.url).searchParams.get("brandId");
  if (!brandId) return fail("brandId is required");
  return ok(assets.list(brandId, { kind: "image" }));
});

export const POST = route(async (req: Request) => {
  const form = await req.formData();
  const brandId = String(form.get("brandId") ?? "");
  const folder = String(form.get("folder") ?? "Brand");
  const files = form.getAll("files").filter((f): f is File => typeof f !== "string");
  if (!brandId) return fail("brandId is required");
  if (!files.length) return fail("No files received");
  const out = [];
  for (const f of files) {
    if (!(f.type || "").startsWith("image/") && !/\.(png|jpe?g|webp|gif|svg)$/i.test(f.name)) return fail(`${f.name} isn't an image`);
    out.push(await saveUpload(brandId, f, folder));
  }
  return ok(out, 201);
});
