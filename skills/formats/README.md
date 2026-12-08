# Format skills

A **format** is one kind of ad: a song ad, a talking-head UGC ad, a claymation story. Each format is a
folder in `skills/formats/<slug>/`, and the agent reads it when it turns a brand Brain and a brief
into a finished video.

Every format takes the same inputs and produces the same outputs, so the board can treat all
formats alike:

```
IN   Brain (brand, products, ICP/personas, angles & hooks, voice, do/don't rules)
     + brief (product, angle/hook, length, notes)
     + optional video / image references
OUT  script -> storyboard (scenes) -> reference images -> per-scene video prompts
     -> edit / assembly instructions -> QC checklist -> finished 9:16 MP4
```

The format skill is where the craft lives: the structure that makes this kind of ad work, the rules
that keep the AI models from failing, and what "good" looks like.

## Built-in formats

| slug | label | default length | needs |
|---|---|---|---|
| `claymation` | Claymation story | 75 s | tts, image, image_edit, video_i2v |
| `drama-skit` | Drama / skit | 90 s | image, image_edit, video_talking |
| `reel-7s` | 7-second reel (batch) | 7 s | image, image_edit, video_talking |
| `skeleton-progression` | Skeleton progression | 45 s | tts, image, image_edit, video_i2v |
| `song-ad` | Song ad | 30 s | music, image, image_edit, video_i2v |
| `ugc-talking-head` | UGC talking head | 30 s | image, image_edit, video_talking |
| `visual-metaphor` | Visual metaphor story | 45 s | tts, image, image_edit, video_i2v |
| `vox-paper-explainer` | Paper-collage explainer (Vox style) | 45 s | tts, image, image_edit, video_i2v |
| `whiteboard-explainer` | Whiteboard / chalkboard explainer | 60 s | tts, image, image_edit, video_i2v |
| `zach-d-explainer` | Fast-cut explainer (Zach D style) | 60 s | tts, image, image_edit, video_i2v |

## Folder layout

```
skills/formats/<slug>/
  SKILL.md            required: frontmatter + the method
  references/*.md     optional: longer material the agent reads when it needs it
                      (prompt libraries, worked examples, edit specs)
```

`<slug>` is lowercase with dashes (`song-ad`, `ugc-talking-head`). It must match `name` in the
frontmatter.

## The frontmatter contract

`SKILL.md` starts with YAML frontmatter. The app reads it to show the format in the "New video"
popup and to check the user has the API keys it needs.

```yaml
---
name: song-ad                      # = folder name
description: >                     # when the agent should use this format (1-3 sentences)
  Original song carries the whole sales message over a chain of animated shots...
phantom:
  label: Song ad                   # shown in the format picker
  oneLiner: An original song tells the story; the picture follows every line.
  defaultLengthSec: 30             # pre-filled length in the New video popup
  aspect: "9:16"                   # all formats ship vertical by default
  needs: [music, image, image_edit, video_i2v]      # capabilities that MUST be keyed
  optional: [video_talking, sfx]                     # used when available, never required
  stages: [script, audio, references, storyboard, video, edit, qc]
---
```

### `needs` / `optional` vocabulary

| capability | means | examples of providers/models |
|---|---|---|
| `image` | text-to-image | GPT Image, Nano Banana, Flux, Seedream |
| `image_edit` | image-to-image with 1+ reference images (keeps a face/product) | GPT Image edit, Nano Banana edit |
| `video_t2v` | text-to-video, no start frame | Veo, Kling, Seedance |
| `video_i2v` | image-to-video from a start frame (some take an end frame or several reference images) | Kling 3.x, Seedance 2.x, Veo 3.x, MiniMax |
| `video_talking` | video with native audio: the character speaks the line in sync | Seedance 2.x, Veo 3.x |
| `tts` | text-to-speech voiceover | ElevenLabs, OpenAI TTS |
| `music` | song or music bed generation | Suno, Eleven Music, Udio, or a track the user owns |
| `sfx` | sound effects | ElevenLabs sound effects |

The app greys out a format when a `needs` capability has no key, and says which one is missing.

### `stages` vocabulary

The board columns are Storyboard -> References -> Generating videos -> Editing -> Completed. A format
lists the stages it uses, in order:

| stage | output | board column |
|---|---|---|
| `script` | the script (+ hook variants) | Storyboard |
| `audio` | the timing master made first: a song, or a voiceover, with word timings | Storyboard |
| `storyboard` | the scene list (schema below) | Storyboard |
| `references` | character/actor sheets, product shots, sets, props | References (pauses for approval) |
| `video` | one generation per scene or section | Generating videos |
| `edit` | the assembled cut: captions, music, overlays | Editing |
| `qc` | the checklist run against the finished file | Editing -> Completed |

Put `audio` before `storyboard` when the audio sets the timing (song ads, narrated ads). Put it
after `video` (or leave it out) when the video model speaks the lines itself.

## Body: what a good format skill contains

Write these sections. The built-in formats are the examples to copy.

1. **When to use** (and when not to).
2. **Structure**: the beats, with timings or shares of the runtime.
3. **Script rules and hook rules**.
4. **Storyboard expectations**: anything this format adds to or changes in the schema below.
5. **Reference-image method**: what sheets to make, in what order, and how they are reused.
6. **Prompt patterns per scene**: provider-agnostic, but say which model *types* do best.
7. **Editing and caption rules**.
8. **QC checklist**: checks a machine or a person can actually run.
9. **Common failures and fixes**.
10. **One fully worked example** for a fictional brand (in `references/example.md` if it is long).

Write rules as things that are true or false ("the brand is named once, in the resolution beat"),
not as vibes ("make it engaging"). Every rule should exist because something failed without it.

## The storyboard schema (shared by every format)

The agent writes the storyboard as JSON. Formats may add fields; they may not remove these.

```json
{
  "format": "song-ad",
  "lengthSec": 30,
  "hooks": [
    { "id": "H1", "spoken": "...", "onScreen": "...", "visual": "..." }
  ],
  "script": "full script / lyrics / VO text, exactly as it will be heard",
  "audio": {
    "kind": "song | vo | native",
    "file": "audio/song.mp3",
    "words": [{ "w": "Blame", "start": 0.42, "end": 0.71 }]
  },
  "references": [
    {
      "id": "CAST_ROSA",
      "kind": "character | product | set | prop",
      "prompt": "...",
      "from": ["product/photo1.jpg"],
      "file": null,
      "approved": false
    }
  ],
  "scenes": [
    {
      "id": "S01",
      "start": 0.0,
      "end": 3.2,
      "shot": "Medium close-up, slow push-in. She ...",
      "dialogue": "line spoken on camera (native audio), or empty",
      "vo": "voiceover / sung line under this scene, or empty",
      "onScreenText": "hook card / big number / label, or empty (captions are separate)",
      "refs": ["CAST_ROSA", "SET_KITCHEN"],
      "imagePrompt": "start-frame prompt, if this scene uses one",
      "videoPrompt": "the prompt sent to the video model",
      "capability": "video_i2v",
      "genSec": 5,
      "notes": "trim/keep notes, e.g. use first 2.5 s"
    }
  ],
  "edit": {
    "captions": { "style": "...", "wordsPerGroup": 3, "y": 0.68 },
    "music": { "file": null, "volume": 0.2 },
    "overlays": [],
    "endHoldSec": 1.0
  },
  "qc": [{ "check": "...", "pass": null }]
}
```

Rules that hold for every format:

- `start`/`end` come from **measured** audio when the format makes audio first. Never guess a
  timing you can measure.
- `scenes[].id` never changes once shown to the user, so "redo S07" always means the same shot.
- `genSec` is what you ask the model for; `end - start` is what the edit uses. Ask for the model's
  shortest length that covers the scene, and trim in the edit.
- No text is rendered inside generated images or clips except a real product label. Captions and
  overlays are added in the edit.
- 9:16, 1080x1920, H.264, 30 fps, AAC for the delivered file unless the user asks otherwise.

## Adding your own format ("Add format")

Two ways:

1. **Describe it.** Type what the format is ("a fake news segment where an anchor reports on the
   product"), and optionally attach example ads. The agent drafts a `SKILL.md` in this shape and
   shows it to you before saving.
2. **Upload files.** Drop in a `SKILL.md` (and any `references/*.md`). The app checks the
   frontmatter: `name` matches the folder, `phantom.label`, `oneLiner`, `defaultLengthSec`,
   `aspect`, `needs` and `stages` are present, and every capability and stage is from the lists
   above. Unknown keys are kept and ignored.

Test a new format with one short video before you run it at volume. Write what went wrong back
into the skill's "Common failures" section, so the next video does not repeat it.
