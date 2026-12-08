// POST { brandId, url, folder? } → library.import_url job (agent/worker downloads it: direct files, IG, TikTok, YouTube…)
import { brands, jobs } from "@/server/repo";
import { ok, fail, route, body } from "@/server/http";

export const POST = route(async (req: Request) => {
  const b = await body<{ brandId?: string; url?: string; folder?: string }>(req);
  const brand = brands.get(b.brandId ?? "");
  if (!brand) return fail("Pick a brand first");
  let url: URL;
  try {
    url = new URL(String(b.url ?? "").trim());
    if (!/^https?:$/.test(url.protocol)) throw new Error();
  } catch {
    return fail("That doesn't look like a link (it should start with https://)");
  }
  const job = jobs.enqueue("library.import_url", {
    brandId: brand.id,
    payload: { url: url.toString(), folder: b.folder ?? "" },
    label: `Importing ${url.hostname}`,
  });
  return ok(job, 202);
});
