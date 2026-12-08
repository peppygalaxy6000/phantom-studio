---
name: drama-skit
description: >
  Performed drama / skit ad acted by generated characters with native voices: a family moment
  cracks, a witness raises the stakes, an authority shrugs, a peer reveals the real cause and the
  product, and the change is proved through other people noticing. Takes are rendered on a
  native-audio video model from locked cast sheets and locked set angles, then assembled
  frame-exact with captions and a title or post-style hook. Use for drama, skit, story, podcast
  or "remake this winning ad" requests with two or more characters talking.
phantom:
  label: Drama / skit
  oneLiner: A short acted drama with recurring characters, locked sets and native voices.
  defaultLengthSec: 90
  aspect: "9:16"
  needs: [image, image_edit, video_talking]
  optional: [tts, sfx, music]
  stages: [script, references, storyboard, video, edit, qc]
---

# Drama / skit

A little film. Characters talk to each other (not to camera), in rooms that stay the same from take
to take, with their own consistent voices. The viewer watches a story about someone like them, and
the product arrives as the answer a trusted peer gives, not as a pitch.

Two things make an AI drama look like one film instead of stitched clips: **locked sets** (every
camera angle of every room made as a still before any video) and **locked characters** (one sheet
and one voice sentence per person, reused verbatim). Everything in this skill serves those two
or the script.

## When to use

- Products with an emotional "who it's for" (family, health, ageing, money, confidence).
- Remakes of a proven drama ad with a new product (keep its beats, recast, re-set).
- Not for: a single person to camera (`ugc-talking-head`), or animated styles (`claymation`,
  `song-ad`).

## Structure

### The skeleton (10 blocks)

Full form runs 4-5.5 minutes; it is the version that sells hardest on long-watch placements.
The default 90 s cut keeps the same order and compresses (see below).

| # | block | full | 90 s cut | job |
|---|---|---|---|---|
| 1 | Cold open | 20 s | 10 s | Inside an identity moment (coaching, cooking, a birthday), warm. Then the crack: the symptom happens and a LOVED ONE sees it. Denial: "I said I'm fine." |
| 2 | The witness | 20-30 s | 10 s | A spouse or child raises the stakes with both ends of the family: the parent lost to this ("your father said that too") and the child who would lose out ("a little boy who won't remember you"). Ends on the order: "You need to fix this." |
| 3 | The authority | 25-40 s | 10 s | A doctor/expert gives the number plainly and the template advice everyone has heard. The authority supplies URGENCY, never the answer: "Then find something else. But find it fast." |
| 4 | Research | 7 s | 3 s | Phone screen: two "how to ___" searches. Nothing else. |
| 5 | The peer | 50-60 s | 20 s | The friend who HID it, worse off and fine now. "How?" -> the source in one word -> "What?" -> where it comes from -> "And it does what?" -> 4-7 short literal sentences ending on the result. |
| 6 | The fakes | 28 s | 7 s | "I'll just grab some online." "Don't." What the knock-offs really are, and why companies cut the corner. |
| 7 | The brand | 25 s | 10 s | "Which one's real?" Brand named ONCE. The visible tell. A regimen a tired person can do ("Every morning. That's it." "That's it?" "That's it."). The doubt answered flat: "And if it doesn't work?" "Then it doesn't work." |
| 8 | Day cards | 20-35 s | 8 s | DAY 14 / 30 / 60: proof through OTHER PEOPLE noticing, and the authority re-checking: "Whatever you're doing, don't stop." Nobody says "I feel better." |
| 9 | Payoff | 15 s | 6 s | With the witness: "You did it?" "We did it." The identity moment handed down. |
| 10 | Close | 10-20 s | 6 s | Either a to-camera moral (the only lens look in the ad, no sale language) or the last human beat then the camera drifts to the product in the scene. End card: product + a TRUE scarcity line + "Link below." |

Short cuts drop block 4 and merge 2 into 1 and 9 into 10 if needed; they keep the peer, the brand
and the proof-through-others.

## Script rules

1. Lines are 2-8 words. Every line answers the previous one. Only the peer and the fakes blocks
   contain longer speeches.
2. Grade 3-4 vocabulary. LITERAL mechanism; at most one plain image, no metaphor stacks.
3. Order of revelation: problem -> mechanism of the PROBLEM -> fear -> solution -> mechanism of the
   solution. Never hand over the solution before the fear.
4. The fear is a staircase with named stages, not an adjective.
5. Emotion is shown through body and behaviour (pressing the toes, going still, a swallow), never
   named. No cartoon reactions: no blushing, no big laughs. Reactions come AFTER their cause, small.
6. Never write a compound the video model cannot say. "Makes a compound that slows your sugar"
   beats a garbled Latin word. Test any essential hard name in the pilot.
7. Family lines are vague-specific ("a little boy who won't remember you"), not names.
8. Numerals as digits; ellipses for pauses, never em dashes.
9. The brand appears exactly once in dialogue (block 7), plus the end card.
10. Real facts only: claims, numbers, scarcity and offers come from the Brain.

### Hard words (each law fixes an observed failure)

- Split a hard word IN the line, two parts maximum: "sour... sop". Letter-number terms are three
  sounds: "A... one... C". Five-syllable splits read robotic.
- Never split a word two speakers trade back to back; write it plain for the second speaker.
- **Two-strike law**: a word slurs, re-roll once. It slurs again, STOP and rewrite the line
  ("on the dot" -> "like clockwork").

### Hook versions

The body is shared; each hook is one new short piece placed before it:
- **Title hook**: a white rounded title box with black text over the first ~5 s of the cold open
  ("My dad was always the one 'too tired' to play").
- **Post-style hook**: a social-post frame (name, handle, two lines of text) with the video playing
  inside its window; no captions while it shows.
- **Cold-open montage**: 3-4 muted shots from later in the film under a laid-over line.

## Takes (stage `storyboard`)

Split the script into **takes**: one scene each, at most the model's max length (usually 15 s;
up to 30 s on models that allow it), cut at a turn in the conversation, never mid-speech.
Name them `NN_block[_letter]` (`05b_peer_origin`); the name is the key for files and re-rolls.
Both halves of a split block share one location, one wardrobe and the same references, and the
second take restates the wardrobe in words (the model does not remember the first take).

Each take in the schema: `dialogue` holds the speaker-tagged lines, plus `speakers`, `location`,
`angles` (which plates each shot binds to) and `expect` (the exact words, speaker-tagged, for QC).

## Reference images (stage `references`)

1. **Cast**: per character, a front portrait first (realistic phone-photo look; the person must
   look real), then a **character sheet** made from it in one pass so the views cannot disagree,
   then a close-up face. A **description string** per character (age, look, wardrobe) used
   verbatim in every take.
2. **Voice sentence** per character: age, warmth, pitch, accent, tone. Identical in every take.
   The video model's own voice (native audio) gives perfect sync; consistency comes from that
   sentence never changing.
3. **Locked sets: master + angle plates.** A room named in words is re-imagined in every take
   (seats swap, windows appear). A single plate still drifts when the take cuts to angles the
   plate does not show. So before any video, per location:
   - a **master plate** of the empty room;
   - **angle plates** made from the master + the cast sheets + the product sheet: `A` person 1's
     single (seat, body turn, eyeline stated), `B` person 2's single (mirror eyeline), `C` the wide
     two-shot (opens a scene only), `D` an insert (table, hands, product);
   - every plate repeats the same SET paragraph: who sits on which side, every prop and its fixed
     place, the light.
4. **Product sheet**: the real product, label exact; it appears as the real product.

GATE: the user approves the cast and the angle plates. Every later shot binds to one plate.

## Video prompts (stage `video`)

Best model type: **a native-audio, multi-reference video model such as Seedance 2.x** (reference
mode: images for faces/sets, optional audio refs for voices). It is a **state model, not a
shot-list model**: it plays forward from a start state to an end state and invents whatever you
did not pin down. So you state what is TRUE at the end of each time segment.

Use the block grammar in `references/prompt-grammar.md`. The laws, each paid for by a failed take:

- **Prop ownership**: every prop has a named owner (a hand or a surface) at the end of every
  segment, and appears only in frames that contain its owner's hand. Unowned props float.
- **Spatial anchors**: bind every character to a stable object ("on the far side of the kitchen
  counter, the window behind him"), never to screen-left/right. An unanchored character is
  rendered in another room.
- **End states, not prohibitions**: "never floats" does not bind; "at the end, the phone is only
  in Dean's right hand" does. Two negatives that do help: "No subtitles or on-screen text appear."
  and scoped "do not use the background/clothing from @ImageN".
- **Camera = movement + subject + start + end**: "holds a close shot centred on her eyes, head
  fully in frame, cutting at the collarbone", not "tight single".
- **Cuts are events inside a segment**, about one per 3-5 s. A numbered shot list collapses into
  one locked wide.
- **One primary state change per segment**; dense scenes get fewer segments, not more.
- **One speaker per shot**; listeners' mouths "naturally closed"; "Use English."; brand written
  phonetically.
- Every attached asset has one explicit role; every unused asset is listed as unused (unassigned
  assets get reactivated). Five or fewer references per take. A multi-view sheet needs the guard
  "several views of ONE single person: exactly one X in this video".
- Resolution, aspect, duration and audio are API parameters, never prompt text.
- No costume business inside a take (shoes on/off); objects morph mid-motion.

Pilot the longest two-hander first. When it passes QC, render the rest in parallel.

## Edit (stage `edit`)

- **Frame-exact assembly** (the lip-sync bug that is really an editing bug): generated files are
  not frame-clean (audio a frame short, picture starting late). Joining them with a stream-copy
  concat lets the errors add up until voices run 0.2-0.3 s ahead of lips. So: cut each segment to
  a whole number of frames; rebuild the soundtrack sample-exact (each segment's audio padded or cut
  to exactly frames x samples-per-frame, e.g. 1600 at 48 kHz / 30 fps) and join as raw PCM; re-time
  the picture to a strict 30 fps clock. Then **measure** each dialogue segment against its source
  take (audio cross-correlation vs frame match); over ~45 ms fails the build.
- **Captions**: mid-lower screen (~78% height), white with a soft dark shadow, 2-3 words / up to
  ~18 characters per group, held until the next group; none over a post-style hook frame.
- Day cards: clean white text cards ("DAY 30") over a short insert.
- **No music** by default: ambience and voices. If a take's prompted ambience already has crowd
  reactions, do not add SFX copies (doubles). Overlay only what ambience cannot make (stings,
  buzzers), anchored on word timestamps. Music beds, if allowed, ~0.25 under dialogue.
- Loudness about -14 LUFS; 1080x1920 30 fps.
- Cheaper than a re-roll when the line is right and the picture fails briefly: a cutaway, a
  push-in, or a crop over that moment.

## QC checklist

- [ ] Transcript of every take matches its `expect` file, line by line, in the right mouth (a brand-name or number miss is checked by ear before re-rolling).
- [ ] Contact sheet (2 frames/s) vs the angle plates: same room, same seats, props in place, wardrobe, hands, no extra person.
- [ ] Same face, wardrobe and voice per character across all takes (listen to each character's takes back to back).
- [ ] Lip sync measured on the final file (every dialogue segment within ~45 ms).
- [ ] Product shown as the real product, name pronounced right, said once.
- [ ] Physical actions possible: nothing passes through solids, nothing floats.
- [ ] Captions match the audio; none over the post-style hook; no music unless allowed.
- [ ] Every claim, number and scarcity line is real.
- [ ] Watched once end to end at 1x, with a frame check at every cut that changes location.

## Common failures and fixes

| failure | fix |
|---|---|
| Room changes between takes | Location was not locked as angle plates, or a plate was re-rolled without re-deriving the angles. Re-derive; re-roll only affected takes. |
| A phone/prop floats | Give it an owner hand at every segment end; keep the owner's hand in frame. |
| Character appears in the wrong room | Add a spatial anchor sentence tied to a stable object. |
| Static wide for the whole take | Too many numbered shots; describe 1 cut per 3-5 s as events with subjects. |
| Last line said by the wrong person | Give it its own tight single on the speaker plus a turn guard (who speaks, whose mouth stays closed). |
| Voices drift after a few minutes | It is the edit: rebuild frame-exact and re-measure. |
| Voice changes between takes | Identical voice sentence; same audio-ref slot per character. |
| A word slurs twice | Rewrite the line. |
| Dialogue comes back in another language | "Use English." in every take. |
| Moderation rejection | Rewrite the phrase (studio names, gore, explicit medical words). |
| Four copies of a character | The multi-view sheet guard is missing. |

## Worked example

See `references/example.md` (a fictional joint balm, 90 s cut, takes and one full take prompt).
