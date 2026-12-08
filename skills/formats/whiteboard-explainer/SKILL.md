---
name: whiteboard-explainer
description: >
  Whiteboard (or chalkboard) explainer: a hand draws the story on a board with markers, one drawing
  per spoken idea, over a first-person confession voiceover ("I know exactly what 3 a.m. looks
  like"). One style reference fixes the board's look; every scene's start frame
  comes from it; image-to-video animates the drawing appearing; clips are speed-ramped to the
  voice. Use for "whiteboard ad", "chalkboard ad", "drawn explainer", and for sensitive or health
  products where a real face feels awkward.
phantom:
  label: Whiteboard / chalkboard explainer
  oneLiner: A hand draws your story on a board, one sketch per line of a first-person voiceover.
  defaultLengthSec: 60
  aspect: "9:16"
  needs: [tts, image, image_edit, video_i2v]
  optional: [music, sfx]
  stages: [script, audio, references, storyboard, video, edit, qc]
---

# Whiteboard / chalkboard explainer

A hand with a marker draws a simple story on a whiteboard while a real-sounding person tells it in
the first person. Each spoken idea gets its own drawing: a stick figure awake at 3 a.m., a to-do
list in a thought cloud, the product with an arrow pointing to what's inside. The look is cheap,
familiar and trusted, it explains well, and it keeps embarrassing or medical topics tasteful
because nobody's face is on screen.

**Chalkboard** is the same format with a different skin (white and coloured chalk on a dark green
or black board). Pick the skin in the brief; everything else is identical.

## When to use

- Personal-problem products (digestive, intimate, sleep, skin, money), where a talking UGC face
  would feel awkward or unbelievable.
- Products with a "what nobody told me" reframe and a simple mechanism to draw.
- Not for: products that sell on looks or texture (the drawing cannot show them; use UGC or a
  product-led format).

## Structure (~60 s, ~150-170 words)

A spoken, UGC-style first-person script. One drawing per idea.

| beat | share | job | drawing |
|---|---|---|---|
| Hook | 0-8% | A specific, slightly embarrassing personal moment. | The moment, sketched (the bed at 3 a.m., the mirror, the bathroom door). |
| Problem lived | 8-25% | What it felt like and what it cost her/him. | 1-2 sketches of the consequences. |
| Failed attempts | 25-40% | Everything they tried ("no phone after nine, chamomile, a podcast about rain"). | A quick list drawn as icons, each ticked then crossed out. |
| The reframe | 40-50% | "Then I learned the part nobody explained: X and Y are two different things." | A two-column split: X on one side, Y on the other, an arrow showing the difference. |
| Product + mechanism | 50-70% | What it is and how it works in plain words; how to take/use it. | The real product drawn (or the real pack placed on the board) with labelled arrows to what's inside. |
| Social proof | 70-80% | One real review line, or a real sales/usage number. | A speech bubble or a big number. |
| Guarantee + timeline | 80-90% | How long to give it; the guarantee. | A calendar; a shield or handshake. |
| CTA | 90-100% | One instruction tied to the hook. | The hook moment redrawn resolved + the product. |

## Script rules

- **First person, spoken**: contractions, short sentences, one idea each; sounds like someone
  telling a friend something private. Ellipses for the pauses that make it human.
- **Open on a specific moment**, not a category ("I know exactly what 3:07 a.m. looks like" beats "Do
  you struggle with sleep?").
- **The reframe names the difference** ("falling asleep and staying asleep are two different
  problems") before the product.
  It is what makes the product feel like news instead of another thing to try.
- Numbers and ingredient names are concrete and real (from the Brain). Spell hard words for the
  TTS the way they sound.
- One social-proof line, verbatim from a real review the brand can use, or a real number.
- Every line must be drawable: if you cannot sketch it in one picture, rewrite it.
- Write 3 hooks (different moments) over the same body.

## Audio first (stage `audio`)

1. TTS the script in a casual, warm voice that matches the speaker (a polished announcer voice
   kills the confession). Check brand and ingredient pronunciation by ear.
2. Transcribe with word timestamps; the scene list is cut from them.

## References (stage `references`)

1. **Style reference image** (the most important image of the ad): one finished-looking board
   that fixes the look: board surface and frame, marker colours, line weight, lettering style,
   how much of the board one drawing uses, whether a hand is visible. Every scene inherits it.
   Tested defaults we chose (adjust to taste):
   - *Whiteboard*: clean white board filling the frame, thin aluminium edge just visible at the
     top, black marker for outlines, one accent colour (red) for problems and one (blue or green)
     for the product and fixes; simple round-headed stick figures with small expressive faces;
     hand-lettered labels of 1-3 words; a realistic right hand holding a black marker entering
     from the lower right.
   - *Chalkboard*: dark green-black board with faint eraser smudges, white chalk outlines, yellow
     and pink chalk accents, slightly dusty strokes, a hand holding white chalk.
2. **Product reference**: the real product photo. Either draw it in the board's style (keep its
   shape, colour block and name readable) or place the real pack on the board edge as a
   physical object in the final beats.

GATE: the user approves the style reference before any scene frames.

## Storyboard (stage `storyboard`)

One row per spoken idea (usually one sentence, sometimes half of a long one):

| # | VO line | what the viewer sees (the meaning, drawn) | board text (1-3 words, optional) |

- **Show the meaning, not the speaker.** "I stopped going out with friends" -> a stick figure at
  home behind a window while three friends wave from a café across the street.
- 3-6 s per drawing. If a line runs longer than ~6 s, split it into two drawings.
- Board text is short and is part of the drawing (it is a whiteboard; hand lettering is the look).
  Keep it to the few words that matter, spelled exactly, and check every letter.

**Start frames**: for each row, generate the FINISHED drawing for that idea, from the style
reference (image edit with the style reference attached as the first image): "same board, same
marker style and colours as the reference; now the board shows: <drawing>". For colour and style
continuity, also attach the last 2-3 approved frames. Each start frame = the end state of its
clip.

## Video prompts (stage `video`)

Best model type: an **image-to-video model that can animate a drawing being made** (Seedance 2.x
is the recommended default for clean strokes; lighter models work but wobble more). Two ways to get the
"being drawn" motion:

- **Draw-on (default)**: give the model an end frame = the finished drawing, and a start frame =
  the same board with only the previous content (or blank). Prompt: "A hand holding a black marker
  draws <the drawing>, stroke by stroke, from left to right; the lines appear exactly where they
  are in the end frame; the camera does not move; the board stays still."
- **Finish-on**: start frame = the finished drawing; prompt the hand adding the last details (an
  arrow, a tick, a circle around a word) while the rest stays still. Cheaper, less magical.

Rules: the camera is locked (whiteboards do not move); the hand stays the same hand; no new
drawings appear beyond the ones described; board text stays exactly as the frame. Silent clips
(the VO goes on in the edit); a faint marker squeak SFX is welcome.

Optional seamless chain: make clip N's end frame the start frame of clip N+1, so the board builds
up continuously instead of cutting to a new board.

## Edit (stage `edit`)

1. VO on the timeline first; each clip placed on its line.
2. **Speed-ramp** each clip so the drawing finishes just as its line ends: faster ramps on quick
   lines, near real time on slow emotional ones. A drawing that finishes early holds still for at
   most ~0.5 s.
3. **If a section drags, add another drawing**; never stretch one clip to fill a long line.
4. Judge pacing on the **whole assembled cut**, then fill gaps; do not fix gaps one by one early.
5. Captions: 2-3 words, bold sans, white with a dark outline (whiteboard) or plain white
   (chalkboard), in the lower third, kept off the drawing's key element. Optional; the board
   already carries key words.
6. Music: an optional light, low acoustic or lo-fi bed; the voice must sound like a person in a
   quiet room.
7. Export 1080x1920.

## QC checklist

- [ ] Every board looks like the style reference (surface, colours, line weight, the hand).
- [ ] Every drawing shows the meaning of its line, readable in ~1 s on mute.
- [ ] Board text is spelled right (check every letter) and never more than ~3 words.
- [ ] No drawing appears that was not described; no warped or melting lines in the animation.
- [ ] The product drawing/pack is recognisable and correctly named.
- [ ] Each drawing finishes as its line ends; no dead holds over ~0.5 s.
- [ ] Voice sounds like a real person; names pronounced right.
- [ ] The social proof line and every claim are real and allowed by the Brain.

## Common failures and fixes

| failure | fix |
|---|---|
| Each board looks different | Attach the style reference first on every frame, plus the last 2-3 frames; repeat the colour words. |
| Garbled hand lettering | Fewer words (1-3); spell them in quotes; regenerate; or leave the text out and use a caption. |
| The video invents extra drawings | Use the end-frame (draw-on) method; say "only these lines appear". |
| The camera moves or the board warps | "camera locked, the board stays perfectly flat and still". |
| Feels slow | Speed-ramp harder; add drawings; cut words from long lines. |
| The voice sounds like an ad | Casual voice, more contractions, the private details back in. |

## Worked example

See `references/example.md` (a fictional sleep supplement, whiteboard skin, 12 drawings).
