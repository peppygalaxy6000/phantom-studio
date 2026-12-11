# `phantom` — the studio tool

Agents running inside Phantom Studio read and change studio state only through this command.
In a job folder it's `./phantom` (`phantom.cmd` on Windows). From the repo you can run it as `npm run ps -- <command>`.

Every command prints **one JSON document**. On failure it prints `{"error": "…"}` and exits 1: read the
message, fix the cause, retry. If the error says no provider/key is connected, stop and report it.

**JSON input:** commands that take data accept `--json '<inline json>'`, `--file path.json` (recommended for
anything longer than one line, since it avoids shell quoting), or `--json -` to read stdin.

The brand, video and job are already set by the environment (`PS_BRAND_ID`, `PS_VIDEO_ID`, `PS_JOB_ID`).
Pass `--brand <id>` / `--video <id>` only to act on a different one.

## Context
| Command | What it does |
|---|---|
| `./phantom context` | Brand, the whole Brain grouped by section, the format (with the path to its SKILL.md), the current video (brief + storyboard), reference assets, connected capabilities, library counts. **Start here.** |
| `./phantom formats` | Installed formats: slug, label, needs, missing keys, SKILL.md path. |
| `./phantom format skill <slug>` | Path to a format's SKILL.md. |
| `./phantom providers` | Connected generation providers and their capabilities (keys are never shown). |

## Brand & Brain
| Command | What it does |
|---|---|
| `./phantom brand get` | The brand (name, website, colors, fonts, logo). |
| `./phantom brand set --json '{"colors":["#7c6cc6"],"fonts":["Inter"],"website":"…","logoAssetId":"ast_…"}'` | Update brand fields. |
| `./phantom brain list [--section product] [--q word]` | Brain items. |
| `./phantom brain add --file items.json` | Add one item or an array. Each: `{section, title, body, data, sourceUrl}`. Same section+title merges into the existing item. |
| `./phantom brain update <id> --json '{"body":"…","data":{…}}'` | Patch an item (`data` is merged). |
| `./phantom brain delete <id>` | Delete an item. |

Sections: `overview, branding, product, persona, angle, hook, competitor, voice, rule, insight`.
Recommended `data` shapes:
- product `{price, url, benefits[], features[], objections[], proof[], imageAssetIds[]}`
- persona `{age, gender, pains[], desires[], objections[], language[], where[]}`
- angle `{personaId, productId, enemy, promise, status: idea|approved|testing|winner|dead}`
- hook `{angleId, type, status: idea|approved|used|winner}`
- competitor `{url, adLibraryUrl, country, notes[]}`

## Competitor ads and ads (Competitors page, Tree map)
| Command | What it does |
|---|---|
| `./phantom competitor ads [competitorId]` | Competitor ads, longest-running first. |
| `./phantom competitor add-ads <competitorId> --file ads.json` | Save one ad or an array: `{libraryUrl, startDate: "YYYY-MM-DD", daysRunning, format, hook, copy, platforms[], notes}`. Same libraryUrl updates the existing ad. |
| `./phantom competitor delete-ad <id>` | Delete one. |
| `./phantom ad list` | Ads on the Tree map (ideas and live ads). |
| `./phantom ad add --file ads.json` | One ad or an array: `{title, productId, angleId, status: idea|approved|in_production|ready|live|paused|winner|dead, format, hook, script, outline, reference: {brand, url, why}}`. |
| `./phantom ad update <id> --json '{…}'` · `./phantom ad delete <id>` | Change or remove one. |

## Videos
| Command | What it does |
|---|---|
| `./phantom video get [id]` | The full video: brief, storyboard, stage, status. |
| `./phantom video list` | All videos of the brand (id, title, stage, status, format). |
| `./phantom video set-storyboard --file storyboard.json [--note "AI edit: …"] [--retitle]` | Save the whole storyboard. Missing ids are created; ids you keep keep their generated images/clips unless you changed the prompt they came from. `--retitle` sets the video title from `storyboard.title`. |
| `./phantom video patch-scene <sceneId> --json '{…}' [--note "…"]` | Change fields of one scene. |
| `./phantom video patch-reference <refId> --json '{…}'` | Change fields of one reference. |
| `./phantom video set-title <title…>` | Rename. |
| `./phantom video create --json '{"format":"ugc-talking-head","productId":"…","personaId":"…","angleId":"…","hookIds":[],"lengthSec":30,"notes":"…","count":3}'` | Make new video(s); each is queued for planning (user reviews it). |
| `./phantom video approve <id>` | Approve a storyboard, which starts rendering (**spends credits**; only when the user asked). |
| `./phantom video log <text…>` | Write a line to the video's activity log. |

Storyboard shape:
```json
{
  "title": "…", "concept": "…", "hook": "…", "script": "…",
  "references": [{ "id": "ref_creator", "kind": "character|product|set|style|other", "name": "…", "prompt": "…" }],
  "scenes": [{ "id": "scn_1", "durationSec": 3, "shot": "…", "dialogue": "…", "onScreenText": "…",
               "imagePrompt": "…", "videoPrompt": "…", "referenceIds": ["ref_creator"], "brollAssetId": null }],
  "music": "…", "captions": "tiktok|bold|minimal|none, lower|center", "editNotes": "…",
  "hookVariants": [{ "hook": "…", "sceneOverride": { "dialogue": "…", "onScreenText": "…" } }]
}
```

## Generation (uses the user's connected providers)
| Command | What it does |
|---|---|
| `./phantom gen reference <refId>` | Generate a storyboard reference image (product refs automatically use the product photos). |
| `./phantom gen frame <sceneId>` | Generate a scene's start frame from its imagePrompt + its references. |
| `./phantom gen clip <sceneId>` | Render a scene's video clip (talking / image-to-video / text-to-video, whichever fits and is connected). |
| `./phantom gen image --prompt "…" [--image ast_…\|path]… [--aspect 9:16] [--name N] [--folder F]` | Free image; with `--image` it edits/uses references. Saved to the Library. |
| `./phantom gen video --prompt "…" [--image start.png] [--duration 5] [--aspect 9:16] [--talking --text "line"]` | Free video clip. |
| `./phantom gen tts --text "…"` · `gen music --prompt "…" [--duration 30] [--instrumental]` · `gen sfx --prompt "…"` | Audio. |
| `./phantom cost estimate [videoId]` | Estimate remaining generation cost for a video (also saves it on the card). `./phantom cost` = spent so far. |

## Library
| Command | What it does |
|---|---|
| `./phantom library search [--q "words"] [--kind video\|image\|audio\|doc] [--source broll\|final\|generated\|upload] [--folder F] [--limit 30]` | Find assets (matches name, tags, description, folder). Results include the absolute `file` path. |
| `./phantom library import <path\|url> [--folder F] [--name N] [--tag t]…` | Add a local file or a URL (direct media, or TikTok/Instagram/YouTube pages when yt-dlp is installed). |
| `./phantom library tag <assetId> --json '{"name":"…","description":"…","tags":[…],"folder":"B-roll/Kitchen","source":"broll"}'` | Describe/organise an asset. |
| `./phantom library view <assetId>` | Path of an image you can open with your Read tool (videos → a contact sheet of frames). |

## Web
`./phantom fetch <url> [--max 30000]` returns `{url, title, description, text, images[], shopify}`: readable page text,
image URLs, the hex colors found in the source, and Shopify products when the site is a Shopify store.

## Jobs & chat
| Command | What it does |
|---|---|
| `./phantom job progress <0..1> [label…]` | Update the progress bar of the current job. |
| `./phantom job enqueue <kind> --json '{payload}' [--video id] [--label "…"]` | Queue background work (kinds: see `JobKind` in the app). |
| `./phantom result --json '{…}'` | Attach a structured result to the current job. |
| `./phantom chat reply --file reply.md` | Reply to the user in the command bar (chat jobs only). |
