<div align="center">

<img src="public/phantom-mark.svg" width="64" alt="" />

# Phantom Studio

**Your own AI ad studio. Teach it your brand once, then make scroll-stopping video ads in proven formats while your agent does the work.**

Bring your own agent (Claude Code, Codex or Grok) and your own generation keys (KIE, fal, Google, OpenAI, ElevenLabs or anything else).
Runs on your computer. Free and open source.

<img src="docs/media/tour.gif" alt="Phantom Studio tour" width="100%" />

</div>

---

## What it does

|  |  |
|---|---|
| **🧠 Brain** | Paste your website or store link and the agent fills in your brand, products, customers, angles, hooks, voice and rules. Edit anything by hand or with AI. Optional Shopify and Meta connections. |
| **🎬 Create** | Pick a format, say what the video is about, choose an angle and hook. The agent writes the script, builds a storyboard and makes the reference images, then **waits for your OK** before spending credits on video. Cards move across the board on their own. |
| **📚 Library** | Uploads, product images and every finished video in one place. Generated clips are tagged and filed as reusable B-roll automatically, so you stop paying for the same shot twice. |
| **🌳 Tree map** | Every product, angle and ad on one pan-and-zoom canvas. Click any box for the creative, hook, script, reference ad and (once Meta is connected) real numbers. |
| **⚔️ Competitors** | The brands you watch and the ads they keep running, longest-running first, with formats mix and a gallery per competitor. |
| **⌘K Agent** | Ask in plain words: "make 3 UGC videos for my best angle", "write 10 hooks about the 3am wake-up", "fill my Brain from this link". |

### An ad it made

<table>
<tr>
<td width="280"><img src="docs/media/example-ad.gif" width="260" alt="Example 7-second UGC ad" /></td>
<td>

A 7-second UGC reel for a made-up brand (Halo Sleep Co.), made end to end in Phantom Studio:
creator character sheet → product shot → set → start frame → talking clip with native audio → final cut.

Hook: *"If melatonin gives you a hangover, why are you still taking it?"*

[Watch the MP4](docs/media/example-ad.mp4)

</td>
</tr>
</table>

---

## 10 built-in ad formats

Each format is a skill file with the full method: structure, hook rules, prompt patterns, reference images, editing and a QC checklist.

| Format | Length | What it is |
|---|---|---|
| UGC talking head | 30s | A real-looking creator talks to their phone about the product |
| 7-second reel | 7s | One line + one top hook, made in batches for hook testing |
| Song ad | 30s | An original song tells the story; every shot shows the line being sung |
| Drama / skit | 90s | Short acted drama with recurring characters and locked sets |
| Claymation story | 75s | A narrated stop-motion clay story with a miniature world inside |
| Fast-cut explainer (Zach D style) | 60s | Punchy 3D "what really happens" explainer with money math |
| Skeleton progression | 45s | A cartoon skeleton lives "what happens if you…?" from Day 1 to Day 365 |
| Whiteboard / chalkboard | 60s | A confession told one hand-drawn sketch at a time |
| Paper-collage explainer (Vox style) | 45s | A narrator tells one person's story in moving cut paper |
| Visual metaphor | 45s | The invisible problem becomes one physical metaphor, then reverses |

**Add your own:** describe a format or upload skill files in **New video → Add format**.

---

## How a video gets made

<table>
<tr><td width="50%"><img src="docs/media/new-video-about.png" alt="New video" /></td><td width="50%"><img src="docs/media/create-board.png" alt="Board" /></td></tr>
<tr><td><b>1. Say what you want.</b> Format, what it's about, angle, hook, product, customer, plus optional video or image references. Make one, or a batch.</td><td><b>2. Keep working.</b> The card moves through Storyboard → References → Generating → Editing → Completed. A blue ring means it needs you.</td></tr>
<tr><td><img src="docs/media/video-references.png" alt="References" /></td><td><img src="docs/media/video-review.png" alt="Storyboard review" /></td></tr>
<tr><td><b>3. Review the references.</b> Character sheet, product, set. Regenerate, edit with AI, upload or pick from the Library.</td><td><b>4. Edit anything.</b> Every line, scene and prompt is editable by hand or with AI. Every change is versioned, so you can undo.</td></tr>
<tr><td><img src="docs/media/final-video.png" alt="Final video" /></td><td><img src="docs/media/create-table.png" alt="Table view" /></td></tr>
<tr><td><b>5. Approve, and it renders and edits.</b> You see the cost estimate first. QC flags any scene that misses the brief. Download, re-edit with AI, or publish to Meta (paused).</td><td><b>Table view</b> for when you have dozens of videos running.</td></tr>
</table>

<table>
<tr><td width="50%"><img src="docs/media/brain.png" alt="Brain" /></td><td width="50%"><img src="docs/media/library.png" alt="Library" /></td></tr>
<tr><td><b>Brain.</b> Angles, hooks, customers and products, written by the agent from your links and fully editable.</td><td><b>Library.</b> Finished videos, uploads and auto-filed B-roll, reusable in any video.</td></tr>
</table>

---

## Quick start

You need **Node.js 22.5+**, **ffmpeg**, and one agent CLI: [Claude Code](https://docs.claude.com/en/docs/claude-code), [Codex](https://github.com/openai/codex) or Grok CLI.

```bash
git clone https://github.com/peppygalaxy6000/phantom-studio.git
cd phantom-studio
npm install
npm start
```

It opens `http://localhost:3000` and walks you through setup:
1. **Agent:** pick the CLI you already use. It runs on your own subscription, so you don't need an LLM API key.
2. **Generation keys:** add any provider and say what it's for. Built in: KIE.ai, fal.ai, Google (Gemini), OpenAI, ElevenLabs. For anything else, the agent writes the adapter from the provider's docs.
3. **Your brand:** website → brand, products, customers, voice. The agent fills it in and you check it.
4. **First angles and hooks**, then your first video.

📖 **Full guide:** [docs/GUIDE.md](docs/GUIDE.md)

---

## Good to know

- **Costs are yours and shown up front.** Image references cost cents. Video clips cost real money: a 7-second talking clip on Seedance 2.5 via KIE ran about $2.20 in our test. Some providers don't publish prices; those show as "price unknown" until a run reports the real cost.
- **Nothing renders without you.** Storyboard and references wait for your approval. QC flags bad clips but only re-renders them if you tick that option.
- **Everything stays local.** Your brands, keys and media live in `~/PhantomStudio` (change it with `PHANTOM_HOME`).
- **Meta and Shopify are optional.** Files and links are enough.

## Under the hood

Next.js app + a background worker, sharing one SQLite file (Node's built-in `node:sqlite`, no native deps). Agent jobs run your CLI headless in a sandboxed work folder with a small `phantom` tool it calls to read and write studio state. Editing is local ffmpeg. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/TOOL.md](docs/TOOL.md).

```bash
npm run dev        # app + worker with hot reload
npm run preflight  # check Node, ffmpeg, agent CLIs
```

---

<div align="center">
<sub>Open source · made by <a href="https://phantomads.co">Phantom AI</a></sub>
</div>
