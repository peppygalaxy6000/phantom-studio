---
name: song-ad
description: >
  Song-led animated ad. An original song carries the whole sales message (a short story, the
  real villain, the product's difference, the call to action) and the picture is a chain of
  consistent animated shots cut to the measured lyric. Use when the user picks "Song ad", asks for a
  music ad, a jingle ad or a "song-style" ad, in any single animation style.
phantom:
  label: Song ad
  oneLiner: An original song tells the story; every shot shows the line being sung.
  defaultLengthSec: 30
  aspect: "9:16"
  needs: [music, image, image_edit, video_i2v]
  optional: [video_talking, sfx]
  stages: [script, audio, references, storyboard, video, edit, qc]
---

# Song ad

An original song is the ad. It tells a tiny story, names the real cause of the buyer's problem,
says what makes the product different, and ends on one instruction. The picture is a chain of
animated shots, all in ONE locked style, each showing what the line under it says.

Why it works: nobody has to read a script on camera, so the usual AI talking-head problems (bad
lip sync, robotic delivery, mispronounced words) mostly disappear. A song is also remembered, and
with the sound off the captions carry it.

**The one rule everything else follows: the song is made first, and it is the clock.** A voiceover
is elastic; a song has a tempo and bars. Every shot length is *measured* from the finished song,
never guessed and never requested from the video model.

## When to use

- A product with a clear "real villain" (an object, a habit, a hidden cause) and a visible change.
- Cold audiences: the story and the earworm do the stopping.
- Not for: offers that need a long technical explanation (use `zach-d-explainer` or `claymation`),
  or when the user needs a real human face on camera (use `ugc-talking-head`).

## Structure: the story is a misdirect

| beat | share (30 s tier) | job |
|---|---|---|
| 1. Scene | 0-15% | Open INSIDE a moment: "3 a.m. again", "gone by lunch". A person, a place, a time. |
| 2. Escalation | 15-30% | The symptom, physical and sensory. (Dropped in the 30 s tier if time is short.) |
| 3. Misdirect | 30-45% | She blames the WRONG things: her age, the weather, herself. |
| 4. Hook | 45-60% | THE OUTLANDISH HOOK: name the real villain and blame it. Short enough to chant, repeated, and the song's title. |
| 5. Resolution | 60-85% | The product, once, with what makes it DIFFERENT, and the escalation undone in the same words. |
| 6. CTA | 85-100% | One instruction, the offer woven in as a lyric. Instrumental tail = product end card. |

Lengths: **30 s** (short tier, the default) and **60 s** (long tier, keeps Escalation and adds a
second chorus). Under 30 s a three-act story cannot happen. The real length is whatever the song
measures; the storyboard is built on the measurement.

The emotional payoff is **absolution, not the product**: "it was never you, it was the [villain]".
The misdirect is what makes the hook land as relief instead of as a claim.

## Script and lyric rules

1. **Write the script as an ordinary ad first** (problem lived -> the cause -> discovery + why the
   product is different -> brand once, late -> close). Then turn it into rhyming lyrics, keeping
   the key lines, the mechanism words and the brand line as close to verbatim as rhyme allows.
   Lyrics are still ad copy: every claim must be one the brand can make.
2. **The hook blames an OBJECT, never the listener.** "Blame it on the water." A hook that merely
   describes a benefit ("it lasts all day") has failed.
3. **The resolution line must differentiate.** It names what makes this product different from
   everything else in its category (the mechanism, the ingredient, the spec). A line that could
   be sung about a competitor has wasted the most valuable beat in the song.
4. **Sung lines are short**: under ~12 syllables, one idea each, so a listener catches every word.
5. **Hard words**: brand and ingredient names that a music model may mangle get spelled the way they
   sound in the lyric sheet sent to the music model, and checked by ear in the take.
6. **Dialogue-song option**: a second spoken voice interjecting between sung lines ("Wait, what?",
   "Get to the point") makes comedy beats and pre-handles objections. Interjections need no body
   on screen; they get reaction shots.
7. **Hook variants**: write 3 opening lines (different doors into the same story). Each is made as
   a short separate take from the lead song so voice and key match, and cut in at the first word
   of verse 1. One ad per hook.

## The song (stage `audio`)

1. Lyrics + a style prompt to the music model (genre, era, mood, vocal; "clear diction, vocal above
   the instruments, starts singing immediately, no long intro" always helps). No artist names.
2. Make at least 2 takes. **Pick the take where every word is clearly intelligible and the voice
   fits the persona**, not the nicer mix.
3. **Transcribe with word timestamps** and store them in `audio.words`. If a second transcription
   model is available, run it too and diff: transcription models mishear brand and ingredient
   names in different ways, and where they agree is the caption truth. Flag every disagreement for
   the user's ear.
4. Mark the **outro trim point**: AI songs love repeating outros. The edit cuts there.
5. Check the music provider's terms for commercial/advertising use before the ad runs paid.

GATE: the user approves the song (and the lyric sheet with flags) before any picture is made.

## Direction, style and cast

- **Concept**: either the user's idea restated as a concrete film concept, or 2-3 proposals built
  from the song. A pattern that works: ONE cute non-speaking mascot (often the hero ingredient's
  source, coloured like the brand) guides us through **the problem zone rendered as a landscape**:
  walks on it, shows it failing, goes INSIDE it through a cross-section "engine room" where the
  mechanism lives, applies the product, fixes it, celebrates. A human hero works the same way.
- **Style**: one animation style per ad, locked as a STYLE block of concrete visual words (palette,
  surface texture, light quality, shape language, "NOT photoreal") pasted into every prompt.
  Plush-pastel for gentle songs, toy-like 3D for bouncy comedy, claymation for handmade quirk,
  stylised 3D feature animation for drama. Ask politely for "3D animation" and you get
  photoreal-with-nice-lighting: the style words must be maximalist ("oversized eyes, simplified
  skin, NOT photorealistic, NOT a real person").
- **Cast**: ONE hero unless the song is a true duet. Every extra face multiplies drift. A
  recurring prop on the face (glasses) keeps a character recognisable when expressions change.

GATE: direction + style + cast approved in writing before any pixels.

## Reference images (stage `references`)

Four anchors that every later image inherits from. Show them; do not describe them.

1. **Character sheet**: one image, three poses (front, side-profile action, proud pose), identical
   design, plain background, colour named in words that cannot drift ("clear bubblegum pink,
   belly lighter creamy pink, NOT silver, NOT grey"). The sheet decides the look: a photoreal
   portrait yields a photoreal ad however often the prompt says "cartoon".
2. **World anchor**: one master still defining the whole look, with **no uninvited characters** (a
   stray creature here propagates into every child). A broken anchor is never pushed forward.
3. **Product lock, branded**: the real product photo stylised ONCE into the film's look via
   image edit, **wearing its real label**. The label is the only text allowed anywhere in the
   film. Quote the exact strings; spell failure-prone words letter by letter; "all text appears
   exactly once, front face only, no mirrored or doubled letters". Zoom-audit at full resolution,
   letter by letter. Re-roll until perfect.
4. **Mechanism set**: the cross-section / engine room where the cause and the fix happen, as cozy
   literal objects (a mesh as knitted yarn, cushions as velvet pillows, one already failing).

GATE: the user approves the anchors (or names swaps).

## Storyboard (stage `storyboard`)

One row per lyric line plus instrumental bars. In addition to the shared schema, each scene has
`lyric` (the exact sung words), `sings` (true only for an on-camera singing shot, see below) and
`parents` (which anchors the still is derived from).

Laws:
- **Line intent**: the shot shows what the line SAYS. "Sweating through the sheets" = she is
  sweating through the sheets. Someone watching muted should follow the story from pictures alone.
- Interjection lines get reaction shots. Chorus repeats get the same MOTIF with variation, never
  the identical shot.
- **The product must be USED on camera**: an application moment (the hero physically uses it on
  the named problem), not just held up.
- **Before/after on the same framing, never split-screen**: the AFTER still is derived from the
  BEFORE still ("identical scene and every detail, with ONE change"), so the change plays in one
  continuous scene.
- **Change reads through surface quality**: dull -> glowing, rough -> smooth, dips level out. Never
  inflating, bulging or rising above the surroundings.
- **The brand lyric line has the branded product on screen.**
- The strongest visual lives in the first 2 seconds.
- Outlandish devices that work: glowing anatomy seen through the body, the villain object
  personified under a spotlight, scale breaks, a stage-performance shot, a before/after mirror.

Generate every shot as a **numbered still** (S01, S02... in timeline order) from its parents by image
edit, all at once. Guard block on every still: nobody else in frame, no other creatures, no
readable text anywhere except the product label kept exactly as the reference, real object weight,
nothing floating. Keep derivation chains at most 2 deep from an anchor.

Self-audit on a small contact sheet (small renders expose drift), fix your own fails, then present
the numbered sheet. GATE: the user says "good to go" or "redo S12 (why)". Re-roll exactly those.
Never renumber.

## Video prompts (stage `video`)

Best model type: an **image-to-video model** that holds a stylised start frame well (Kling 3.x,
Seedance 2.x, Veo 3.x). One clip per still.

Recipe for every clip:

```
HOLD: [STYLE block] held exactly as the start frame; light unchanged; no morphing, no new
characters, no text appearing; the label stays exactly as the start frame.
MOTION: <ONE motion, e.g. "the mascot presses the dropper; one golden drop falls and sinks into
the surface, leaving a soft glow">.
CAMERA: <plain words: "slow push-in on the mascot's face" / "locked and calm">.
SOUND: <one diegetic cue: "a soft drip">.
```

- **Sound generation ON** if the model offers it (silent generations often move worse); the song
  replaces the audio in the edit anyway.
- **Named bans beat generic bans.** The model improvises on anything unpinned (skies become
  curtains, hollows tear open, characters float). When a mutation appears, re-roll naming it:
  "the sky stays a sky, no curtains". "No morphing" alone does nothing.
- **Pilot first**: 3-4 clips testing different muscles (the hook/character shot, a world shot, one
  product application with the label legible through motion, one before->after change animated
  from the before still). User verdict on motion, then batch the rest.
- **Late-clip drift is normal.** If the first seconds are clean and the tail wanders, do NOT
  re-roll; record the clean span ("use first 2.5 s") in `scenes[].notes`.
- **Nothing stays still.** Every slot in the final cut must be a moving clip. Before/after holds,
  the mechanism master, the end card: each gets an ambient-motion clip (light shifts, texture
  breathes, motes drift, very slow camera) plus a state guard ("the skin does NOT change";
  "the label stays exactly as the start frame"). A still image or a slow zoom on a still between
  living clips reads as a frozen photo and cheapens the whole ad.

**Optional singing shot** (needs `video_talking` with an audio reference): for one hero shot per
section, pass the exact song slice as the audio reference and name it as the timing source
("the attached audio is the timing source; she sings it"). Never write a timestamp into a prompt:
"she sings at 0.4 s" gets a mouth moving at whatever rhythm the model likes. Prove lip-follow on
one short clip before relying on it. Default is no lip sync: the singer is the narrator.

Present numbered clip audit sheets (about 1 frame per second). Same loop: "good to go" or
"redo clip 7".

## Edit (stage `edit`)

- **The song is the master audio.** Clip sound off (or far underneath). Lay the song first.
- Each shot enters on its line (within ~0.3 s feels natural); long notes hold longer;
  instrumental bars carry montage beats; trim notes from the audit are applied.
- No visible re-use: a clip may appear twice only as two clearly different spans.
- Cut the outro at the planned point: video fade plus a longer audio fade. The final shot is the
  product in-world (hero/end-card clip), with the CTA text over it if the user wants one.
- **Opening promise card**: an optional white card over the first ~3-4 s stating the promise in
  plain words, for sound-off viewers.
- **Captions** (from truth-passed lyric text only, never inside images):
  TikTok-native and small. Bold sans, normal case, about 58 px on a 1080x1920 frame, white with a
  thin black outline and a soft shadow, **the active word in yellow**, at most 3 words on screen,
  no big coloured box. Default position ~68% down the frame; **move them to a clear zone (top
  ~15%) on any shot that shows the product**, so they never cover the product or the reveal.
  Word windows come from `audio.words`. Burn captions onto the finished cut, not per clip.
- Verify with a one-frame-per-scene contact sheet with the lyric overlaid on each frame: every
  line on its intended shot.
- **Motion audit on the render**: for each scene, take two frames ~1.5 s apart and diff them.
  Near-identical = a still slipped through. Animate that source, re-render, re-check.

Hook versions: the same body, the hook take cut in at verse 1's first word. Name them
`<ad>-H1`, `-H2`, `-H3`.

## QC checklist

- [ ] Song: every word intelligible; brand and ingredient names pronounced right (checked by ear).
- [ ] Captions match the truth-passed lyrics word for word; no caption covers the product.
- [ ] Every lyric line is on a shot that shows its meaning (contact sheet with lyrics).
- [ ] One style throughout; the hero is the same character in every shot (same colours, same face).
- [ ] The product appears with its real label, spelled right, never mirrored or doubled.
- [ ] The product is used on camera; the brand line has the product on screen.
- [ ] Before/after is the same framing and reads as quality change, not bulging.
- [ ] No readable text anywhere except the label and the edit's captions/cards.
- [ ] Every scene moves (frame-diff motion audit passed); no stills, no slow-zoom photos.
- [ ] Outro trimmed; ends on the product in-world; no dead air.
- [ ] Every claim in the lyrics is one the brand can make (Brain do/don't rules).
- [ ] 1080x1920, 30 fps, H.264, AAC; length matches the song after trim.

## Common failures and fixes

| failure | fix |
|---|---|
| Hook describes a benefit instead of blaming something | Rewrite: name the object/cause and blame it; make it the title. |
| The ad looks photoreal though the prompt says cartoon | The character sheet decides the look. Remake the sheet in the style first. |
| Label garbled, mirrored ghost of the brand, doubled letter | Re-roll the product lock; quote exact strings, spell hard words, "text exactly once, front face only". Zoom-audit. |
| A stray creature or person keeps appearing | It is in an anchor. Fix the anchor; regenerate its children. |
| Clip invents things (curtains, glass bottles, floating) | Re-roll naming the observed mutation as a ban. |
| Tail of a clip drifts | Keep the clean span; do not pay for a re-roll. |
| A frozen photo between clips | Animate it with an ambient-motion clip + state guard. |
| Captions sit on the product reveal | Move captions to the top band on product shots. |
| Lyric caption wrong on a brand name | Use the two-model diff; trust only agreed words; listen to the rest. |
| Music model added verses or repeated sections | "No added verses, no repeated sections, clean ending" in the style; regenerate. |

## Worked example

See `references/example.md` (a fictional shower-filter brand, 30 s tier, full lyric sheet,
anchors, storyboard rows and prompts).
