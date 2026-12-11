// Import a brand from one JSON file into a Phantom Studio home: brand, Brain, competitors + their ads,
// and ads for the Tree map (ideas and live ads). Safe to re-run: items are matched and updated, not duplicated.
//
//   npx tsx scripts/seed-from-json.ts <seed.json> [--home <dir>] [--replace] [--activate]
//
//   --home      PHANTOM_HOME to write into (default: $PHANTOM_HOME or ~/PhantomStudio)
//   --replace   delete the brand (same name) and everything it owns first, then import fresh
//   --activate  make this the active brand and mark setup done (for demo homes)
//
// Media paths in the JSON are relative to the JSON file. See examples/halo-sleep/seed.json for the shape.
import fs from "node:fs";
import path from "node:path";

interface SeedAd {
  id: string;
  libraryUrl?: string | null;
  startDate?: string | null;
  daysRunning?: number | null;
  format?: string;
  hook?: string;
  copy?: string;
  platforms?: string[];
  screenshot?: string | null;
  video?: string | null;
  notes?: string;
}
interface Seed {
  brand: { name: string; url?: string; tagline?: string; colors?: string[]; fonts?: string[]; logo?: string | null; language?: string };
  brain?: { section: string; title: string; body?: string; data?: Record<string, unknown> }[];
  competitors?: { name: string; country?: string; url?: string; adLibraryUrl?: string; summary?: string; notes?: string[]; ads?: SeedAd[] }[];
  ownAds?: (SeedAd & { name: string; source?: "meta_live" | "phantom_demo"; product?: string | null; angle?: string | null; status?: string })[];
  concepts?: {
    id: string;
    product?: string;
    angle?: string;
    format?: string;
    title: string;
    hook_en?: string;
    hook_pl?: string;
    hook?: string;
    outline?: string;
    script_en?: string;
    script_pl?: string;
    script?: string;
    status?: string;
    reference?: { brand?: string; url?: string; screenshot?: string | null; why?: string } | null;
  }[];
}

const LANGS: Record<string, string> = { pl: "Polish", fr: "French", de: "German", es: "Spanish", it: "Italian", pt: "Portuguese", nl: "Dutch" };

function args() {
  const a = process.argv.slice(2);
  const flags = new Set(a.filter((x) => x.startsWith("--") && x !== "--home"));
  const hi = a.indexOf("--home");
  const home = hi >= 0 ? a[hi + 1] : undefined;
  const file = a.find((x, i) => !x.startsWith("--") && a[i - 1] !== "--home");
  if (!file) {
    console.error("usage: tsx scripts/seed-from-json.ts <seed.json> [--home <dir>] [--replace] [--activate]");
    process.exit(1);
  }
  return { file: path.resolve(file), home: home ? path.resolve(home) : undefined, replace: flags.has("--replace"), activate: flags.has("--activate") };
}

async function main() {
  const opt = args();
  if (opt.home) process.env.PHANTOM_HOME = opt.home;
  // Imported after PHANTOM_HOME is set: the DB opens on first use.
  const repo = await import("../src/server/repo");
  const { importFile } = await import("../src/server/media");
  const { brandDir, relPath, phantomHome } = await import("../src/server/paths");
  const { brands, brain, assets, ads, competitorAds, setSettings } = repo;

  const seed = JSON.parse(fs.readFileSync(opt.file, "utf8")) as Seed;
  const base = path.dirname(opt.file);
  const abs = (rel: string) => path.resolve(base, rel);
  const exists = (rel?: string | null): rel is string => !!rel && fs.existsSync(abs(rel));
  const warn = (s: string) => console.warn(`  ! ${s}`);

  // ── brand ──
  let brand = brands.list().find((b) => b.name.toLowerCase() === seed.brand.name.toLowerCase()) ?? null;
  if (brand && opt.replace) {
    brands.remove(brand.id);
    fs.rmSync(path.join(phantomHome(), "brands", brand.slug), { recursive: true, force: true });
    brand = null;
  }
  if (!brand) brand = brands.create(seed.brand.name, seed.brand.url ?? null);
  brand = brands.update(brand.id, { website: seed.brand.url ?? brand.website, colors: seed.brand.colors ?? brand.colors, fonts: seed.brand.fonts ?? brand.fonts })!;
  console.log(`Brand: ${brand.name} (${brand.id}) → ${phantomHome()}`);

  // ── media: Library assets, matched by their seed path so re-runs reuse them ──
  const existing = new Map(assets.list(brand.id).filter((a) => a.sourceUrl?.startsWith("seed:")).map((a) => [a.sourceUrl!, a]));
  const asset = async (rel: string | null | undefined, o: { folder: string; source: "upload" | "meta" | "final" | "adlibrary"; name?: string }) => {
    if (!rel) return null;
    if (!exists(rel)) return (warn(`missing media ${rel}`), null);
    const key = `seed:${rel}`;
    const size = fs.statSync(abs(rel)).size;
    const cur = existing.get(key);
    if (cur && cur.bytes === size) {
      if (cur.folder !== o.folder || (o.name && cur.name !== o.name)) assets.update(cur.id, { folder: o.folder, name: o.name ?? cur.name, source: o.source });
      return cur.id;
    }
    if (cur) assets.remove(cur.id);
    const a = await importFile(brand!, abs(rel), { folder: o.folder, source: o.source, name: o.name, sourceUrl: key });
    existing.set(key, a);
    return a.id;
  };
  /** Media that isn't a Library asset (someone else's ads): copied under the brand folder, path relative to PHANTOM_HOME. */
  const copyMedia = (rel: string | null | undefined, sub: string) => {
    if (!rel) return null;
    if (!exists(rel)) return (warn(`missing media ${rel}`), null);
    const dest = path.join(brandDir(brand!.slug, sub), path.basename(rel));
    if (!fs.existsSync(dest) || fs.statSync(dest).size !== fs.statSync(abs(rel)).size) fs.copyFileSync(abs(rel), dest);
    return relPath(dest);
  };

  if (seed.brand.logo) {
    const id = await asset(seed.brand.logo, { folder: "Brand", source: "upload", name: `${brand.name} logo` });
    if (id) brand = brands.update(brand.id, { logoAssetId: id })!;
  }

  // ── Brain ──
  const upsertBrain = (section: string, title: string, body: string, data: Record<string, unknown>) => {
    const cur = brain.list(brand!.id, section as never).find((i) => i.title.trim().toLowerCase() === title.trim().toLowerCase());
    return cur
      ? brain.update(cur.id, { body, data: { ...cur.data, ...data }, source: "import" })!
      : brain.create({ brandId: brand!.id, section: section as never, title: title.trim(), body, data, source: "import" });
  };
  if (seed.brand.tagline) {
    upsertBrain("branding", "Tagline", seed.brand.tagline, {});
  }
  for (const it of seed.brain ?? []) {
    const data = { ...(it.data ?? {}) };
    if (it.section === "product" && Array.isArray(data.images)) {
      const ids: string[] = [];
      for (const img of data.images as string[]) {
        const id = await asset(img, { folder: "Products", source: "upload", name: `${it.title}${ids.length ? ` ${ids.length + 1}` : ""}` });
        if (id) ids.push(id);
      }
      delete data.images;
      data.imageAssetIds = ids;
    }
    upsertBrain(it.section, it.title, it.body ?? "", data);
  }
  const all = () => brain.list(brand!.id);
  const find = (section: string, title?: string | null) =>
    title ? (all().find((i) => i.section === section && i.title.trim().toLowerCase() === title.trim().toLowerCase()) ?? null) : null;
  // Angles point at their product when there is exactly one, or when data.product names it.
  const products = all().filter((i) => i.section === "product");
  for (const ang of all().filter((i) => i.section === "angle")) {
    const named = find("product", (ang.data as { product?: string }).product);
    const pid = named?.id ?? (products.length === 1 ? products[0].id : undefined);
    if (pid && (ang.data as { productId?: string }).productId !== pid) brain.update(ang.id, { data: { ...ang.data, productId: pid } });
  }
  console.log(`Brain: ${all().length} items`);

  // ── Competitors ──
  let nComp = 0;
  for (const c of seed.competitors ?? []) {
    const item = upsertBrain("competitor", c.name, c.summary ?? "", { url: c.url, adLibraryUrl: c.adLibraryUrl, country: c.country, notes: c.notes ?? [] });
    for (const old of competitorAds.list(brand.id, item.id)) competitorAds.remove(old.id);
    for (const ad of c.ads ?? []) {
      competitorAds.upsert({
        brandId: brand.id,
        competitorId: item.id,
        libraryUrl: ad.libraryUrl ?? null,
        startDate: ad.startDate ?? null,
        daysRunning: ad.daysRunning ?? null,
        active: true,
        format: ad.format ?? "",
        hook: ad.hook ?? "",
        copy: ad.copy ?? "",
        platforms: ad.platforms ?? [],
        screenshotPath: copyMedia(ad.screenshot, "competitors"),
        videoPath: copyMedia(ad.video, "competitors"),
        notes: ad.notes ?? "",
      });
      nComp++;
    }
  }
  console.log(`Competitors: ${(seed.competitors ?? []).length}, ${nComp} ads`);

  // ── Ads for the Tree map: seeded ads are replaced on every run (matched by data.seedId) ──
  for (const a of ads.list(brand.id)) if ((a.data as { seedId?: string }).seedId) ads.remove(a.id);
  const language = LANGS[seed.brand.language ?? ""] ?? seed.brand.language;
  for (const o of seed.ownAds ?? []) {
    const live = o.source !== "phantom_demo";
    const media = o.video ?? o.screenshot;
    const assetId = await asset(media, { folder: live ? "Live on Meta" : "Made with Phantom", source: live ? "meta" : "final", name: o.name });
    ads.create({
      brandId: brand.id,
      title: o.name,
      productId: find("product", o.product)?.id ?? null,
      angleId: find("angle", o.angle)?.id ?? null,
      status: (o.status as never) ?? (live ? "live" : "ready"),
      source: live ? "meta" : "phantom",
      format: o.format ?? "",
      hook: o.hook ?? "",
      script: o.copy ?? "",
      assetId,
      libraryUrl: o.libraryUrl ?? null,
      startDate: o.startDate ?? null,
      daysRunning: o.daysRunning ?? null,
      data: { seedId: o.id },
    });
  }
  for (const c of seed.concepts ?? []) {
    const tr = c.hook_pl || c.script_pl ? [{ language: language ?? "Translation", hook: c.hook_pl, script: c.script_pl }] : [];
    ads.create({
      brandId: brand.id,
      title: c.title,
      productId: find("product", c.product)?.id ?? null,
      angleId: find("angle", c.angle)?.id ?? null,
      status: (c.status as never) ?? "idea",
      source: "idea",
      format: c.format ?? "",
      hook: c.hook_en ?? c.hook ?? "",
      script: c.script_en ?? c.script ?? "",
      outline: c.outline ?? "",
      reference: c.reference
        ? { brand: c.reference.brand, url: c.reference.url, why: c.reference.why, screenshotPath: copyMedia(c.reference.screenshot, "references") }
        : null,
      data: { seedId: c.id, translations: tr },
    });
  }
  // No hooks in the Brain yet: the concepts' hooks become hook items under their angle.
  if (!(seed.brain ?? []).some((b) => b.section === "hook")) {
    for (const c of seed.concepts ?? []) {
      const hook = c.hook_en ?? c.hook;
      if (!hook) continue;
      upsertBrain("hook", hook, c.hook_pl ? `${language ?? "Translation"}: ${c.hook_pl}` : "", {
        angleId: find("angle", c.angle)?.id,
        type: c.format,
        status: c.status === "idea" || !c.status ? "idea" : "approved",
      });
    }
  }
  console.log(`Ads: ${(seed.ownAds ?? []).length} own, ${(seed.concepts ?? []).length} concepts`);

  if (opt.activate) setSettings({ setupDone: true, activeBrandId: brand.id });
  console.log("Done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
