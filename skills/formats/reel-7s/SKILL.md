---
name: reel-7s
description: >
  7-second UGC reel made in batches: one consistent AI creator holds the product in a real-looking
  setting, says one short line straight to camera, and a TikTok-native hook sits burned in at the
  top. One request makes N unique ads (different hook archetype, scene and opening words each),
  built for cheap, fast hook testing. Use for "7s reels", "hook tests", "a batch of short UGC ads".
phantom:
  label: 7-second reel (batch)
  oneLiner: N unique 7 s creator clips, one line + one top hook each, for hook testing.
  defaultLengthSec: 7
  aspect: "9:16"
  needs: [image, image_edit, video_talking]
  optional: [tts, video_i2v]
  stages: [script, references, storyboard, video, edit, qc]
---

# 7-second reel (batch)

A ~7-second vertical clip: a consistent creator holds the product in a lived-in place, says ONE
line (12-16 words) to camera, and a hook overlay (3-8 words) sits at the top for the whole clip.
The unit of work is a **batch**: one brief produces N ads (default 10; 20 for a real test) that
differ in hook archetype, scene and opening words, so the test tells you which hook wins.

Why it works: the first second decides the scroll. A 7 s ad is almost all first second; it is
cheap enough to test many openings against each other, and the winners tell you what the longer
ads should open with.

## When to use

- Testing hooks and angles quickly; filling a test campaign with variety.
- Products that read in a glance in someone's hand (beauty, fragrance, drinks, snacks, gadgets).
- Not for: anything that needs explaining (use `ugc-talking-head`, `zach-d-explainer`).

## One ad, beat by beat (7 s)

| time | what happens |
|---|---|
| 0.0 s | First frame: the creator already holding the product, mid-gesture, eye contact. The overlay is on from frame 1. Speech starts on the first frame. |
| 0-2 s | The first 4-6 spoken words are the verbal hook (matching the archetype). |
| 2-5 s | The product is named or clearly shown; label toward camera for at least 2 s. |
| 5-6.5 s | A short CTA ("Link's below."). |
| 6.5-7.5 s | Holds eye contact with the product visible and a knowing smile. End. |

## Batch planning

1. **Angles**: the brief's angle, or 2-4 angles from the Brain (each angle gets several ads, so one
   bad execution cannot kill a good angle).
2. **Hook archetypes**: assign distinct archetypes across the batch from `references/hooks.md`.
   Never repeat an archetype until every eligible one is used once, and a repeat must use a
   different angle. `urgency` only with a real scarcity fact; `dupe` only with a real price anchor
   or competitor.
3. **Scenes**: distinct scenes from `references/scenes.md`, matched to the product category and
   the creator's vibe.
4. **Camera mode**, balanced across the batch (each at least ~35%):
   - **Selfie POV**: phone at arm's length, slightly above eye level, subtle hand shake, the free
     hand holds the product.
   - **Candid aware**: phone propped on a surface in the scene at chest height, static, both hands
     free to show the product.
5. **Outfit**: one line per ad from the creator's wardrobe palette + the scene's hint; no two ads
   for the same creator share an outfit line.

### Uniqueness rules (reject and rewrite the slot if any hold)

- Two overlays too similar (same idea or most of the same words).
- Two spoken lines with the same first two words.
- An overlay that repeats a hook this product already used recently.
- Spoken line longer than ~6.4 s when read (words / 2.5).
- Any banned claim or banned word (from the Brain's do/don't, plus the global list below).

## Copy rules (per ad)

Write **3 candidates per slot**, score them, keep the best.

- **Overlay text**: 3-8 words, readable in under 1.5 s, sentence case or lowercase, no hashtags,
  no brand-speak, at most one emoji. It opens a loop the video closes. Concrete nouns and numbers
  over adjectives. Works with the sound off.
- **Overlay and spoken line say different things** and reinforce each other.
- **Spoken line**: 12-16 words. The first 4-6 words carry the verbal hook. The product is named or
  clearly described. Ends with a short CTA. Contractions, one idea, plain words, reads like a text
  to a friend.
- **Visual action**: the product is in frame in the first second; one simple action with it.
- Only facts from the Brain: never invent proof, prices, stock status or reviews.
- Global banned words: game-changer, revolutionary, unlock, elevate, must-have, holy grail,
  "obsessed with this product", "in today's video".

### The hook judge (score each candidate 1-5; keep it if total >= 24/30 and nothing below 3)

| criterion | question |
|---|---|
| Scroll-stop | Would the persona pause within 1 second? |
| Clarity | Understood instantly on a phone, sound off? |
| Curiosity | Does it open a loop the viewer needs closed? |
| Specificity | A concrete detail, number or situation? |
| Native feel | Reads like a creator's caption, not an ad? |
| Relevance | Tied to the angle, the persona's pains/desires and the product? |

Regenerate a failing slot up to twice, then keep the best and flag it `low_hook_score`.

## Reference images (stage `references`)

1. **The creator** (once, reused for every ad and every future batch): a locked appearance
   paragraph (age, hair colour and length, eye colour, brow shape, skin tone, build, one signature
   accessory), a hero portrait (9:16, iPhone realism, natural skin texture, real place and
   practical light, no retouching) and a sheet of ~9 angles/expressions (3/4 left and right,
   profile, close-up, smiling, mid-word, holding a generic object, seated, full body). A voice
   description, used word for word in every ad (or one TTS voice id if the pipeline uses TTS).
2. **Product**: the primary clean product photo (and a second angle if the label wraps).
3. **Keyframe per ad** (image edit, 9:16): hero + the 2 sheet images closest to the camera mode +
   the product photo. Prompt = locked appearance + outfit + scene description + camera mode +
   "holding the product from the reference, label facing camera, shape, colour and label exactly
   as in the reference". Check: product faithful, creator matches, no extra text. Regenerate up to
   twice.

GATE: the creator (first batch only) and the batch brief (all overlays, lines, scenes, keyframes)
are approved before any video. Pilot 2 ads for a new product or creator, then render the rest.

## Video prompt (stage `video`)

Best model type: **a native-audio talking video model from a start frame (Veo 3.x, Seedance 2.x)**.
If the account has no native audio: TTS the line first, generate the clip "speaking naturally",
then lip-sync it to the TTS audio; or drive a talking-avatar model from the keyframe + TTS.

Duration: ask for 7-8 s (the nearest valid length at or above 7). Fill this template from the slot;
nothing else goes in.

```
CAMERA MODE: {Selfie POV | Candid aware}
DESCRIPTION: A {mode description} shot of {creator name}, {creator label}, in {scene}, holding
the product from the reference and talking to camera. Candid cameraphone aesthetic, UGC creator.
STYLE: Photorealistic, UGC, cameraphone realism, candid TikTok vlog look, slightly imperfect
framing.
CAMERA: {mode block}. No zoom, no push-in, no reframing, no transitions, no cuts.
LIGHTING: Matches the reference frame exactly.
SCENE: {scene description}
CHARACTER APPEARANCE: {locked appearance paragraph, verbatim}
OUTFIT: {outfit line}
PRODUCT: The product from the reference stays in hand for the whole clip, label toward camera for
at least 2 seconds. Shape, colour and label match the reference exactly. It never morphs,
duplicates or disappears.
PROP INTERACTION: {visual action}
DELIVERY: Starts speaking on the first frame. Tone: excited, genuine, a little conspiratorial.
Pace: quick and punchy, emphasis on the first words. Voice: {voice description}.
THE CHARACTER SAYS: "{spoken line}"
MOTION: Natural upper-body micro-movements, hand gestures on key words, hands and product always
in frame.
ENDING: Holds eye contact with the product visible and a knowing smile.
NO TEXT OVERLAY. NO SUBTITLES. NO LOGOS APART FROM THE PRODUCT LABEL.
```

## Edit (stage `edit`)

1. **Trim** to the end of speech + 0.4 s, capped at 7.5 s and at least 6.5 s.
2. Loudness to about -14 LUFS. No music by default (a trending sound can be laid under in the
   platform instead).
3. **Hook overlay**, burned in for the full duration (render it as a transparent 1080x1920 PNG
   from HTML so emoji and rounded boxes render right, then overlay):
   - Font: TikTok Sans (open source) or Montserrat SemiBold; colour emoji font for emoji.
   - 64 px at 1080 wide (56 px if it wraps past 2 lines), line height 1.2, max 3 lines, max width
     820 px, centred.
   - Top of the text block at ~300 px from the top (~15.6%); bottom edge above ~620 px, so it sits
     over the hair/forehead and clear of the face.
   - Styles: `classic` (white, 5 px black stroke, no box) for busy or dark scenes; `box_white`
     (black text on white rounded boxes, radius 14, padding 14x22, one box per line, boxes
     touching) for bright scenes; `box_black` (inverse) for at most ~20% of a batch. Choose by the
     brightness of the overlay region, then rebalance so no style is over 60% of the batch.
   - **Safe zones (1080x1920)**: keep clear the top 0-150 px, the bottom 1440-1920 px (caption,
     CTA, username) and the right 940-1080 px (like/comment/share). Shrink one step if it does not
     fit.
4. Captions are off by default for 7 s ads. If on: 2-3 words, 50 px, white with black stroke,
   centred around y = 1180 px, inside the safe zones.
5. Export 1080x1920, H.264, 30 fps, AAC 128k, faststart; thumbnail at 0.5 s.

Name each ad so results map back to its parts: `<product>_7S_<angle>_<archetype>_<scene>_<style>_<n>`.

## QC checklist (per ad, then per batch)

- [ ] 6.5-7.5 s; 1080x1920, H.264, 30 fps, AAC.
- [ ] Spoken line complete: transcript matches the script, last word present, nothing cut off.
- [ ] Product visible and faithful at ~1.0 s, 3.5 s and 6.0 s (shape, colour, label).
- [ ] The creator is the same person as the hero portrait on the same three frames.
- [ ] No AI-rendered text other than the product label.
- [ ] Overlay inside safe zones for the full duration, not over the face.
- [ ] Batch: no two ads share an archetype+angle, scene, opening two words or overlay idea.
- [ ] Every hook passed the judge (or is flagged).
- An ad that fails twice is marked failed; the batch still completes and lists its failures.

## Common failures and fixes

| failure | fix |
|---|---|
| Speech starts late, ad feels slow | "Starts speaking on the first frame"; trim the head; keep the line at 12-16 words. |
| Line cut off at the end | Line too long: shorten it (<= 6.4 s read time) and re-render. |
| Product morphs or swaps hands | Keyframe must already show it in hand; "stays in hand for the whole clip"; re-render from the keyframe. |
| Different face across the batch | Same locked appearance paragraph verbatim + hero + the 2 closest sheet images every time. |
| Overlays all sound alike | Enforce distinct archetypes and the first-two-words rule; rewrite the slot. |
| Overlay covers the eyes | Keep the block's bottom above ~620 px; shrink a step. |
| Looks like an ad, not a creator | Remove brand-speak; plainer words; lived-in scene; propped or selfie camera only. |

## References

- `references/hooks.md`: the 20 hook archetypes with patterns and examples.
- `references/scenes.md`: the scene library and a worked batch for a fictional brand.
