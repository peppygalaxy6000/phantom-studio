---
name: visual-metaphor
description: >
  Visual-metaphor story ad: the customer's invisible problem (fatigue, brain fog, overwhelm,
  anxiety, a stalled business) becomes ONE physical metaphor that a recurring character lives
  through (pieces of her literally taken away, a fog she cannot see through, demands piling onto
  her desk), it escalates through daily life, the product enters, and the opening image returns
  reversed at the payoff. Built line by line from a Visual Beat Map (script beat -> what the viewer
  must understand -> what they literally see -> callback). Works on mute. Use for "visual metaphor
  ad", "show the problem", "story ad", "make the invisible visible", "metaphor ad".
phantom:
  label: Visual metaphor story
  oneLiner: The invisible problem becomes one physical metaphor, and the payoff reverses it.
  defaultLengthSec: 45
  aspect: "9:16"
  needs: [tts, image, image_edit, video_i2v]
  optional: [music, sfx, video_t2v]
  stages: [script, references, storyboard, audio, video, edit, qc]
---

# Visual metaphor story

Most products fix something nobody can see: low energy, a foggy head, a cluttered inbox, social
anxiety. Talking about it is weak; *showing* it is strong. This format turns the problem into one
physical idea with obvious cause and effect, lets a character live it through ordinary moments,
and pays it off by reversing the opening image once the product is in her life.

The rule that runs the whole format: **meaning first, then the physical visual, then the impact.**
Decide what the viewer must feel, find the action that makes it visible, then make it land.

> Sections marked **(tested default)** are choices we made to make the method producible
> end to end (lengths, ratios, look, model types, edit specs). The method around them is the
> core; adjust the defaults freely.

## When to use

- Problems that are felt, not seen: energy, focus, mood, stress, sleep debt, overwhelm, low
  confidence, a business "stuck".
- Any product whose effect can be shown as a change in behaviour (she finally leaves the house,
  answers the email, gets up the stairs).
- Not for: products that sell on a literal demo (texture, before/after skin); use UGC or a
  product-led format.

## Step 1: the commercial spine

From the Brain, distil: customer, core problem, how it shows up in daily life, desired change,
the product's role, and why the product belongs in this story. Then write one sentence:

> **This person feels X; it shows up as Y in daily life; the product enters as Z; the visible
> change is A.**

Every later decision must serve this sentence.

## Step 2: the governing metaphor

Translate the invisible problem into **one physical idea** that can carry the whole story. Some
patterns (invent your own for the product):

| invisible problem | physical metaphor |
|---|---|
| depletion, burnout | pieces of the character being taken away by everyone who needs something |
| brain fog | something blocking what she sees: a fogged window, a frosted lens, a blur she wipes |
| losing momentum | a wind-up mechanism slowing down; a clockwork key in her back winding down |
| overwhelm | demands physically piling onto her: sticky notes, boxes, tabs stacking on her shoulders |
| social withdrawal | getting ready to go out again and again, but never crossing the doorway |

Choose the one with **familiar physical logic, obvious cause and effect, room to escalate, and a
satisfying reversal** at the end. Write the metaphor's three states: start, worst, reversed.

## Step 3: the hook (sound-off)

The hook is the metaphor at its most recognisable moment, with an immediate physical action.
Patterns:

- **take a common phrase literally** ("running on empty": she is a car-dash fuel gauge, needle
  on E);
- **exaggerate an everyday failure** (she opens the fridge and forgets why, five times, the fog
  thicker each time);
- **show an inner struggle as an outside event** (her to-do list climbs off the page and onto
  her shoulders);
- **show the problem at its most familiar moment** (3 p.m. at the desk, eyelids dropping).

Output: the hook concept, what the viewer recognises, the physical action, and why it stops the
scroll. It must read in ~1.5 s with the sound off. Write 3 hooks.

## Step 4: character and environments

- **Lead character**: someone the customer recognises as themselves: life stage, role,
  personality, wardrobe, a few memorable details, and two body states (before: posture and energy;
  after: posture and energy). The metaphor must be easy to read on her.
- **Environments**: the fewest locations the story needs (usually 2-3): what part of her life
  each one is, the key action there, recurring props (the props often carry the metaphor).

## Step 5: script (~110-140 words, ~45 s)

| beat | share | job |
|---|---|---|
| Hook | 0-8% | The metaphor at its most recognisable, with an action. |
| Recognisable problem | 8-20% | Name it in plain, lived words. |
| Escalation through daily life | 20-40% | 2-3 everyday moments, the metaphor getting worse each time. |
| Emotional consequence | 40-50% | What it is costing her (people, joy, work). |
| Product discovery | 50-60% | How she finds it; what it is and why it works, in one plain line. |
| Product use | 60-68% | The ritual, shown. |
| Small visible wins | 68-82% | The metaphor starts to reverse, one moment at a time. |
| Transformation / payoff | 82-94% | The opening image returns, reversed. |
| CTA | 94-100% | One instruction. |

Rules:
- Conversational, specific, grounded in a lived day. First person by default (tested default);
  a narrator works too.
- Write major lines so they **create something visible**. If a line has no picture, rewrite it.
- Real claims only (from the Brain).

## Step 6: the Visual Beat Map (stage `storyboard`)

Lock the script first, then map every line:

| script beat | the viewer needs to understand | visual translation | callback / payoff |
|---|---|---|---|

- **Script beat**: the exact line (or a faithful excerpt).
- **Needs to understand**: the emotional or commercial meaning, in plain words.
- **Visual translation**: ONE clear physical action, object, interaction or change. Use visible
  verbs: runs, drops, freezes, reaches, closes, piles up, hands off, returns, laughs, ignores,
  turns, leaves, opens, breaks, folds, sends.
- **Callback**: where a later moment can reverse or complete this one (can't send the email ->
  sends it; can't put the laundry away -> closes the full drawer; gets ready but can't leave ->
  walks through the door; pieces taken from her -> she is whole again).

Then **group beats into scene sequences** (one main idea each): name, script purpose, main visible
action, emotional job, callback. Then convert to the shared storyboard JSON: one scene per shot,
2-5 s each (tested default), with `imagePrompt`, `videoPrompt` and `refs`.

## Step 7: references (stage `references`)

- **Character sheet** (model-agnostic): one consistent lead; full-body front, 3/4 and side;
  one close portrait; 3-5 expressions the story needs (drained, frustrated, small realisation,
  relieved, confident); fixed wardrobe and defining features; clean, readable sheet.
- **Environment sheet**: the key locations as clear establishing views, the recurring props
  (including the metaphor objects in their start state), one consistent visual world.
- **Product reference**: the real product photo, attached whenever the product is in a shot.

**Look (tested default)**: a stylised 3D animated look (soft, cinematic, feature-animation
lighting) lets metaphors be literal without looking fake. A photoreal look works for subtle
metaphors (fog, a weight, a slowing clock) if you keep effects grounded. Pick one per ad.

GATE: the user approves the Visual Beat Map, then the sheets.

## Step 8: emotional VO (stage `audio`)

Write a voice-ready version with simple delivery tags where they help: [tired], [quietly],
[frustrated], [trying to laugh it off], [vulnerable], [small realisation], [warmer], [relieved],
[genuine smile in voice], [confident]. The tags should climb with the arc. Generate the VO with an
expressive TTS that reads tags (or translate them into the engine's style controls); get word
timestamps; the shot lengths follow the VO.

## Step 9: scene prompts (stage `video`)

Each shot's start frame: an image edit from the character sheet + environment sheet (+ product).
Each image prompt contains: the character summary, the environment, **the exact visible action**,
the emotional performance, the metaphor's current state, the product interaction if any, the
broad style, continuity reminders ("same face, hair and outfit as the sheet; the metaphor object
as in the previous shot but <one change>"), and "no text".

Video (best model type: an **image-to-video model** with good physics and expression, such as
Kling, Seedance or Veo) (tested default):

```
<the one action that shows the meaning, with cause and effect explicit>. <her emotional
performance>. <camera move, one>. <natural ambient sound if the model makes audio>. Keep her face,
outfit and the set as the start frame. No text.
```

e.g. "A coworker drops a thick folder on her desk and a sticky note flutters up and sticks to her
shoulder, joining the others; she sags a little under them, eyes closing for a second. Slow
push-in. Office murmur, a soft paper thud."

- Metaphor state changes are the key frames: generate the worst state and the reversed state as
  carefully as the hook.
- Build the reversal from the hook frame (image edit "same composition; now <reversed>"), so the
  callback is unmistakable.
- After each clip, check it against its Beat Map row: does the visible action communicate the
  meaning? If not, regenerate before moving on.

## Step 10: edit (stage `edit`) (tested defaults)

1. VO on the timeline; each clip cut on its line; cuts every 2-4 s.
2. Hook: the first frame is already mid-action; no logo, no title.
3. Captions: 2-4 words, clean bold sans, white with a soft shadow, lower third, never over the
   metaphor object or the product.
4. Music: a low, slightly melancholic bed for the problem, a lift at the product, warm at the
   payoff; ducked under the VO. SFX for the metaphor (thuds as things pile up, a wind-down creak,
   a clear "click" when it reverses).
5. End on the reversed hook image + the product + one CTA line. Export 1080x1920.

## QC checklist (from the method)

- [ ] The hook communicates the problem immediately, on mute.
- [ ] The metaphor is easy to understand with the sound off.
- [ ] Every important script beat has a specific physical action on screen.
- [ ] The product enters naturally, as part of her story.
- [ ] Change is shown through behaviour and consequence, not claimed.
- [ ] The strongest callbacks are paid off; the ending reverses the opening image.
- [ ] The character stays recognisable in every shot; the environments support the story.
- [ ] The ending resolves both the emotional arc and the product's role.
- [ ] Every claim is in the Brain; no text inside generated frames.

## Common failures and fixes

| failure | fix |
|---|---|
| Two or three metaphors competing | Keep one governing metaphor; cut the others or make them states of it. |
| Pretty shots that mean nothing | Go back to the Beat Map: each shot needs a visible verb tied to a meaning. |
| The metaphor is too abstract to read | Choose one with everyday physics (weight, fog, pieces, a doorway). |
| Product feels bolted on | Give it a discovery beat and a use beat; make it the cause of the reversal. |
| No payoff | Build the final shot from the hook frame, reversed. |
| The character drifts | Attach the sheet every time; repeat the defining details. |
| VO sounds flat | Add delivery tags that climb with the arc; pick an expressive voice. |

## Worked example

See `references/example.md` (a fictional iron supplement, the "pieces taken away" metaphor).
