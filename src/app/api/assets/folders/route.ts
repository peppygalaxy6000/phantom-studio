// POST { brandId, op: "create"|"rename"|"delete", folder, to? }  — manual Library folders
import { brands, libraryFolders } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";

const clean = (s: unknown) =>
  String(s ?? "")
    .split("/")
    .map((p) => p.trim())
    .filter(Boolean)
    .join("/");

export const POST = route(async (req: Request) => {
  const b = await body<{ brandId?: string; op?: string; folder?: string; to?: string }>(req);
  const brand = brands.get(b.brandId ?? "");
  if (!brand) return fail("Pick a brand first");
  const folder = clean(b.folder);
  if (!folder) return fail("Folder name is required");
  if (b.op === "create") libraryFolders.save(brand.id, [...libraryFolders.list(brand.id), folder]);
  else if (b.op === "rename") {
    const to = clean(b.to);
    if (!to) return fail("New name is required");
    libraryFolders.rename(brand.id, folder, to);
  } else if (b.op === "delete") libraryFolders.remove(brand.id, folder);
  else return fail("Unknown op");
  return ok({ ok: true });
});
