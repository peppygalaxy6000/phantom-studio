---
name: ugc-talking-head
description: >
  Talking-head UGC "yapper" ad: one realistic creator talks straight to a phone camera (selfie rant,
  tripod review, walk-and-talk) in raw iPhone realism, with the product in hand. Made as chained
  ~15-second clips on a native-audio talking video model, each clip one prose prompt with the
  script verbatim. Use for influencer-review, testimonial, confession and rant style ads.
phantom:
  label: UGC talking head
  oneLiner: A real-looking creator yaps to their phone about the product, in one take per 15 s.
  defaultLengthSec: 30
  aspect: "9:16"
  needs: [image, image_edit, video_talking]
  optional: [tts, video_i2v]
  stages: [script, references, storyboard, video, edit, qc]
---

# UGC talking head ("yapper")

One person, a phone, a real room, and the product. They talk to the lens like they are venting to a
friend on FaceTime. It has to look and sound like raw phone footage, not like an ad: no studio
light, no colour grade, no music, no polished delivery.

The video model speaks the lines itself (native audio), so voice and lips come out in sync in one
generation. A long script is chained as several ~15-second clips that share the same person,
room, framing and voice.

## When to use

- Reviews, testimonials, "I was today years old", rants, GRWM, problem-solution confessions.
- Any product a person can hold, apply, wear, eat or show on a phone screen.
- Not for: stories with several characters talking to each other (use `drama-skit`), a 7-second
  single-line batch (use `reel-7s`), or anything that needs the mechanism *shown* (combine with
  B-roll, or use `claymation` / `zach-d-explainer`).

## Capture modes (pick one per ad from the script's energy)

| mode | when | feel |
|---|---|---|
| **Selfie handheld** | personal confession, GRWM, venting | front camera at arm's length, small wrist drift |
| **Tripod static** | review, testimonial, calmer tone | phone propped up, static frame, subject drifts slightly |
| **Walk-and-talk** | high-energy rant, "you won't believe this" | front camera while walking, bounce from footsteps |

Infer it from the tone. Ask only if the script is genuinely ambiguous.

## Structure

The skill does not force a structure on a user's script. When it writes the script itself, the
spine is:

| beat | time (30 s) | job |
|---|---|---|
| Hook | 0-3 s | The first words do the stopping: a specific frustration, a confession, a surprising result. Product in frame or in hand from the first second. |
| Problem | 3-10 s | The moment the pain shows up, in the customer's own words. |
| Turn | 10-18 s | How they found it and what it actually is/does, in plain words. |
| Proof | 18-25 s | What changed for them, shown (apply it, show the result, show the screen). |
| CTA | 25-30 s | One ask. "Link's below." |

Pace: ~2.8-3 words per second of natural yapping, so 30 s is about 80-90 words.

## Script and hook rules

- **Spoken, not written**: contractions, fillers where natural ("okay so", "honestly"), short
  sentences, one idea each. CAPS for emphasis words; ellipses for pauses. These are kept verbatim
  in the prompt and the model acts them.
- **The hook is specific.** If a competitor could say the same first line word for word, rewrite
  it. Concrete nouns and numbers beat adjectives ("$80 a month on serums that did NOTHING").
- **The hook triad**: spoken line + on-screen hook text + opening visual, each carrying different
  information. The on-screen text (3-8 words, added in the edit) never just repeats the line.
- Write 3 hook variants per script over one shared body; each hook is its own first clip, so one
  body serves three ads.
- Real facts only: claims, prices and results come from the Brain. Never invent a testimonial
  result; a creator saying it in first person is still the brand making the claim.
- Hard words (brand, ingredient) are written the way they sound if the model may mispronounce
  them ("Saltbird" as "Salt-bird"). Test the brand name in the first clip.

## Storyboard (stage `storyboard`)

Segment the script **at natural breaks every ~40-45 spoken words (about 15 s)**. Never cut
mid-sentence. Each segment is one scene in the schema, with `dialogue` holding the exact words,
`capability: video_talking`, `genSec` = the model's length that covers the words.

Add per scene: `mode` (selfie / tripod / walk), `action` (what the hands and product do, beat by
beat) and `charCount` (the prompt's length; many talking models cap prompts around 2,000
characters, so count and show it).

## Reference images (stage `references`)

The person must look like a real person filmed on a phone. Identity comes from an image; the
video model only re-poses what is there.

1. **Actor start frame** (text-to-image, 9:16). Write it as a paused frame from a creator video:
   - capture type first: "a photorealistic iPhone photo / paused frame from a TikTok creator video";
   - the person concretely: age, hair (colour, length, texture), skin with real texture, eyes,
     makeup or none, clothes and jewellery, expression and gaze;
   - pose and what the hands do (holding the product, label to camera);
   - framing: vertical 9:16, shot size, angle, selfie/propped/handheld, slight everyday asymmetry;
   - a specific real place with 4-6 concrete details (tile, clutter, a dish rack, a ceiling vent);
   - a practical light source (window daylight, bathroom vanity, overhead kitchen bulbs);
   - realism finish: real skin texture, natural eye reflections, no beauty retouching, no colour
     grading, no lens effects, no text or overlays.
   Never use words that push toward polish: "cinematic", "studio", "editorial", "award-winning",
   "dramatic lighting", "luxury commercial". Make 4 takes; pick the most real face. Do not pass a
   real person's photo as a face reference: that copies their face.
2. **Character sheet** (image edit from the picked frame): front, 3/4 left, 3/4 right, profile,
   close-up of face, same clothes. **Keep the real light and place of the start frame**; studio
   backdrops and graded "cinematic" looks make the person look fake when they are dropped back
   into a room.
3. **Product in hand** (image edit: the picked frame + the real product photo): label facing the
   camera, correct shape, colour and size relative to the hand. This is usually the first clip's
   start frame.
4. **Product photo** (clean, real) attached only to clips where the product is on screen.

The voice must match the look: write one **voice line** (age, accent, tone, pace, e.g. "American
West Coast millennial, venting-to-a-friend cadence, fast with deliberate pauses") and reuse it
word for word in every clip.

GATE: the user approves the face, the sheet and the product-in-hand frame before any video.

## Video prompts (stage `video`)

Best model type: **a native-audio talking video model such as Seedance 2.x or Veo 3.x**, image
references attached. One prompt per ~15 s clip.

**The prompt is flowing present-tense prose**, one or two paragraphs, third person. Not a template
with labelled sections, not bracket tags. Weave in, in whatever order reads naturally:

1. **Who**: "The woman from @Image1", plus a short in-prose description so the model has detail
   even if it under-weights the image.
2. **Setting and camera**: the room, the light source, the phone (front camera, arm's length,
   wrist drift / footstep bounce / propped and static), the framing.
3. **Action**, beat by beat: what the hands and product do, where she leans in, what she does on
   the emphasis words.
4. **Dialogue**: the exact script words in quotes, introduced with how she says it ("She says in a
   dramatic-casual voice, like venting to a friend on FaceTime: "..."). Never paraphrase. Keep
   fillers, CAPS and ellipses.
5. **Sound**, as part of the scene: close-mic phone compression, room tone, foley (bathroom fan
   hum, tile echo, traffic). "No background music."
6. **Vibe**, 2-3 words woven in: "raw iPhone footage", "no-filter realism", "TikTok confessional
   energy". End with "Vertical 9:16."

References: use plain `@Image1` (person), `@Image2` (face close-up if separate), `@Image3`
(product, only in clips where it is on screen). If the user has not attached them yet, put the
slot notes outside the prompt, never inside.

Keep each prompt under the model's limit (count it). Over budget: drop articles, merge action
beats, cut duplicate vibe words. Never cut dialogue.

**Continuity between clips**: same room sentence, same light sentence, same outfit words, same
voice line, same capture mode. Clip 2 opens "Same bathroom, same selfie angle from @Image1..."
and may move the phone slightly closer: a small framing change hides the join as a natural jump
cut.

## Edit (stage `edit`)

- Join clips in script order with hard cuts. Cut out dead air at the head and tail of each clip
  (the model often takes a breath before the first word). Jump cuts are native to the format.
- **No music** by default. Room tone only. Normalise loudness to about -14 LUFS.
- **On-screen hook** for the first ~3 s: 3-8 words, TikTok-native (white text with a black
  stroke, or black text on a white rounded box), placed over the hair/forehead area at ~15% from
  the top, clear of the face.
- **Captions**: from a word-timestamp transcript of the final audio, 2-3 words per group, bold
  sans, white with a dark outline or soft shadow, around 70-78% height, inside the safe zones
  (clear of the top 150 px, the bottom ~480 px and the right ~140 px where the app buttons sit).
- Optional B-roll cutaways (product close-up, a result shot) over lines where the picture fails
  briefly: cheaper than re-rolling a take whose words are right.

## QC checklist

- [ ] Transcript of each clip matches the script word for word (brand name checked by ear).
- [ ] Lips in sync through the whole clip, including the last line.
- [ ] Same face, hair, outfit and voice in every clip (contact sheet + listen back to back).
- [ ] Same room and light across clips; no new objects appearing between clips.
- [ ] Product: right shape, colour, label legible and facing camera when shown; never morphs,
      duplicates or vanishes.
- [ ] Hands: five fingers, holding things believably; nothing floating.
- [ ] No AI-rendered text other than the product label; no music in the raw clips.
- [ ] Looks like phone footage: no studio light, no colour grade, no plastic skin.
- [ ] Hook text and captions inside safe zones, never over the mouth or the product.
- [ ] No dead air between clips; total length within 2 s of the target.

## Common failures and fixes

| failure | fix |
|---|---|
| Person looks AI-polished | Remove polish words; add real-place clutter, a practical light, "no beauty retouching, no colour grading". Re-pick the face. |
| Character sheet looks studio-lit and the face reads fake in the room | Regenerate the sheet keeping the start frame's real light and place. |
| Voice changes between clips | Reuse the identical voice line; same capture mode; attach the same images in the same slots. |
| Brand name mispronounced | Spell it phonetically in the dialogue; if it fails twice, rewrite the line around it. |
| Model paraphrases or drops words | Fewer words per clip (stay at ~40 words / 15 s); put the dialogue in quotes after "She says". |
| Product morphs or disappears | Attach the product image in that clip; say which hand holds it and that it stays in that hand. |
| Clip starts on a breath / silence | Trim heads and tails in the edit; do not re-roll. |
| Room changes between clips | Repeat the exact room and light sentences; reuse the same start frame family. |

## Worked example

See `references/example.md` (a fictional electrolyte drink mix, 30 s selfie ad in 2 clips, 3 hooks).
