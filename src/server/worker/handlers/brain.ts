import type { BrainSection, ID } from "@/lib/types";
import { BRAIN_SECTIONS } from "@/lib/types";
import { assets, brain, brands, integrations, videos } from "@/server/repo";
import { absPath } from "@/server/paths";
import { shopifyProducts, importUrl } from "@/server/tool/web";
import { UserFacingError, mustBrand } from "../pipeline";
import { adCreatives, adLibrarySearch, metaPerformance } from "../meta";
import type { HandlerCtx } from "../types";

const SECTION_GUIDE = `Brain sections and what goes in each (\`section\` value → \`data\` shape):
- overview: what the brand is, its story, mission, the core offer, guarantees, shipping. One item per topic. data: {}
- branding: visual identity notes (logo usage, photo style, look & feel). Also set the brand's colors/fonts with \`./phantom brand set --json '{"colors":["#…"],"fonts":["…"]}'\`.
- product: one item per product. title = product name. body = what it is + who it's for. data: {"price","url","benefits":[],"features":[],"objections":[],"proof":[],"imageAssetIds":[]}
- persona: one item per customer type (ICP). data: {"age","gender","pains":[],"desires":[],"objections":[],"language":["phrases they actually use"],"where":[]}
- angle: one item per selling angle. body = the argument. data: {"personaId","productId","enemy","promise","status":"idea"}
- hook: one item per opening line. title = the hook text. data: {"angleId","type","status":"idea"}
- competitor: one item per competitor. data: {"url","adLibraryUrl","notes":[]}
- voice: tone of voice, words to use, words to avoid.
- rule: do/don't rules for ads: claims that are allowed/forbidden, compliance, disclaimers.
- insight: learnings (what's working, reviews themes, performance).`;

const FILL_RULES = `Quality bar:
- Only write what the sources say or directly imply. No made-up stats, reviews, prices or claims. Quote customers' own words in persona.language when you find reviews/testimonials.
- Specific beats generic: "busy moms 30-45 who hate sticky sunscreen" beats "health-conscious consumers".
- Check what's already there first (\`./phantom brain list\`) and update existing items instead of creating near-duplicates (\`brain add\` with the same section+title merges).
- Save each item with \`sourceUrl\` set to the page it came from.`;

export async function fillFromLinks(h: HandlerCtx) {
  const urls = ((h.job.payload.urls as string[]) ?? []).filter(Boolean);
  const sections = ((h.job.payload.sections as BrainSection[]) ?? []).filter((s) => BRAIN_SECTIONS.includes(s));
  if (!urls.length) throw new UserFacingError("Add at least one link.");
  h.progress(0.05, "Reading links");
  await h.agent(`
Fill this brand's Brain from these links:
${urls.map((u) => `- ${u}`).join("\n")}
${sections.length ? `\nFocus on these sections: ${sections.join(", ")} (fill others only if the sources clearly cover them).` : ""}

## Steps
1. \`./phantom context\` to see the brand and what the Brain already has.
2. For each link: \`./phantom fetch "<url>"\` (returns page text, image URLs, and Shopify products when the site is a store). Follow the most useful internal pages (about, product pages, FAQ, reviews) — up to ~10 pages per site. Use your web search/fetch tools for social profiles or review sites if a link points there.
3. Save what you learn, section by section, with \`./phantom brain add --file items.json\` (an array of {section,title,body,data,sourceUrl}).
4. Product photos: for each product, import its 1–3 best photos with \`./phantom library import "<image url>" --folder "Products/<product name>"\` and put the returned asset ids in the product's data.imageAssetIds. Import the logo into folder "Brand" and set it with \`./phantom brand set --json '{"logoAssetId":"…"}'\`.
5. Brand colors and fonts: use the hex colors and font names in the page source; set them with \`./phantom brand set\`.
6. Personas: infer them from who the site speaks to and from reviews. Mark inferred ones in the body ("Inferred from …").

${SECTION_GUIDE}

${FILL_RULES}
`);
}

export async function importFileToBrain(h: HandlerCtx) {
  const a = assets.get(String(h.job.payload.assetId ?? ""));
  if (!a) throw new UserFacingError("That file is no longer in the Library.");
  h.progress(0.05, `Reading ${a.name}`);
  await h.agent(`
Read this file and add what it says to the brand's Brain: \`${absPath(a.path)}\` (${a.kind}, "${a.name}").

1. \`./phantom context\` to see what's already in the Brain.
2. Open the file with your Read tool (PDFs, images, CSV, text). For a .docx, extract its text (e.g. \`unzip -p file.docx word/document.xml | sed -e 's/<[^>]*>/ /g'\`). For a CSV of products/reviews/ad results, handle every row.
3. Save items with \`./phantom brain add --file items.json\`. Set sourceUrl to "file:${a.name}".

${SECTION_GUIDE}

${FILL_RULES}
`);
}

export async function shopifyImport(h: HandlerCtx) {
  const brandId = h.job.brandId!;
  const b = mustBrand(brandId);
  const store = String(h.job.payload.storeUrl ?? integrations.get<{ storeUrl?: string }>("shopify", brandId)?.storeUrl ?? b.website ?? "");
  if (!store) throw new UserFacingError("Enter your store URL (e.g. yourstore.com).");
  h.progress(0.05, "Reading products");
  const products = await shopifyProducts(store);
  if (!products) throw new UserFacingError(`${store} doesn't look like a Shopify store (no public /products.json). Use "Fill from links" instead — the agent will read the product pages.`);
  if (!products.length) throw new UserFacingError("The store has no published products.");
  h.log(`Found ${products.length} products`);
  const existing = brain.list(brandId, "product");
  let i = 0;
  for (const p of products) {
    if (h.signal.aborted) throw new Error("Cancelled");
    i++;
    h.progress(0.05 + 0.9 * (i / products.length), `Importing ${p.title}`);
    const prev = existing.find((e) => e.sourceUrl === p.url || e.title.toLowerCase() === p.title.toLowerCase());
    const imageIds: ID[] = ((prev?.data.imageAssetIds as ID[]) ?? []).filter((id) => assets.get(id));
    if (!imageIds.length)
      for (const src of p.images.slice(0, 3)) {
        try {
          const a = await importUrl(b, src, { folder: `Products/${p.title.replace(/[\\/]/g, "-").slice(0, 60)}`, source: "shopify", name: p.title, tags: ["product", ...p.tags.slice(0, 5)] });
          imageIds.push(a.id);
        } catch (e) {
          h.log(`Image for ${p.title}: ${(e as Error).message}`);
        }
      }
    const data = { ...(prev?.data ?? {}), price: p.price ?? undefined, url: p.url, imageAssetIds: imageIds, type: p.type, tags: p.tags };
    if (prev) brain.update(prev.id, { body: prev.body || p.description, data, source: prev.source === "manual" ? "manual" : "shopify" });
    else brain.create({ brandId, section: "product", title: p.title, body: p.description, data, source: "shopify", sourceUrl: p.url });
  }
  integrations.set("shopify", brandId, { ...(integrations.get("shopify", brandId) ?? {}), storeUrl: store, lastImport: Date.now(), productCount: products.length });
  if (!b.website) brands.update(brandId, { website: new URL(store.startsWith("http") ? store : `https://${store}`).origin });
  h.log(`Imported ${products.length} products`);
}

export async function metaPerformanceJob(h: HandlerCtx) {
  const brandId = h.job.brandId!;
  const days = Number(h.job.payload.days ?? 30);
  h.progress(0.1, "Pulling ad results from Meta");
  const rows = await metaPerformance(brandId, days);
  if (!rows.length) throw new UserFacingError(`No ads with delivery in the last ${days} days on this ad account.`);
  const spent = rows.filter((r) => r.spend > 0);
  const total = spent.reduce((t, r) => t + r.spend, 0);
  const top = [...spent].sort((a, b) => (b.roas ?? 0) - (a.roas ?? 0) || b.spend - a.spend).slice(0, 15);
  h.progress(0.4, "Reading the top ads");
  const creatives = await adCreatives(brandId, top.map((r) => r.adId));
  const table = top
    .map((r) => `| ${r.adName.replace(/\|/g, "/")} | $${r.spend.toFixed(0)} | ${r.roas?.toFixed(2) ?? "–"} | ${r.cpa ? `$${r.cpa.toFixed(2)}` : "–"} | ${r.ctr.toFixed(2)}% | ${r.hookRate ? `${(r.hookRate * 100).toFixed(1)}%` : "–"} |`)
    .join("\n");
  const title = `Meta results – last ${days} days`;
  const body = `Spend $${total.toFixed(0)} across ${spent.length} ads. Top ads by ROAS:\n\n| Ad | Spend | ROAS | CPA | CTR | Hook rate |\n|---|---|---|---|---|---|\n${table}`;
  const prev = brain.list(brandId, "insight").find((i) => i.title === title);
  const data = { days, pulledAt: Date.now(), ads: top.map((r) => ({ ...r, creative: creatives[r.adId] ?? null })) };
  if (prev) brain.update(prev.id, { body, data, source: "meta" });
  else brain.create({ brandId, section: "insight", title, body, data, source: "meta" });
  h.progress(0.6, "Finding patterns");
  await h.agent(`
The brand's Meta ad results for the last ${days} days are saved as the Brain insight "${title}" (\`./phantom brain list --section insight\`; the data field has each top ad's numbers and copy).

Work out what's winning and why, and save it so future videos use it:
1. Compare the winners with the losers: hooks/opening lines, angles, formats (from ad names and copy), offers, length.
2. Save 3–6 insight items (\`section: "insight"\`, title = the pattern, body = the evidence with ad names and numbers). Only claim patterns the numbers support; say when the sample is small.
3. Hooks that won: add them as hook items with data.status "winner". Angles that clearly won/lost: update the matching angle item's data.status to "winner"/"dead" if one exists.
`);
}

export async function adLibraryJob(h: HandlerCtx) {
  const brandId = h.job.brandId!;
  const query = String(h.job.payload.query ?? "").trim();
  const competitorId = h.job.payload.competitorId as ID | undefined;
  const comp = competitorId ? brain.get(competitorId) : null;
  const q = query || comp?.title || "";
  if (!q) throw new UserFacingError("Enter a competitor name, page id or keyword.");
  let ads: Awaited<ReturnType<typeof adLibrarySearch>> = [];
  let apiNote = "";
  if (integrations.get<{ accessToken?: string }>("meta", brandId)?.accessToken) {
    h.progress(0.1, "Searching the Meta Ad Library");
    try {
      ads = await adLibrarySearch(brandId, q, 50);
      h.log(`Ad Library: ${ads.length} active ads`);
    } catch (e) {
      apiNote = (e as Error).message;
      h.log(`Ad Library API: ${apiNote}`);
    }
  } else apiNote = "Meta isn't connected, so the Ad Library API wasn't used.";
  const file = JSON.stringify(ads.slice(0, 50));
  await h.agent(`
Research the competitor "${q}"${comp ? ` (Brain item ${comp.id})` : ""} and save what their ads teach us.

${ads.length ? `Active ads from the Meta Ad Library (JSON, copy and page names):\n\`\`\`json\n${file.slice(0, 60000)}\n\`\`\`` : `No Ad Library API results (${apiNote}). Use web search instead: their site, their ads on the public Ad Library page (https://www.facebook.com/ads/library/?q=${encodeURIComponent(q)}), TikTok Creative Center, reviews.`}

1. \`./phantom context\` for our brand and Brain.
2. Work out their angles, hooks, offers and formats: which messages repeat (long-running ads = likely winners), who they target, what they promise.
3. Save/merge the competitor item: \`./phantom brain add --json '{"section":"competitor","title":"${q.replace(/"/g, "'")}","body":"…summary…","data":{"url":"…","adLibraryUrl":"…","notes":["…"]}}'\`.
4. Add 2–5 angle ideas and hooks that would beat them for OUR product (section angle/hook, status "idea"), grounded in our Brain. Never copy their wording.
5. Save the ads you found on the Competitors page (only ones you actually saw, with their real start dates): \`./phantom competitor add-ads <competitorId> --file ads.json\` (see TOOL.md). Use the competitor item's id from step 3.
6. If an ad's video URL is public, you may import it as a reference: \`./phantom library import "<url>" --folder "Competitors/${q.replace(/[\\/"]/g, "-")}"\`.
`);
}

export async function generateAngles(h: HandlerCtx) {
  const p = h.job.payload as { personaId?: ID; productId?: ID; count?: number };
  const n = Math.min(Math.max(1, Number(p.count ?? 5)), 20);
  const persona = p.personaId ? brain.get(p.personaId) : null;
  const product = p.productId ? brain.get(p.productId) : null;
  await h.agent(`
Propose ${n} new selling angles for this brand${product ? ` for the product "${product.title}" (${product.id})` : ""}${persona ? ` aimed at the persona "${persona.title}" (${persona.id})` : ""}.

1. \`./phantom context\`. Read the products, personas (especially their pains, desires, objections and language), existing angles (don't repeat them), competitors, rules and insights (lean on what's winning).
2. A strong angle = one specific person + one specific problem/desire + a named enemy (the real cause) + a believable promise this product can back. Make them distinct from each other (different pains, different enemies, different emotional drivers: fear, status, convenience, identity, proof…).
3. Save each with \`./phantom brain add --file angles.json\`: section "angle", title = short name, body = the argument in 2–4 sentences (who, the problem, the enemy, why this product), data {"personaId","productId","enemy","promise","status":"idea"}.
4. For each angle also add 3 hooks (section "hook", title = the hook line, data {"angleId": <the angle's id from the add result>, "type": "question|callout|shock|story|proof|contrarian", "status":"idea"}).
Respect the rule items: no forbidden claims.
`);
}

export async function generateHooks(h: HandlerCtx) {
  const angle = brain.get(String(h.job.payload.angleId ?? ""));
  if (!angle) throw new UserFacingError("Pick an angle first.");
  const n = Math.min(Math.max(1, Number(h.job.payload.count ?? 10)), 30);
  await h.agent(`
Write ${n} hooks (opening lines for short video ads) for the angle "${angle.title}" (${angle.id}): ${angle.body}

1. \`./phantom context\` — use the persona's own language, the product facts, the voice and rules, and existing hooks (don't repeat; winners show what works).
2. Hooks are the first 1–3 seconds: under 12 words, spoken naturally, specific, and they make the right person stop. Mix types: question, callout ("If you…"), shock/contrarian, story opener, proof/result, "POV".
3. Save with \`./phantom brain add --file hooks.json\`: section "hook", title = the hook, data {"angleId":"${angle.id}","type":"…","status":"idea"}.
`);
}

export async function brainAiEdit(h: HandlerCtx) {
  const item = brain.get(String(h.job.payload.itemId ?? ""));
  const instruction = String(h.job.payload.instruction ?? "").trim();
  if (!item) throw new UserFacingError("That Brain item no longer exists.");
  if (!instruction) throw new UserFacingError("Tell the AI what to change.");
  await h.agent(`
Edit one Brain item the way the user asked.

User's request: **${instruction}**
Item: ${item.id} (section ${item.section}): \`./phantom brain list --section ${item.section}\` shows it in full.

1. \`./phantom context\` if you need the rest of the Brain. If the request needs research (e.g. "add reviews from their site"), use \`./phantom fetch\` / web search.
2. Update it with \`./phantom brain update ${item.id} --file patch.json\` ({title, body, data} — data is merged). Change only what was asked. Keep facts sourced.
`);
}

export async function brainLearn(h: HandlerCtx) {
  const brandId = h.job.brandId!;
  const done = videos.list(brandId).filter((v) => v.stage === "completed");
  await h.agent(`
Update the brand's learnings from its work so far.

1. \`./phantom context\` and \`./phantom video list\` (${done.length} completed videos). For completed videos, \`./phantom video get <id>\` shows format, hook and script.
2. Read the insight items (especially any "Meta results" insights with numbers) and the angles/hooks with status "winner" or "dead".
3. Save or update 2–6 insight items: what to make more of, what to stop, which formats/hooks/angles to test next and why. Ground every point in the numbers or the videos; say when there's not enough data yet.
4. Update angle/hook statuses where the evidence is clear.
`);
}
