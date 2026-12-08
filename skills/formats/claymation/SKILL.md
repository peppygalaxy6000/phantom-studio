---
name: claymation
description: >
  Narrated claymation story ad in the Aardman/Laika stop-motion look: a quirky narrator tells the
  story of one sculpted plasticine character who meets a problem, learns its hidden cause (shown
  as a literal miniature "factory" inside the body or object), finds the product and changes.
  Voiceover is made first and sets every shot's timing. Use for "claymation", "stop-motion",
  "Aardman-style" or "clay" ads, and for products whose mechanism needs explaining.
phantom:
  label: Claymation story
  oneLiner: A narrated stop-motion clay story with a miniature mechanism world inside.
  defaultLengthSec: 75
  aspect: "9:16"
  needs: [tts, image, image_edit, video_i2v]
  optional: [music, sfx]
  stages: [script, audio, references, storyboard, video, edit, qc]
---

# Claymation story

A warm, slightly quirky narrator tells a story about a hand-sculpted clay character in a
miniature handmade world. Halfway through, the camera dives *inside* (into the skin, the gut, the
engine, the soil) where the mechanism is built as a literal miniature set with tiny clay workers.
The product enters as the fix, the character changes, and the ad closes on the offer.

The look is the hook: it reads as a short film, not an ad, and clay makes a mechanism easy to
show without a medical diagram.

## When to use

- Products with a mechanism worth explaining (supplements, skincare, cleaning, garden, pet, home).
- Older audiences and story-driven feeds; long watch times (60-120 s) are normal for this format.
- Not for: a fast 15 s hook test (use `reel-7s`), or when a real human face must sell it.

## What "claymation" means here

Anchor every image on these traits (the STYLE LOCK below pastes them everywhere):

- Hand-sculpted plasticine with visible fingerprints, small pits, tool-pressed lines, slightly
  uneven handmade edges; matte-to-satin clay, never wet or glossy.
- Characters with big heads (about a quarter of body height), large round eyes under separate clay
  eyelids, sculpted eyebrow strands, hair as one clay mass with cut strand grooves, chunky rounded
  hands with five fingers.
- Real knit and felt fabric, wooden and ceramic miniature props with hand-painted finishes.
- Warm practical light for home scenes; cool flat light for "problem" moments; shallow depth of
  field that sells the miniature set.

**Words that break the look** (never use in image or video prompts): Pixar, 3D rendered, CGI,
digital, anime, cel-shaded, 2D, illustration, photorealistic, live action, smooth render,
subsurface scattering, ray-traced. Many video models also degrade on hype words; avoid
"cinematic", "professional", "stunning", "8k", "studio", "perfect".

Motion plays smooth by default (that is how AI clay ads look). If the user wants real stop-motion
judder, add it in post by dropping to 12 fps and back to 24 (`fps=12,fps=24`); never ask the video
model for judder, it breaks the look.

## Structure (8 beats; a 5-beat short drops 3, 4 and 5)

| beat | share | job | on screen |
|---|---|---|---|
| 1. Setup | 0-8% | Introduce the hero by name and one defining trait, in their everyday world. | Hero in the home set; a proud or ordinary moment. |
| 2. Inciting moment | 8-15% | The hero notices the problem. | Close-up: the mirror, the scale, the sound; a small reaction. |
| 3. Social moment | 15-25% | Someone else notices (often unintentionally). | Two-shot with a friend or family member; one short line. |
| 4. Broken loop | 25-35% | What they tried, and why it failed (the products "everyone online swore by"). | Unbranded failed products: a fizzy drink that foams over, a tea that sends her running. Quiet despair beat at the end. |
| 5. Mechanism | 35-60% | The hidden cause, then how the fix works, as a miniature world inside. | Camera dives in; the factory/garden/workshop with a tiny clay crew; the problem shown literally; the ingredients arrive as glowing clay objects and the crew rebuilds. |
| 6. Why nobody else | 60-68% | (optional) Why most products skip this. | The crew at a shelf of cheap jars, or the costly source being harvested. |
| 7. Discovery + transformation | 68-88% | The hero gets the product (often from a friend), checks the label, uses it, changes. | Product handed over; label close-up; daily use; the "after" hero. |
| 8. Future pace + offer | 88-100% | The life after, the offer, one CTA. | The after-hero hears a compliment; product end card on the home counter. |

The narration follows the arc; character dialogue is sparse (one short line per character, e.g.
"Are you alright? You look so uncomfortable.").

## Script rules

- **Third-person narrator**, warm storytelling, a slight smile in the voice, mid-pace. Uses the
  hero's name ("This is Hana."). Grade 4-5 words. Numbers and ingredient names written as they
  should be spoken ("two hundred milligrams").
- **Open on the hero in a specific moment** that hints at the change to come, then turn with "But
  lately...". The first sentence must make you want the second.
- **Order of revelation**: the problem lived -> what they tried -> the real cause -> the fix's
  mechanism -> the product -> the change -> the offer. Never give the solution before the cause.
- **The mechanism is one literal metaphor**, kept for the whole section: "a garden in your gut",
  "a workshop inside the engine", "a crew of builders in the wall". Each ingredient gets a job in that
  world.
- The brand is named once or twice, late. Spell it phonetically for the TTS if needed.
- Every claim comes from the Brain. The failed alternatives stay unbranded.
- Hook variants: the first narrator line + the first shot. Write 3.

## Audio first (stage `audio`)

The voiceover is generated externally (TTS) **before** any video, and it is the clock.

1. One voice for the whole ad (a warm storyteller). Character lines are separate TTS renders with
   their own voices, placed at their beats.
2. Measure the file; transcribe with word timestamps into `audio.words`; check every name and
   number by ear.
3. Light pacing: a slightly slower narrator (e.g. 0.9-0.95x speed with pitch kept) often reads
   warmer; natural pauses at sentence ends.
4. The video model never speaks the narration: no "Narrator:" lines in video prompts. In-model
   narration gives a different voice per clip and locks pacing to the model.

## Reference images (stage `references`)

Make **sheets**, not single pictures. Each sheet is attached to the video generations as an
identity or design reference.

| kind | what | notes |
|---|---|---|
| Cast sheet | Turnaround of one character on plain warm light-grey: full-body front, 3/4, profile, back in a row, plus a row of 3 head close-ups with the expressions the story needs. | One sheet per character. The style paragraph first, then the character paragraph. |
| "After" cast sheet | The same hero, changed (glow, posture, colour in the cheeks), derived from the first sheet by image edit. | Keeps the face; changes only the state. |
| Set plates | Each location as an EMPTY miniature tabletop set, wide, eye level, no people, no text. | Home sets (bathroom, kitchen), the social set, the mechanism set. |
| Mechanism set | The cross-section world (e.g. the gut as a terraced garden in a soft pink tunnel, some rows overgrown; or a wall whose mortar is crumbling). | Built so it can show both "failing" and "fixed". |
| Crew sheet | The tiny workers of the mechanism world (gardeners in straw hats, builders in hard hats, etc.). | Same character-sheet rules. |
| Prop sheets | Failed alternatives (plain, unbranded, no writing) and story props. | "no logo, no writing". |
| Product | The real product, label exact. | Usually best kept looking like the real product (a sharp real bottle on a clay counter reads as "this is real"), or a clay-stylised version that keeps the label exact. Zoom-audit the label. |

Every sheet prompt starts with the same STYLE LOCK:

```
Handmade claymation, Aardman and Laika stop-motion quality: sculpted from matte-to-satin
plasticine with a soft sheen, faint fingerprints, small pits and tool-pressed lines, slightly
uneven handmade edges. Characters have big heads (about a quarter of the body height), large round
eyes with separate rounded clay eyelids, sculpted eyebrow strands, hair as one clay mass with cut
strand grooves, chunky rounded hands with five fingers.
```

then the sheet type ("Character turnaround sheet in one image on a plain warm light-grey
backdrop, even soft light, every part sharp, no text, no labels, no numbers... Only this one
character, the same in every view.") then the specifics. Name the before state in the
character paragraph when the story starts there ("a slightly puffed tummy under the apron, tired eyes,
shoulders a little slumped"), so the after-sheet has something to change.

GATE: the user approves every sheet before any video.

## Storyboard (stage `storyboard`)

Group the narration into **sections** of 8-20 s, each one location or one continuous idea, and each
section into **shots** of 1-5 s, one per narration phrase. A shot row:

```
SH05  2.6-5.8 s (0:13.20)  "Are you alright? You look so uncomfortable."
Close-up on the sister in three-quarter view. The sister looks at Hana with worry, brow knitted,
head tilted; her lips stay closed. Setting: same location as before (the living room).
```

- Times inside a section come from the measured VO; the section asks the model for a little more
  than it needs (e.g. 13 s for an 11.4 s section) and the edit trims.
- Each shot: shot size + camera move, then the action (what the line SAYS, shown literally), then
  the setting (full description the first time in a section, "same location as before" after) and
  the light when it changes the mood (cool flat light in problem scenes, golden light after).
- When a line is spoken by an on-screen character but voiced by TTS, keep their lips closed or
  barely moving ("her lips stay closed"): there is no lip sync in this format.
- Mirrors: say "only one Hana in the room and exactly one reflection in the mirror"; mirrors love
  to multiply people.
- The product appears with its label to camera on the brand line, and is USED on screen.

## Video prompts (stage `video`)

Best model type: a **reference-image video model that can cut between several shots inside one
generation** (Seedance 2.x reference mode), or, for one shot per clip, any image-to-video model
(Kling 3.x, Veo 3.x) from an approved start frame.

**Section prompt (multi-shot, reference mode)**:

```
@Image1 is the character sheet: first from the left, Hana, the heroine: <one-line state>.
Use @Image1 only as the identity reference for this character: never show the sheet itself, its
plain backdrop or the character standing in a row.
@Image2 is the location reference for Hana's bathroom: use it only as the design reference for
this place (layout, furniture, colours, materials) whenever a shot is set there; frame it freely
with each shot's own camera and lighting, and never show @Image2 itself as a still frame.
Shot 1 (0.0-3.8 s): Medium shot, slow push-in. <action>. Setting: <full description>. Lighting:
<source and mood>.
Shot 2 (3.8-7.6 s): Medium wide, static. <action>. Setting: same location as before.
...
Stop-motion claymation film aesthetic, hand-sculpted plasticine, matte clay, real knit fabric,
shallow miniature-set depth of field. Ambient sound only: <room tone, one or two foley cues>.
No narration, no dialogue, no music, no subtitles or on-screen text.
```

- Every attached image gets one explicit role and the "never show the sheet itself" guard.
- At most ~5 reference images per generation; only the sheets that section uses.
- One clear action per shot. Hands are described as contact ("two fingertips rest on her cheek"),
  not as gestures.
- Per-shot fallback (single-shot i2v): HOLD the start frame's style and identity, ONE motion,
  camera language, ambient sound, and a constraint line naming what must stay unchanged (the
  hair strands, the knit, the label).

Pilot the first two sections, review, then render the rest in parallel.

## Edit (stage `edit`)

- **VO is the master track**; clips are cut to the shot times from the measured VO. **No dead
  space**: about 0.25 s of lead-in before a line and 0.25 s after it at most; trim clips to fit
  rather than letting them run silent. Never speed up the VO to fit a clip; split the line or
  regenerate the section longer.
- A soft music bed under the narration (low, about 0.15-0.25 of the VO level), fading out on the
  end card. Ambient SFX from the clips can sit underneath.
- **Captions**: one or two words at a time, bold white all-caps with a thick black stroke, centred
  just above the middle of the frame, timed to the word timestamps (re-transcribe the final mix;
  timings shift after trimming). **Move captions off the product and its logo**: on product shots
  put them above or below the pack.
- **Ingredient callouts**: on the label/ingredients beat, small clean icons (or clay-styled
  ingredient objects) can float around the product as each is named. Graphics are added in the
  edit, never generated inside the clip.
- End on the product in the hero's home set, label sharp, with the offer as on-screen text if the
  user wants it.

## QC checklist

- [ ] Every frame reads as clay: fingerprints, matte surfaces, knit; nothing smooth-CGI or photoreal (except the real product if chosen).
- [ ] The hero is the same character in every section (face, hair, outfit); the after-state matches the after sheet.
- [ ] Each location looks the same every time it returns (compare to the set plate).
- [ ] No sheet leaked into the video (no grey backdrop, no characters standing in a row, no duplicates).
- [ ] Mirrors show exactly one reflection; no extra people.
- [ ] Failed alternatives are unbranded; the product label is exact and legible on the brand line.
- [ ] Every narration phrase is on the shot that shows it; no shot runs silent beyond 0.25 s.
- [ ] Captions match the VO word for word and never cover the product or logo.
- [ ] Names and numbers in the VO pronounced right.
- [ ] Claims match the Brain; the offer and guarantee are real.

## Common failures and fixes

| failure | fix |
|---|---|
| Clay flattens into smooth 3D on close-ups | Paste the STYLE LOCK verbatim; add the material lines (fingerprints, tool marks); remove any hype word. |
| The sheet appears in the video (grey backdrop, row of characters) | Add the role guard to every image; remove unused images. |
| Faces drift between sections | One cast sheet per character, attached every time the character appears; restate the outfit in words. |
| Mirror shows two heroes | "only one hero in the room and exactly one reflection"; over-the-shoulder framing. |
| The mechanism world is confusing | One metaphor only; each ingredient one visible job; show failing first, then fixed. |
| Dead air between lines | Trim clips to VO + 0.5 s; or add words to the VO line if the motion needs the time. |
| Captions cover the product logo | Move them to a clear zone on every product shot; frame-check before delivery. |
| TTS mispronounces the brand | Write it phonetically in the VO text; re-render only that line. |

## Worked example

See `references/example.md` (a fictional gut-health gummy, 75 s, 9 sections).
