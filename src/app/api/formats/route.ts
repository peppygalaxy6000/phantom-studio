import { assets, getSettings, jobs } from "@/server/repo";
import { fail, ok, route } from "@/server/http";
import { installFormatFiles, listFormats } from "@/server/formats";

export const GET = route(async () => ok(listFormats()));

/**
 * Add a format.
 * - multipart/form-data with files (SKILL.md + optional references/*.md, or a single .md) → installed right away.
 * - JSON { description, assetIds? } → the agent writes the skill (job format.create).
 */
export const POST = route(async (req: Request) => {
  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    const files: Record<string, string> = {};
    let description = String(form.get("description") ?? "");
    for (const [, v] of form.entries()) {
      if (typeof v === "string") continue;
      const name = (v as File).name;
      const text = await (v as File).text();
      const rel = (form.get(`path:${name}`) as string) || name;
      if (/(^|\/)SKILL\.md$/i.test(rel)) files["SKILL.md"] = text;
      else if (/\.(md|txt)$/i.test(rel)) files[rel.includes("/") ? rel.replace(/^[^/]+\//, "") : `references/${rel}`] = text;
    }
    if (files["SKILL.md"]) {
      try {
        return ok(installFormatFiles(files), 201);
      } catch (e) {
        return fail(`That SKILL.md isn't a valid format: ${(e as Error).message}`);
      }
    }
    // No SKILL.md: let the agent build one from the uploaded text.
    description = [description, ...Object.entries(files).map(([k, v]) => `--- ${k} ---\n${v.slice(0, 20000)}`)].filter(Boolean).join("\n\n");
    if (!description.trim()) return fail("Upload a SKILL.md, or describe the format.");
    if (!getSettings().agentCli) return fail("Pick an agent in Settings first: the agent writes the format from your description.", 409);
    const j = jobs.enqueue("format.create", { brandId: getSettings().activeBrandId, payload: { description, assetIds: [] }, label: "Writing new format" });
    return ok({ job: j }, 202);
  }
  const b = (await req.json().catch(() => ({}))) as { description?: string; assetIds?: string[] };
  const assetIds = (b.assetIds ?? []).filter((id) => assets.get(id));
  if (!b.description?.trim() && !assetIds.length) return fail("Describe the format, or upload a skill file / example videos.");
  if (!getSettings().agentCli) return fail("Pick an agent in Settings first: the agent writes the format from your description.", 409);
  const j = jobs.enqueue("format.create", { brandId: getSettings().activeBrandId, payload: { description: b.description ?? "", assetIds }, label: "Writing new format" });
  return ok({ job: j }, 202);
});
