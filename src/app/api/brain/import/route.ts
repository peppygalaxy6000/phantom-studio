// Upload files that the agent reads into the Brain (PDFs, CSVs, docs, images, briefs).
import { jobs } from "@/server/repo";
import { ok, fail, route } from "@/server/http";
import { saveUpload } from "../_lib/save";

export const POST = route(async (req: Request) => {
  const form = await req.formData();
  const brandId = String(form.get("brandId") ?? "");
  const files = form.getAll("files").filter((f): f is File => typeof f !== "string");
  if (!brandId) return fail("brandId is required");
  if (!files.length) return fail("No files received");
  const out = [];
  for (const f of files) {
    const asset = await saveUpload(brandId, f, "Brain imports");
    const job = jobs.enqueue("brain.import_file", { brandId, payload: { assetId: asset.id }, label: `Reading ${asset.name}` });
    out.push({ asset, job });
  }
  return ok(out, 201);
});
