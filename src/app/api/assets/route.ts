// GET /api/assets?brandId&kind&source&folder&q&filter  — filter is the Library tab
import { assets, libraryFolders } from "@/server/repo";
import { ok, fail, route } from "@/server/http";
import type { Asset } from "@/lib/types";
import { matchesFilter, type LibraryFilter } from "@/components/library/filter";

export const GET = route(async (req: Request) => {
  const u = new URL(req.url).searchParams;
  const brandId = u.get("brandId");
  if (!brandId) return fail("brandId is required");
  const folder = u.get("folder");
  let list = assets.list(brandId, {
    kind: (u.get("kind") || undefined) as Asset["kind"] | undefined,
    source: (u.get("source") || undefined) as Asset["source"] | undefined,
    folder: folder === null ? undefined : folder,
    q: u.get("q") || undefined,
  });
  const filter = (u.get("filter") || "all") as LibraryFilter;
  list = list.filter((a) => matchesFilter(a, filter));
  // Root folder view: "" means "everything" unless exact=1.
  if (folder !== null && u.get("exact") === "1") list = list.filter((a) => a.folder === folder);
  const folders = Array.from(new Set([...assets.folders(brandId), ...libraryFolders.list(brandId)]))
    .flatMap((f) => f.split("/").map((_, i, parts) => parts.slice(0, i + 1).join("/")))
    .filter((f, i, arr) => arr.indexOf(f) === i)
    .sort((a, b) => a.localeCompare(b));
  return ok({ assets: list, folders });
});
