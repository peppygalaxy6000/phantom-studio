---
name: vox-paper-explainer
description: >
  Documentary-style paper-collage explainer: a third-person narrator tells the story of one named
  character ("This is Theo. For six months, he's been...") in textured cut-paper art: cut-out
  characters, layered paper scenes, torn edges, simple graphic overlays and arrows. Same pipeline
  as the whiteboard explainer (style reference -> start frames -> image-to-video -> speed ramps),
  with an editorial look. Use for "Vox style", "paper cut-out" or "collage explainer" ads and for
  sensitive topics told about someone rather than by them.
phantom:
  label: Paper-collage explainer (Vox style)
  oneLiner: A documentary narrator tells one named person's story in moving cut-paper collage.
  defaultLengthSec: 45
  aspect: "9:16"
  needs: [tts, image, image_edit, video_i2v]
  optional: [music, sfx]
  stages: [script, audio, references, storyboard, video, edit, qc]
---

# Paper-collage explainer (Vox style)

An editorial, documentary feel: textured paper, cut-out people with slightly rough edges, scenes
built in layers like a collage on a desk, and clean graphic marks (arrows, circles, highlight
bars, small labels) laid over them. A calm narrator tells the story of one named person in the
third person.

**Why third person**: a narrator talking *about* "Theo" can say things a first-person actor could
not say credibly or comfortably (the embarrassing details, the private cost), and the paper look
keeps sensitive topics tasteful and a little playful.

## When to use

- Embarrassing or private problems (odour, skin, hair loss, digestion, money stress, relationships)
  where the story needs the awkward specifics.
- Products with a clear "it's not X, it's Y" cause and a simple mechanism.
- Not for: products that sell on visual texture or demo (paper cannot show a serum's glide).

## Structure (~45 s, ~110-130 words)

| beat | share | job | collage scene |
|---|---|---|---|
| 1. Meet them | 0-10% | "This is [Name]. For [time], [he/she] has been [problem]." | The character cut-out, centred, a small label with the name; the problem as one graphic. |
| 2. Everyday moments | 10-30% | 2-3 specific, embarrassing situations where it shows up. | One scene per situation: the office lift, the date, the gym. |
| 3. Everything they tried | 30-45% | A fast list: products and tricks, in short fragments. | A row/stack of cut-out products (unbranded), each struck through or falling away. |
| 4. What it costs them | 45-55% | The cost to confidence or a relationship: pulling away, making excuses. | The character small in frame, a gap opening between them and someone else. |
| 5. The reframe | 55-65% | "It's not a [surface] problem. It's [the real cause]. Everything [Name] tried only worked on the surface." | A cross-section or diagram in paper: the surface layer vs the cause underneath, an arrow. |
| 6. Product + mechanism | 65-80% | What it is and what it does, in one or two plain sentences. | The real product (photo cut-out) dropped into the collage; arrows to what it does. |
| 7. Replay, resolved | 80-90% | The same moments from beat 2, now going right. | The beat-2 scenes reused with one change each (same framing, a resolved outcome). |
| 8. Proof + CTA | 90-100% | A real social-proof number, then one instruction. | A big paper number, then the product + the character together. |

## Script rules

- **Third person, present tense**, a named character with a simple name. Open with "This is
  [Name]." followed by a time span and the problem.
- Short fragments are welcome in the list beat ("Cold rinse. Hot rinse. The one that smells like tar.").
- **Specific situations beat categories**: "someone gets in the lift right after him" beats "social
  situations".
- **The reframe** names the real cause in one plain line before the product, and says why
  everything tried failed.
- **The replay** reuses the exact situations from beat 2, resolved; it is the emotional payoff.
- Real numbers and claims only (from the Brain). Casual, rhythmic phrasing; read it aloud.
- 3 hooks per script: different first situations or a different first line ("Theo has a secret.").

## Audio first (stage `audio`)

1. TTS in a calm, documentary narrator voice with a little warmth and wit. Check names.
2. Word timestamps -> the scene list.

## References (stage `references`)

1. **Style reference image** that fixes the collage look. Tested defaults we chose (adjust to the
   brand):
   - a textured off-white or kraft paper background with subtle fibres;
   - characters as flat cut-out paper figures with a thin white cut border and a soft drop shadow
     (as if lifted slightly off the page), simple faces, halftone or flat-colour fills;
   - a limited palette: 3-4 colours plus black, one strong accent (e.g. a warm yellow) for
     highlights and arrows;
   - graphic overlays: hand-cut arrows, marker circles, highlight bars, small typewriter-style
     labels;
   - layered depth: 2-4 paper layers per scene so a little parallax is possible.
2. **Character cut-out sheet**: the named character in the paper style, front and 3/4, 3-4
   expressions needed by the story (worried, embarrassed, relieved, confident), same outfit.
   Supporting characters (partner, coworker) get small sheets if they recur.
3. **Product cut-out**: the real product photo cut out with the same white border and shadow, so
   it looks pasted into the collage (the label stays real and readable).

GATE: the user approves the style reference and the character sheet.

## Storyboard (stage `storyboard`)

One row per sentence (split long sentences): | # | VO line | what the viewer sees | overlay
(edit) |. Show the meaning: "he checks his shoulders in every window" -> the character mid-stride,
head turned to a shop window, a yellow arrow from his eyes to his reflection.

**Start frames**: image edit with the style reference as image 1, the character sheet as image 2
(and the product cut-out when it is in the scene), plus the last 2-3 approved frames for palette
continuity. "Same paper-collage style, palette and textures as image 1; the character from image 2,
same face and outfit; now the scene shows: <scene>. No text unless specified."

Beat-7 replays are made by image edit FROM the beat-2 frames ("same scene and framing; now <one
change>"), so the callback lands visually.

## Video prompts (stage `video`)

Best model type: any **image-to-video model** that holds a flat graphic look (keep motion modest;
heavy motion turns paper into 3D). Paper motion vocabulary that keeps the look:

- layers sliding in from the edges, slight parallax between layers;
- cut-outs bobbing, tilting a few degrees, popping in with a small bounce;
- an arrow or circle being "drawn" on; a paper flap folding open to reveal what's underneath;
- a slow push-in on the page.

```
Paper-collage animation of the start frame: <one main motion>, <one secondary motion>. The paper
textures, cut borders and palette stay exactly as the start frame; cut-outs move like paper
(sliding, tilting, popping), never bending like 3D; camera <slow push-in | locked>. No new text.
```

Silent clips (VO in the edit); paper rustle, a soft pop or a page-turn SFX can be added.

## Edit (stage `edit`)

1. VO first; one clip per line; **speed-ramp** clips to the pace of each line.
2. If a section drags, add another collage scene; do not stretch a clip.
3. Graphic overlays in the edit: the name label on beat 1 ("THEO, 31"), list ticks/strike-throughs,
   the big proof number, arrows that animate on. Typewriter or condensed sans, matching the style
   reference.
4. Captions: 2-3 words, clean sans, black on a small paper-white strip or white with a thin
   outline, lower third, never over the product.
5. Music: a light documentary bed (plucky, minimal), low under the VO, lifting at the replay.
6. Judge pacing on the full cut. Export 1080x1920.

## QC checklist

- [ ] Every scene matches the style reference (paper, palette, borders, shadows).
- [ ] The character is the same cut-out across scenes (face, hair, outfit).
- [ ] Every line is shown as its meaning; the story reads on mute.
- [ ] The replay beat reuses the beat-2 situations, resolved.
- [ ] Motion stays paper-like (no 3D bending, no morphing faces).
- [ ] The product cut-out keeps its real label; claims and numbers are in the Brain.
- [ ] Overlays and captions do not cover faces or the product.
- [ ] Clips land on their lines; no slow holds.

## Common failures and fixes

| failure | fix |
|---|---|
| Looks like generic flat vector art | Add paper texture words: fibres, torn and cut edges, white cut border, drop shadow, halftone. |
| Characters change between scenes | Character sheet as image 2 every time; same outfit words. |
| Video turns paper into 3D | Gentler motion; "moves like paper cut-outs, sliding and tilting, never bending". |
| Too slow | Speed-ramp; more scenes; shorter list fragments. |
| The reframe is lost | Give it its own diagram scene and a pause in the VO. |
| Readable gibberish text in frames | "no text"; add labels in the edit instead. |

## Worked example

See `references/example.md` (a fictional scalp serum, 9 scenes).
