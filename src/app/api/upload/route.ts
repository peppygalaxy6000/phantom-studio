// POST multipart: file (1..n), brandId, folder?, kind?, category? ("product" → Products folder + tag)
import { brands, jobs } from "@/server/repo";
import { ok, fail, route } from "@/server/http";
import { saveToLibrary } from "./_import";
import type { AssetKind } from "@/lib/types";

export const POST = route(async (req: Request) => {
  const form = await req.formData();
  const brand = brands.get(String(form.get("brandId") ?? ""));
  if (!brand) return fail("Pick a brand first", 400);
  const files = form.getAll("file").filter((f): f is File => typeof f !== "string");
  if (!files.length) return fail("No file uploaded");
  const category = String(form.get("category") ?? "");
  let folder = String(form.get("folder") ?? "").replace(/^\/+|\/+$/g, "");
  const kind = (String(form.get("kind") ?? "") || undefined) as AssetKind | undefined;
  const tags: string[] = [];
  if (category === "product") {
    folder = folder || "Products";
    tags.push("product");
  }
  if (category === "broll") folder = folder || "B-roll";
  const created = [];
  for (const f of files) {
    const a = await saveToLibrary(brand, Buffer.from(await f.arrayBuffer()), f.name, {
      mime: f.type,
      folder,
      kind,
      tags,
      source: category === "broll" ? "broll" : "upload",
    });
    jobs.enqueue("library.tag", { brandId: brand.id, payload: { assetId: a.id }, label: `Tagging ${a.name}` });
    created.push(a);
  }
  return ok(created, 201);
});
