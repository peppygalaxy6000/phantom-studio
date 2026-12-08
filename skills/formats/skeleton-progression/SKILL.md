---
name: skeleton-progression
description: >
  "What happens if you...?" progression ad: one recurring 3D cartoon skeleton with big expressive
  eyes lives through an escalating second-person journey (Day 1... Day 30... Day 365, or 1 -> 5 ->
  40, or Stage 1 -> 5), narrated by one voice over a music bed. The product enters on a single
  "turn" beat that answers the opening question, and the ad lands on a triumph or a catastrophe.
  Use for "skeleton ad", "what happens if you" ads, "Day 1 / Day 30" or progression/escalation ads,
  for any product including B2B.
phantom:
  label: Skeleton progression
  oneLiner: A cartoon skeleton lives "what happens if you...?" from Day 1 to Day 365.
  defaultLengthSec: 45
  aspect: "9:16"
  needs: [tts, image, image_edit, video_i2v]
  optional: [music, sfx]
  stages: [script, audio, references, storyboard, video, edit, qc]
---

# Skeleton progression ("What happens if you...?")

A format borrowed from the viral "what happens to your body if you..." shorts. The same cartoon
skeleton, with big expressive cartoon eyes, goes through a ladder of escalating moments while a
narrator talks to the viewer in second person. Every beat is one physical picture. The question
in the first line stays open until the end, and the product arrives as its answer.

It works for almost anything because the skeleton is neutral (no age, no ethnicity, no face to
judge as "AI"), the motion needed is simple and cheap, and the open question holds attention.

## When to use

- Any product whose benefit compounds, whose absence hurts more over time, or that fixes an old
  way people overdo. Works for B2B (inboxes, leads, costs) as well as consumer products.
- Not for: products that need a real person's face for trust, or a long technical mechanism
  (use `zach-d-explainer` or `claymation`).

## The four mechanics every script needs

1. **A curiosity-gap question** as the hook: "What happens if you ___ every day?", "What would
   happen if you had ___ in [another era]?", "How long can you ___ before ___?", "How many ___ does
   it take to ___?", "What happens if you NEVER ___?"
2. **A progression ladder** that escalates: **time** (Day 1 -> 14 -> 30 -> 365; hour 1 -> 72),
   **quantity** (1 -> 5 -> 20 -> 40) or **stage/level** (Stage 1 -> 5).
3. **One concrete physical picture per beat**: what you would see and feel, never an abstract
   claim.
4. **A payoff**: a **triumph** (transformed, unstoppable, crowned) or a **catastrophe** (things
   fall apart). Consumer products usually take triumph-with-the-product; "don't fix it" angles
   take catastrophe-without-it.

## Choose the angle from the product (never default to one arc)

| question about the product | angle | ladder | payoff |
|---|---|---|---|
| Does the benefit build up over time? | Transformation: "use it for 30 days" | time | triumph |
| Is there a status quo that gets worse? | Cost of doing nothing: "what if you never fix it" | time | catastrophe |
| Do people overdo a broken old way? | Limit / overload: "how far can the old way go before it breaks" | quantity | catastrophe |
| Would the product be vivid dropped into another world or era? | Origin / scenario: "what if you had it in [world]" | time or stage | triumph |

Two can be fused (e.g. a scenario era + a transformation: the skeleton uses the product in the
1920s and ends up the toast of the city). State the chosen angle and ladder in one line, with why.

## Structure (~110-160 words, 30-60 s)

| beat | share | job |
|---|---|---|
| Hook | 0-8% | The question. The skeleton is already in its world. |
| Beats 1-3 | 8-45% | The ladder starts: each marker a bigger picture than the last. End beats on a small tease ("...and that's only day 14."). |
| The turn | 45-55% | ONE clean beat where the product enters as the answer: "Then you find [product]." / "Everything changes the day you [use it]." |
| Beats 4-5 | 55-85% | The new escalating reality with the product (or the collapse without it). |
| Payoff + CTA | 85-100% | The loop snaps shut (triumph or catastrophe), then a soft, confident CTA tied to the offer (the guarantee, the trial). Never a hard "buy now". |

5-7 beats in total. One VO sentence = one clip.

## Script rules

- **Second person, present tense**: "You wake up. Day one. Your inbox is a war zone."
- Short sentences; fragments are fine; build rhythm. One idea per beat.
- **Escalate the stakes, not just the numbers**: each beat raises what is at risk or possible.
- Concrete numbers, times and physical details make it believable ("Day 14", "3 a.m.", "cracks
  climbing the wall").
- **Translate every benefit into a picture**:
  - saves time -> "you blink and the list is already empty; you stare at it, twitching";
  - more leads -> "day 30: they stop trickling in; they kick the door down";
  - lower costs -> "your bills were a bonfire; now they're a birthday candle";
  - cost of doing nothing -> "day 90: still taping the spreadsheets together; the cracks reach the
    ceiling".
- No corporate voice: no "revolutionary", "seamless", "leverage", "solution", "game-changer".
- **Earn the product with the turn**: build the tension first, then pivot on one hinge line. The
  product must feel like the answer to the open question, not an ad break bolted on at the end.
- Real facts only (claims, numbers, the guarantee) from the Brain.
- Deliver the script AND a numbered VO line list (one sentence per line, one clip each). State
  which loop the hook opened and where the turn lands.
- Write 3 hook questions per script (different ladders or doors) over the same body.

## Audio (stage `audio`)

1. One narrator for the whole ad: calm, slightly dramatic, documentary-curious. TTS the lines;
   keep each line as its own file or mark its boundaries with word timestamps.
2. Measure each line: that duration is its clip's length (most are 2-5 s).
3. Check the product name's pronunciation by ear.

## Style and references (stage `references`)

Pick ONE skeleton look and recommend it with a reason. Never fall back to the cute look silently.

| look | the skeleton | world | best for |
|---|---|---|---|
| **Bare-bones cinematic** (default) | Full skeleton with natural adult proportions, tall and lanky, ivory bones with real bone detail (not toy-smooth, not chibi, not scary), big expressive cartoon eyes (white sclera, dark pupils) in the sockets; no clothes. | Cinematic 3D animated render in a photoreal themed world, warm colour grade, soft volumetric light, drifting atmosphere, shallow depth of field. | scenario and transformation ads |
| **Dressed** | The same skeleton in a complete themed outfit (suit, uniform, varsity jacket), skull and hands still showing. | Same as above. | wearables, fashion, lifestyle, identity products |
| **X-ray with organs** | A translucent blue-tinted body showing the white skeleton plus glowing organs (heart, lungs, gut) in warm red-orange, big cartoon eyes. | Clean sci-fi medical 3D, a real setting with an x-ray glow or a clean blue gradient, soft rim light. | health, body, supplement, "what happens inside you" |
| **Cute mascot** | Chibi skeleton: oversized round skull, big friendly eyes, small rounded toy-like body. | Playful animated 3D, simple pastel or themed background, soft even light, glossy. | intentionally playful or kid-adjacent brands only |

Then lock the **world** (the recurring setting that dramatises the angle: a modern office, a 1940s
city, the Wild West, the product's own industry). Offer the recommendation plus 1-2 alternatives.

**Consistency is the whole game. Three layers:**
1. **Locked text**: write the chosen look as a Character Bible paragraph (character + style +
   "9:16 vertical"), fill in the theme and palette, and paste it **word for word** into every
   image prompt. Never reword the character-defining part between shots.
2. **Hero reference image**: generate image 1 first: a clean, neutral, evenly lit full-body shot
   of the skeleton in a simple version of the world. It is the visual source of truth.
3. **Every later image references the hero, not the previous shot.** Chaining from the previous
   shot is how drift accumulates. Add the real product photo as a second reference in every shot
   where the product appears.

Supporting humans who react (townsfolk, coworkers, a date) make the arc bigger: describe them
fully each time they appear, or give them a sheet if they recur.

GATE: the user approves the look, the world and the hero image.

## Storyboard (stage `storyboard`)

A concept grid, one row per VO line:

| # | VO line | the skeleton's situation and emotion | setting | props / product | caption idea (edit only) |
|---|---|---|---|---|---|

- **Vary the framing** across beats: wide establishing -> medium -> two-shot with a human reacting
  -> close-up on the product in the skeleton's hands -> the hero/payoff shot.
- The skeleton is in every row; what changes is its situation, the setting beat and the props.
- The caption column is a note for the editor; those words never go into any prompt.

Each image prompt = Character Bible + the shot (action, framing, setting, light) + "same skeleton
as the reference image: identical eyes, proportions and bone style" + **"no text, no captions, no
words, no letters, no watermark, no UI"**. Generated footage stays free of text.

## Video prompts (stage `video`)

Best model type: any **image-to-video model** (Kling, Seedance, Veo); the still already fixes the
look, so prompts are short and **motion-only**:

```
<one subject action>, <one camera move>. <small atmosphere motion if useful>.
```

e.g. "The skeleton lifts the bottle and sniffs it, eyes widening; slow push-in; steam drifts past."

- One clip per VO line; ask for the shortest length that covers the line (most 3-5 s).
- **One camera move + one action**. Stacked moves make mush.
- Never put dialogue or narration in the video prompt (the VO is separate). Native ambient sound
  is fine if the model makes it; it sits under the music.
- Hero/payoff shot: the strongest model you have; simple beats: the cheapest that holds the look.

## Edit (stage `edit`)

1. VO first on the timeline; each clip trimmed to land with its line.
2. **Music**: a tense, curious bed under the climb that **lifts at the payoff**; ducked under the
   VO.
3. **Captions** (added in the edit only): bold white sans, thin dark outline, 2-3 words at a time,
   karaoke timing from the word timestamps, centred in the lower third, clear of the product.
4. Optional big ladder markers ("DAY 1", "DAY 30", "DAY 365") as clean text at the top, cut on the
   word.
5. Export 1080x1920, 30 fps.

## QC checklist

- [ ] The hook is a question, and it is not answered before the payoff.
- [ ] Every beat is one physical picture, and each is bigger than the last.
- [ ] The product enters on one turn beat, as the answer to the question.
- [ ] The same skeleton in every shot (eyes, proportions, bone colour, outfit if dressed).
- [ ] The product matches the real photo wherever it appears.
- [ ] No text in any generated frame; captions and markers only from the edit.
- [ ] Each clip lands on its VO line; no clip runs silent.
- [ ] Music lifts at the payoff; VO is always on top.
- [ ] CTA is soft and tied to a real offer; every claim is in the Brain.

## Common failures and fixes

| failure | fix |
|---|---|
| The skeleton drifts (eyes, proportions, colour) | Reference the hero image every time, not the previous shot; paste the Character Bible verbatim. |
| It turns cute or scary when you did not ask | The look's paragraph is reworded or missing; restore it word for word. |
| Product bolted on at the end | Move it to a single turn beat in the middle and let the later beats escalate with it. |
| Beats feel samey | Escalate stakes, change framing, add a reacting human. |
| Abstract lines ("it boosts productivity") | Rewrite as a picture of what physically happens. |
| Text appears in frames | Add the no-text line to every prompt; remove caption ideas from prompts. |
| Clip motion is chaotic | One action + one camera move per clip. |

## Worked example

See `references/example.md` (a fictional B2B invoicing tool, cost-of-doing-nothing + transformation,
6 beats).
