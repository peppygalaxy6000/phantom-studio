# Phantom Studio — the guide

Phantom Studio is an AI ad studio that runs on your own computer. You teach it your brand once, then it writes, storyboards, generates and edits short video ads in proven formats. The thinking is done by the coding agent you already use (Claude Code, Codex or Grok), and the images, video and voice come from your own generation keys. Nothing is uploaded anywhere except the generation requests you approve.

**Contents**

1. [Install](#1-install)
2. [First-run setup](#2-first-run-setup)
3. [Brain](#3-brain)
4. [Create](#4-create)
5. [Library](#5-library)
6. [Ask the agent (⌘K)](#6-ask-the-agent-k)
7. [Settings](#7-settings)
8. [Adding your own format](#8-adding-your-own-format)
9. [Where your files live](#9-where-your-files-live)
10. [Costs](#10-costs)
11. [Troubleshooting](#11-troubleshooting)
12. [FAQ](#12-faq)

---

## 1. Install

**You need**

- **Node.js 22.5 or newer**: Phantom Studio uses Node's built-in SQLite. Get the LTS from [nodejs.org](https://nodejs.org).
- **ffmpeg**: cuts, captions and assembles your videos. `brew install ffmpeg` (Mac), `winget install ffmpeg` (Windows), `sudo apt install ffmpeg` (Linux).
- **A coding agent CLI**, signed in:
  - Claude Code: `npm i -g @anthropic-ai/claude-code`, then run `claude` once to sign in.
  - Codex CLI: `npm i -g @openai/codex`, then `codex login`.
  - Grok CLI.
- **Optional: yt-dlp**, to import reference videos from TikTok, Instagram or YouTube links.

**Run it**

```bash
git clone https://github.com/peppygalaxy6000/phantom-studio.git
cd phantom-studio
npm install
npm start
```

`npm start` checks your setup (Node, ffmpeg, agent CLI, yt-dlp) and tells you how to fix anything missing. It then builds the app, starts it together with the background worker, and opens **http://localhost:3000**. Use `PORT=4000 npm start` for another port, or `NO_OPEN=1` to skip opening the browser. `npm run dev` runs it in development mode.

Keep the terminal open while you work: the worker in it is what runs the agent and the renders.

---

## 2. First-run setup

The first time you open Phantom Studio it walks you through everything it needs. Your place is saved, so you can close the tab and come back.

![Setup](media/setup.png)

| Step | What you do |
|---|---|
| **Agent** | Pick the agent CLI you have installed. *Test it* sends it a tiny prompt to confirm it's signed in. If none is found, copy the install command shown. |
| **Keys** | Add your generation keys (KIE, fal, Google, OpenAI, ElevenLabs or any other). *Test* checks the key without spending anything. The panel shows which capabilities and formats your keys unlock. You can skip this and add keys later. |
| **Video tools** | Confirms ffmpeg is installed, with the install command for your OS if not. |
| **Brand** | Name your brand and paste your website or store link. Leave **Fill everything from my website** on, and the agent starts reading your site in the background. Then set your logo, colors and fonts. |
| **Products** | Review the products the agent found, or add one yourself: name, price, link, benefits, features and **product photos** (they keep the product accurate in every video). *Import from Shopify* pulls products from any Shopify store link, with no login. At least one product is needed. |
| **Customers** | Your ideal customer: who they are, pains, desires, objections and the words they actually use. At least one is needed. |
| **Voice** | Optional: how the brand sounds, words to use or avoid, and rules such as claims you can't make. |
| **Connect** | Optional: connect Shopify and Meta (see [Connections](#connections-optional)). |
| **Finish** | Shows what's done. Leave **Write my first angles and hooks** on, and the agent drafts 5 angles with 3 hooks each. You land on Create, ready to make your first video. |

Every product, customer and rule the agent writes can be edited, pinned, deleted or rewritten with AI right in the setup screens.

After setup, a **Getting started** checklist sits at the top of Brain and Create until the basics are done: brand, a product, a customer, a generation key and your first video. Each item links to where it's done. Hide it with the ✕ any time.

---

## 3. Brain

The Brain is everything the agent knows about a brand. It reads the Brain before writing every script, so the better it is, the better your ads.

![Brain](media/brain.png)

The left rail lists the sections with item counts, and the **Brain completeness** meter shows how filled in it is.

| Section | What goes in it |
|---|---|
| **Overview** | What the brand is, its story, the offer, guarantees, shipping. |
| **Branding** | Name, website, logo, color palette and fonts. |
| **Products** | Each product with price, link, benefits, features, objections, proof and photos. |
| **Customers** | Customer profiles (ICP): pains, desires, objections, their language, where they hang out. |
| **Angles** | The ideas you test: a named problem ("enemy"), a promise, and a status (idea, approved, testing, winner, dead). |
| **Hooks** | Opening lines, grouped under their angle, with a type (question, callout, shock, story, proof…) and status. |
| **Competitors** | Competitors with their site and Meta Ad Library link. |
| **Voice** | Tone of voice, words to use and avoid. |
| **Rules** | Do / don't rules for ads: claims, compliance, things to never show. |
| **Insights** | Learnings, including ad performance pulled from Meta. |

### Filling it

- **Fill your Brain in one go**: paste any links (site, store, socials, reviews, competitors), optionally choose which sections to fill, and click **Fill with AI**. Progress shows as a live strip at the top, and new items glow when they appear.
- **Drop files**: brand guides, briefs, review exports, CSVs, PDFs or images. They're saved to the Library and the agent reads them.
- **Import products**: paste any Shopify store link.
- **Add manually**: every section has an add form with the right fields (chip lists for pains and benefits, image upload for products…).

The fill panel is shown in full while the Brain is mostly empty. Later it's under **Add from links or files**.

### Working with items

Every item has **edit**, **delete** (asks first), **pin** (pinned items sort first) and **Edit with AI**, where you tell the agent what to change ("make the pains more specific", "rewrite in a calmer tone"). A badge shows where each item came from (manual, AI, import, Shopify, Meta, Ad Library), with a link to the source page.

### Angles and hooks

- **Generate angles**: pick a customer, a product, how many, and an optional direction. Each angle comes with 3 hooks.
- **Write hooks**: more hooks for a chosen angle.
- Select hooks and click **Make videos from these** to open the New video popup with that angle and those hooks filled in.

### Competitors

Add a competitor with their Ad Library link and click **Pull their ads**. The agent saves their running ads (hook, format, start date, how long each has run) and adds angle ideas that would beat them. Everything shows on the **Competitors** page (see section 5b).

### Connections (optional)

- **Shopify**: product import already works with just your store link. Connect an Admin API token only for private products or order data. The card walks you through creating the token.
- **Meta**: add an access token, ad account ID and page ID (the card explains where to get them), then **Test**. This unlocks **Pull ad performance** (your top ads and hooks go into Insights) and **Publish to Meta**, which uploads finished videos as **paused** ads.

Nothing here is required. Everything works from links and files alone.

---

## 4. Create

Create is where videos get made. Each video is a card that moves through the line on its own.

![Create board](media/create-board.png)

### The board

Five columns: **Storyboard → References → Generating videos → Editing → Completed**.

- A **shimmering** card means the agent is working on it, with the current step and a progress bar.
- A **blue pulsing ring** means it needs you: the storyboard is ready to review, or the video just finished. Opening the card clears it. You also get a toast, and a desktop notification if the tab is in the background.
- A **red** card hit an error; the message is on the card with **Retry**.

The strip at the top shows videos, in progress, to review and **total spend**. Filter by text, format or status (Needs review, Working, Done, Errors). The card menu has Open, Duplicate, Make hook variations, Retry and Delete. Press **n** to start a new video.

### Table view

Switch **Board / Table** at the top right for a sheet-like view of the same videos. Every column sorts with a click, and it updates live as videos move through the line.

![Table view](media/create-table.png)

### New video

Click **New video**. You can close the popup straight away: the video keeps going in the background and you can start another.

![New video](media/new-video.png)

- **Format**: pick one of the formats (see the table below). A format that needs a capability your keys don't cover is flagged, with a link to add a key.
- **What it's for**: product, customer (or let the agent pick), angles and hooks from your Brain.
- **Hook variations**: pick several hooks and either make them variations of one video (same body, different openings) or one video per hook.
- **Length, aspect** (9:16, 1:1, 4:5, 16:9), **language** and **takes** (different versions of each).
- **Video reference**: a TikTok, Instagram, YouTube or Ad Library link, or an uploaded file, to model the structure, pacing or style on.
- **Image references**: upload or pick from the Library (actors, product shots, a look you want).
- **Notes** for anything else, and an **Automatic quality check** toggle.
- **Batch**: several angles × hook groups × takes make many videos in one go. The footer shows how many will be created.

**Built-in formats**

| Format | Length | What it is |
|---|---|---|
| 7-second reel (batch) | 7 s | Many unique creator clips, one line and a top hook each, for hook testing. |
| UGC talking head | 30 s | A realistic creator talks to their phone about the product. |
| Song ad | 30 s | An original song tells the story; every shot matches its line. |
| Drama / skit | 90 s | A short acted drama with recurring characters and locked sets. |
| Claymation story | 75 s | A narrated stop-motion clay story with a miniature world inside. |
| Fast-cut explainer (Zach D style) | 60 s | Punchy "what really happens" explainer with cutaways and price math. |
| Skeleton progression | 45 s | A cartoon skeleton lives "what happens if you…?" from Day 1 to Day 365. |
| Whiteboard / chalkboard | 60 s | A first-person confession drawn sketch by sketch. |
| Paper-collage explainer (Vox style) | 45 s | A documentary narrator tells one person's story in cut paper. |
| Visual metaphor | 45 s | The invisible problem becomes one physical metaphor, reversed at the payoff. |

### What happens next

1. The agent reads the Brain and the format's skill, writes the **script and storyboard**, then makes the **reference images** (characters, product, sets) and a start frame per scene.
2. The card gets the **blue ring**. Nothing expensive has been rendered yet.
3. You review, then **Approve & generate**.
4. It renders the clips, reusing your B-roll where it fits, then edits: cuts, voiceover, music and captions. With the quality check on, it checks each clip against the script and flags problems on the scene, without spending more. Press **Regenerate clip** on any scene you want redone, or tick "Re-render failed scenes automatically" in the New video popup if you prefer it to retry once on its own (that spends credits again).
5. The final video lands in **Completed** (blue ring again) and in the Library.

### Reviewing and editing a video

Click a card to open it.

![Video review](media/video-review.png)

The header has the editable title, a stage stepper, **estimate vs spent**, **Stop** (cancels the running job), **Retry**, and **Approve & generate**. The menu has Duplicate, Rewrite storyboard and Delete.

**Storyboard tab**

- Hook, concept, full script, music, caption and edit direction: all editable. Changes **autosave**.
- Each scene shows its start frame or clip, duration, shot, dialogue / voiceover, on-screen text, start frame prompt and motion prompt, all editable, plus which references it uses.
- Scene actions: **Regenerate frame**, **Regenerate clip**, **Rewrite with AI** (tell it what to change), **Rewrite prompts with AI**, **Choose b-roll** from the Library instead of generating, **Choose a start frame** from the Library, move up or down, delete, and add a scene.
- Quality check results show on each scene after rendering.

**References tab**: each character, product and set reference. Edit its name, kind or prompt, **regenerate** it, **Edit with AI**, pick a Library image, upload your own, or delete it.

**Hooks tab**: the main hook and its variants. Edit, add, make a variant the main hook, delete, or **Write more with AI**. Each variant becomes its own final cut.

**Final tab**: the player with a switcher for each hook version, **Download**, **Re-edit with AI** (re-runs only the edit, e.g. "bigger captions, faster cuts", without regenerating clips) and **Publish to Meta (paused)**. Publishing asks for the ad set ID, primary text and headline. If Meta isn't connected yet, it takes you to connect it.

![Final video](media/final-video.png)

**Agent log tab**: a live terminal of everything the agent and its tools did on this video.

**Versions tab**: every storyboard change is snapshotted, manual edits included (one per editing session). Preview any earlier version and **restore** it; restoring can itself be undone.

**Edit with AI bar**: at the bottom of the panel, tell the agent what to change across the whole video ("make it funnier", "swap the setting to a gym").

**Manual vs AI edits**: type in any field to change it directly. Use the AI buttons when you want the agent to rewrite something while keeping it consistent with the rest of the storyboard and the format's rules. Both work at any stage, and both are undoable from Versions.

### Approve & generate

**Approve & generate** shows a cost estimate line by line (model, quantity, price) before anything is spent. Prices come from each provider where they publish them. Where they don't, the estimate says so rather than guessing.

---

## 5. Library

Everything for a brand in one place: uploads, product photos, every finished video and the B-roll the agent sorts for reuse.

![Library](media/library.png)

- **Filters**: All, Finished, Uploads, Product images, B-roll, Audio, Docs, with counts.
- **Upload**: the button, or drag files anywhere on the page. Each upload is tagged by the agent: it writes a description and tags, files B-roll into folders such as `B-roll/Kitchen`, and makes a thumbnail.
- **Folders**: create, add subfolders, rename and delete from the folder menu. Drag a card onto a folder to move it.
- **Import from link**: paste a video or image link (TikTok, Instagram, YouTube or a direct file) and it's downloaded into the Library.
- **Cards** play on hover. Search covers names, tags and descriptions.
- **Asset panel**: preview, then edit the name, tags, folder and description. **Re-tag with AI**, **Use in new video** (opens New video with it as a reference), **Download**, **Delete** (removes the file too). Finished videos link back to the video they came from.

**Why B-roll matters**: when rendering, the agent searches your B-roll for clips that fit a scene and reuses them instead of paying to generate new ones. New clips it renders are filed as B-roll too, so the library grows as you make videos.

---

## 5a. Tree map

Every product, its angles and the ads under each angle on one canvas: **Product → Angle → Ad**, one colour per level, the level written on every box. Drag to pan, scroll to zoom, use the minimap for big trees. It opens framed on the product with the most ads.

- **Ads** are ideas (dashed grey border, no file yet), videos from the Create board, and ads imported as live on Meta. Ads with no angle sit under **Live on Meta** or **No angle yet**.
- **Click a box** to open it: a product shows its photos, details and angles; an angle its enemy, promise, status and ads; an ad its creative, hook, script, outline, reference ad and performance.
- **Performance** numbers only ever come from Meta. Until Meta is connected each one says *Connect Meta to see*; nothing is estimated.
- The agent adds ad ideas with `./phantom ad add` (see `docs/TOOL.md`).

## 5b. Competitors

The brands you watch and the ads they keep paying for. The overview shows ads per competitor, the formats they run and the longest-running ads first: an ad that has run for months is an ad that works. Each competitor has its own tab with their site, Ad Library link, notes, and a gallery of their ads (start date, days running, format, hook, platforms, link out).

- **Pull their ads** starts the Ad Library job for that competitor. **Add an ad** saves one you saw by hand.
- Competitors themselves are Brain items (section Competitors), so the agent reads them when it writes angles.

### Importing a brand from a file

`npx tsx scripts/seed-from-json.ts <seed.json> [--home <dir>] [--replace] [--activate]` imports a brand, its Brain, competitors with their ads, and ad ideas from one JSON file. Re-running it updates instead of duplicating. `examples/halo-sleep/seed.json` shows the shape.

---

## 6. Ask the agent (⌘K)

Press **⌘K** (Mac) or **Ctrl+K** (Windows/Linux), or click **Ask the agent…** in the top bar.

![Chat](media/chat.png)

- **Quick actions**: New video, Fill Brain from a link, Upload to Library, and jumping to Brain, Create, Library or Settings. Use the arrow keys and Enter.
- **Chat**: talk to your agent about the active brand. It can do anything the buttons can: create videos, edit the Brain, start jobs. While it works you see its steps; **Stop** cancels and **New chat** starts fresh. History is kept per brand.

Try:

- "Make 3 UGC videos for my best angle"
- "Fill my Brain from my website"
- "Write 10 hooks for my main product"
- "Which of my angles should I test next?"

---

## 7. Settings

The gear icon in the top bar.

![Settings](media/settings.png)

- **Agent**: switch between installed CLIs, set an optional model, and test it.
- **Generation keys**: add, edit, test and delete keys.
  - Built in: KIE, fal, Google, OpenAI and ElevenLabs.
  - **Other**: any provider. Say what the key is for, add its base URL and tick its capabilities, then click **Write adapter with AI**. The agent reads that provider's docs and writes the connector for you.
  - **What your keys unlock** shows which capabilities and formats you can use.
- **Brands**: switch, rename, add or delete (deleting removes that brand's Brain, videos and files after a confirmation). The brand switcher in the top bar does the same.
- **Notifications**: desktop notifications on or off, plus a test.
- **Background jobs**: how many jobs run at the same time.
- **Data folder**: where everything is stored, with **Open folder**.
- **Spend**: every generation cost for this brand or all brands.
- **About**: version, GitHub link and an update check.

---

## 8. Adding your own format

In the New video popup, the last format card is **Custom: Describe it or upload skill files**.

- **Upload a skill**: if you have a `SKILL.md` (a folder of instructions, like the built-in formats), upload it and it's installed straight away.
- **Describe it**: write what the format is (structure, pacing, look, examples) and optionally upload reference files. The agent writes the skill for you in the background.

Custom formats are saved in your data folder (`formats/`) and show up next to the built-in ones. The built-in formats live in `skills/formats/` in the repo. `skills/formats/README.md` explains the skill structure, if you want to write one by hand.

---

## 9. Where your files live

Everything is stored on your computer in **`~/PhantomStudio`** (set `PHANTOM_HOME` before starting to put it somewhere else):

```
~/PhantomStudio/
  studio.db                 # brands, Brain, videos, jobs, costs (SQLite)
  brands/<brand>/library/   # uploads, product images, finished videos, b-roll
  work/<job>/               # the agent's working folder for each job
  formats/                  # your custom formats
  adapters/                 # connectors the agent wrote for "Other" providers
```

Your API keys are stored in the local database and are never shown in full in the app.

---

## 10. Costs

- **The agent** runs on your existing Claude Code, Codex or Grok subscription. Phantom Studio adds no AI fees of its own.
- **Generation** (images, video, voice, music) is billed by your provider on your key.
- Nothing expensive happens before you approve: planning a video only makes the storyboard and reference images. The clip renders start when you click **Approve & generate**, after seeing the estimate.
- Actual spend is recorded per generation and shown on each video, in the Create header and in **Settings → Spend**.
- B-roll reuse and **Re-edit** (which never regenerates clips) keep costs down.

---

## 11. Troubleshooting

**"No agent found" in setup.** Install one of the CLIs (commands are shown), sign in once in a terminal (`claude`, `codex login`), then click **Re-check**. **Test it** confirms it responds.

**A key test fails.** Check you copied the whole key and chose the right provider type. For KIE the test reads your credit balance, so "insufficient credits" means the key works but needs topping up.

**ffmpeg missing.** Install it with the command shown for your OS, then **Re-check**. On Windows, open a new terminal after installing so it's on your PATH.

**A video shows an error.** The message on the card says what happened. Common ones:
- *No provider connected for image/video…*: add a key with that capability in Settings, then **Retry** or **Regenerate**.
- *Insufficient credits*: top up with your provider, then **Retry**.
- Open the **Agent log** tab for the full story.

**Network errors.** Provider calls retry on their own, and a render keeps waiting through short drops (the job keeps running on the provider's side). If it still fails, click **Retry**: finished steps aren't redone.

**A job seems stuck.** Make sure the terminal running `npm start` is still open (the worker lives there). **Stop** cancels a job; **Retry** starts it again. Jobs left running when the app was closed resume on the next start.

**Port already in use.** Start on another port: `PORT=4000 npm start`.

---

## 12. FAQ

**Do I need an Anthropic or OpenAI API key?** No. The agent runs through your CLI subscription. You only need generation keys for images, video and voice.

**Which generation provider should I start with?** One KIE key covers every built-in format (images, image edits, video with native audio, voice and music). fal, Google, OpenAI and ElevenLabs work too, and you can mix them.

**Can I manage several brands?** Yes. Each brand has its own Brain, board, Library and spend. Switch from the top bar.

**Do I have to connect Meta or Shopify?** No. They're optional extras for learning from ad results and publishing paused ads.

**Will it publish ads without me?** No. Publishing only happens when you click **Publish to Meta**, and ads are always created **paused**.

**Can I edit the script myself?** Yes, every field. Use the AI buttons when you'd rather describe the change.

**Can I undo?** Storyboard changes are versioned. Open **Versions** and restore any earlier one.

**Is my data private?** Everything stays in `~/PhantomStudio` on your machine. The only things that leave it are the prompts and reference images sent to the providers you chose, and the agent's own requests through your CLI.

---

Phantom Studio is open source · by [Phantom AI](https://phantomads.co)
