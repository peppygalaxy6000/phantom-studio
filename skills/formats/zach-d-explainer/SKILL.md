---
name: zach-d-explainer
description: >
  Fast-cut explainer (Zach D style): a 45-70 s stylised 3D "what really happens when..." video. A
  quick, plain-spoken narrator walks through the mechanism with x-ray cutaways and magnified
  cross-sections, a recurring cartoon mascot, money piling up on screen as the cost math
  escalates, then the product as the fix and a struck-through price comparison. Every scene is a
  start-frame-to-end-frame transformation clip cut tight to the voiceover. Use for "Zach D style",
  "what really happens" explainers, cost-comparison ads and "twin A vs twin B" comparison ads.
phantom:
  label: Fast-cut explainer (Zach D style)
  oneLiner: A punchy 3D "what really happens" explainer with cutaways, money math and a price reveal.
  defaultLengthSec: 60
  aspect: "9:16"
  needs: [tts, image, image_edit, video_i2v]
  optional: [music, sfx]
  stages: [script, audio, references, storyboard, video, edit, qc]
---

# Fast-cut explainer (Zach D style)

Short-form science explainers in this style are watched to the end because every few seconds
something *happens to a body or an object*: a blade drags a hair, a pipe furs up, a magnifying
bubble shows the layer underneath, a pile of cash grows. The narration is plain, fast and certain,
and the captions and big numbers mean it works on mute.

The ad version keeps that grammar and bends the story toward a purchase: explain the common
solution, show why it fails or keeps costing you, add up the money, reveal the real cause, and
land the product as the cheap, simple fix.

Reverse-engineered from two finished ads in this style (a single-subject explainer, 60 s, and a
two-person comparison, 68 s). The numbers below are what those cuts measure.

## When to use

- The buyer already uses a common, expensive or repeated alternative (a procedure, a subscription,
  a consumable) and the product is a cheaper or longer-lasting answer.
- The mechanism can be shown on a body or an object (skin layers, hair follicles, a pipe, a tooth,
  an engine).
- Not for: products with no comparison and no mechanism; brands that must not name or show the
  alternative category (check the Brain's don't rules).

## Structure

### Variant A: "What really happens" (single subject) ~60 s, 9 scenes

| # | beat | ~time | example line shape | picture |
|---|---|---|---|---|
| 1 | Hook | 0-5 s | "This is what really happens when you [common solution]." | Mascot and the subject on a clean set; title card on screen. |
| 2 | Mechanism of the common solution | 5-12 s | "[It] is a tiny bit of X that does Y." | Close-up on the subject; an x-ray/cutaway layer appears and changes (a layer glows, then changes state). |
| 3 | Why it wears off / fails | 12-18 s | "But it doesn't last. After about N months..." | A calendar flips; the cutaway reverts; the problem returns. |
| 4 | Cost escalation | 18-27 s | "So you pay again. $X every N months is $Y a year. Over ten years, that's $Z." | Mascot with a receipt; money pours in and piles up; big numbers at the top count up. |
| 5 | The hidden truth | 27-35 s | "And the whole time, [the real thing] never got better." | Magnifier bubble on the subject showing the real problem layer (thin, dry, damaged). |
| 6 | Reframe | 35-40 s | "If you actually want X, you have to fix the real problem." | Mascot sweeps the money away; clean set. |
| 7 | Product + its mechanism | 40-47 s | "That's what this does. It's A and B, the stuff your X loses..." | Product drops in with a glow; particles flow into the magnifier layer and fill it back in. |
| 8 | Ritual | 47-52 s | "You just [one simple action] every morning." | Mascot or hand applies the product to the subject. |
| 9 | Callback price | 52-60 s | "So remember that $Z? This is $P." | Big red $Z struck through, then green $P; product on the set; hold 1.3 s. |

### Variant B: "Two people, two choices" (comparison) ~65 s, 9 scenes

Two look-alike people (twins, neighbours, coworkers) with the same problem pick different paths.
Person A takes the common solution (its mechanism, why it fails, the money pile with the running
total); person B "did something different" (looked at why it happens, the real cause, the
product, the ritual, the result). Close on both side by side "ten years later" with A's total in
red and B's price in green. **Colour-code them** (e.g. A always in orange, B always in green) so a
muted viewer can follow who is who.

### Pacing rules (what makes it feel fast)

- **Scenes 5-8 s each**, but nothing is static inside a scene: each scene is a transformation from
  a start state to an end state.
- **Near-zero gaps between words**; real pauses only at full stops (~0.45 s) and small ones at
  commas (~0.2 s). Everything else tightened to ~0.1 s.
- Narrator pace: brisk but understood. If the TTS reads too fast, slow it slightly (~0.85-0.9x,
  pitch kept) and keep the tight gaps; "fast" comes from the gaps, not from rushed words.
- **First word at 0.0 s.** The title card and the first image are on screen from frame 1.
- The product enters at ~65-70% of the runtime, never earlier; the money math comes before it.

## Script rules

1. Grade 3-4 words, short declarative sentences, second person ("the hair grows back under the skin").
   Sounds like a friend explaining a fact, not like an ad.
2. **One mechanism metaphor per idea, literal and visual**: "the first blade pulls the hair up before
   the next one cuts it", "hard water leaves a chalky crust inside the pipe". Every sentence must be drawable.
3. **Numbers are spoken as words in the VO** ("twenty-eight dollars", "thirty-nine") and shown
   as digits on screen. The math is simple and escalates in 3 steps (per time -> per year -> per
   decade).
4. The common solution is described accurately and without mockery; its weakness is factual
   ("it doesn't last", "you keep paying"). Never invent a risk.
5. The product line names what it is made of / how it works in one sentence, then ONE ritual.
6. The close is a callback to the biggest number. No "buy now" pile-up; the price contrast is the
   CTA (add "link below" only if the user wants it).
7. Only real prices and facts from the Brain. If the alternative's price varies, say "about".
8. Hooks (write 3): "This is what really happens when you...", "Two brothers turned 40 and...",
   "The real cost of [thing]", "If you [do X] every day for ten years...". Each hook has a short
   **title card** (2-5 words, e.g. "The Real Cost of Shaving").

Word budget: ~140-160 spoken words for 60 s after tightening.

## Audio first (stage `audio`)

1. TTS the full script in one voice (a clear, slightly playful adult narrator; a voice designed
   or cloned with the user's rights is fine). Get word timestamps into `audio.words`.
2. **Tighten**: cut every inter-word gap to ~0.1 s, set 0.45 s after `. ? !` and 0.2 s after `,`,
   optional tempo 0.85-0.9 (pitch kept). Re-measure word times after tightening; scene boundaries
   come from the tightened file.
3. Scene boundaries = the first word of each scene's sentence, minus ~0.08 s.

## Look and references (stage `references`)

**The look**: glossy stylised 3D, between medical animation and a family animated film. Smooth
soft-matte materials, rounded proportions, slightly oversized eyes on people, clean soft
studio-like lighting, saturated but soft colours, a **pale seamless backdrop** (soft blue-grey or
lavender) or simple bright sets (clinic, living room, bathroom). Not photoreal, not gritty.

Make these sheets (image, then image edit for consistency):

1. **Mascot sheet**: a recurring cartoon guide that reacts to everything (a small friendly
   cartoon character, e.g. a round blob-like helper with big eyes and stubby arms, or any character
   tied to the topic such as a tiny barber or a talking drop of water; keep it simple and
   expressive). Do not use a skeleton: that is the `skeleton-progression` format's look.
   It holds receipts, sweeps money, hands over the product. Front, 3/4, side, and 3 expressions.
2. **Subject sheet**: the person or object the story happens to (a stylised woman, a mannequin
   head, a man's jaw, a car engine). For the comparison variant: two sheets, same face, different
   colour-coded wardrobe.
3. **Cutaway states**: for each mechanism step, the subject with the layer revealed in its state
   (an x-ray layer in its healthy colour; the same layer in its problem state; a magnifier
   bubble showing the healthy vs damaged layer). These are made as image edits of the subject so they line up.
4. **Product**: the real product photo stylised lightly into the look, label exact, plus a
   "floating with a soft glow" version.
5. **Money props**: a pile of bills that can grow (small, medium, mountain).

**Start and end frames per scene**: every scene gets a start still and an end still, the end made
by image edit from the start ("the same frame, but the layer inside the bubble is now cracked and dry"; "the same
frame, the money pile is now a mountain"). This is what makes each clip a clean transformation.

GATE: the user approves the sheets and the 9 start/end pairs before any video.

## Storyboard (stage `storyboard`)

Each scene adds: `startFrame`, `endFrame` (prompts), `transformation` (one sentence: what changes
between them), `bigText` (optional number/label for the top of the frame, with colour and
strike-through) and `titleCard` (scene 1 only).

## Video prompts (stage `video`)

Best model type: **an image-to-video model that takes both a start and an end frame** (e.g. Kling
3.x start/end, or any model with first/last-frame control). Without end-frame control, use the
start frame and describe the end state precisely.

```
Start: @Image1. End: @Image2.
<The one transformation, in motion terms: "Inside the magnifier bubble, the first blade hooks the
hair and pulls it up out of the follicle; the next blade slices it below the skin line.">
<Mascot action if present: "The mascot leans in and watches, eyes going wide.">
Camera: <slow push-in on the bubble | locked | slow orbit>.
Stylised glossy 3D animation, soft pale backdrop, smooth natural motion. Characters keep the same
faces and clothes as the start frame. No text, no captions, no logos except the product label.
```

- Ask for the model's length that covers the scene (5-10 s). The edit speeds clips up to fit.
- Money scenes: "bills pour in from above and pile up beside him" works better than counting
  animations; numbers are added in the edit.
- Magnifier bubbles: keep the bubble in the start and end frames so it does not appear/disappear.
- Product scenes: the product floats or is handed over with a soft glow; its label stays to camera.

## Edit (stage `edit`)

1. **Fit clips to scenes**: each clip is time-stretched to its scene length, up to ~1.6x faster.
   If it would need more than that, drop the head of the clip and keep the payoff (the end state).
   The last scene's clip ends on a **1.3 s hold** of its final frame.
2. **Music**: a light, playful, slightly sneaky bed (pizzicato strings, plucky synths) at ~0.2
   of the VO level, looped, faded out over the last 1.2 s. VO on top.
3. **Captions**: 2-3 words per group (break on punctuation; 2 words when they are long), bold
   humanist sans (Tahoma Bold-like), **normal case**, white with a hairline black outline and a
   small HARD drop shadow (no blur), ~75 px on 1080 wide, centred at ~76% height. Each group held
   until the next (up to +0.25 s). No box, no colour highlight.
4. **Title card** (scene 1): the hook title in the same font, ~112 px, two balanced lines, centred
   near the top (~9% from the top), same outline + hard shadow.
5. **Big numbers** at the top (~13% from the top), ~190 px, same font treatment:
   white for running costs ("$28", "$336 / YEAR"), **red** for the big total ("$3,360"),
   the red total **struck through** with a thick white line at the callback, then **green** for
   the product price ("$39"). In the comparison variant, A's total sits top-left in red and B's
   price top-right in green for the final scene.
6. Graphics are drawn in the edit, never generated in the clips.
7. Export 1080x1920, 30 fps, H.264, AAC.

## QC checklist

- [ ] First word and first image at 0.0 s; title card readable in the first scene.
- [ ] No gap between words longer than ~0.15 s except at full stops/commas.
- [ ] Each scene visibly transforms (start state != end state); no static holds except the end.
- [ ] The subject and mascot look the same in every scene (comparison: colour coding never swaps).
- [ ] Every number on screen matches the VO and the Brain's real prices; the math adds up.
- [ ] Big numbers and captions never overlap each other or cover the product label.
- [ ] Captions match the VO word for word.
- [ ] The product appears with its real label; it enters after the money math.
- [ ] Claims about the alternative are factual and fair; product claims are allowed by the Brain.
- [ ] Music under the VO, VO clearly on top; ends on the price with a short hold.

## Common failures and fixes

| failure | fix |
|---|---|
| Feels slow even at 60 s | Tighten word gaps to ~0.1 s; cut scenes to 5-8 s; speed clips up to 1.6x; drop clip heads. |
| Narrator too fast to follow | Slow tempo to ~0.85 (pitch kept) and keep the tight gaps. |
| Transformation does not happen in the clip | Use start + end frames; make the end frame an image edit of the start with ONE change. |
| Cutaway layer pops in/out or moves | Keep the layer/bubble in both frames; describe only its state change. |
| Mascot changes design | Attach the mascot sheet every time; same colour words. |
| Twins become indistinguishable | Colour-code wardrobe and keep it; name them in the VO each time the story switches. |
| Numbers rendered wrong inside the video | Never ask the model for text; draw numbers in the edit. |
| Product shows up too early | Move it after the hidden-truth beat (~65% in). |

## Worked example

See `references/example.md` (a fictional safety razor, variant A, 9 scenes).
