# Worked example: Rinsewell shower filter (fictional brand), 30 s song ad

## Brain (excerpt)

- **Product**: Rinsewell, a screw-on shower-head filter. Two-stage cartridge (KDF + vitamin C
  bead layer) that reduces chlorine in shower water. Swap the cartridge every 60 days.
- **ICP**: women 28-45 in cities with hard, chlorinated water; dry, tight skin and straw-like hair
  despite expensive products.
- **Angle**: "It's not your products, it's your water."
- **Offer**: 20% off the starter kit, link below.
- **Do/don't**: may say "reduces chlorine"; may not promise medical skin results or "cures".

## Script first (ordinary ad copy)

> Every morning she showers and her skin feels tight by the time she's dressed. Her hair snaps.
> She buys a richer cream, blames her age, blames winter. The real problem is the chlorine in her
> tap water, stripping her every single morning. Rinsewell screws onto your shower head in a
> minute; its vitamin C layer catches the chlorine before it touches you. Same shower, soft skin.
> 20% off the starter kit, link below.

## Lyric sheet (the version sent to the music model)

```
[Verse]
Seven a.m., the mirror's fogged
Skin pulled tight before I'm dressed
Hair that snaps like winter straw
I thought that I was doing my best

[Pre-chorus]
Blamed my age, I blamed the cold
Bought the cream in the golden jar

[Chorus]
Blame it on the water, ooh
Chlorine every morning, through and through
Blame it on the water, not on you

[Bridge]
Rinse-well on the shower head
Vitamin C that catches the chlorine first
Same old shower, softer skin instead

[Outro]
Twenty off the starter kit, link below
Blame it on the water, now you know
```

Style prompt:

```
Bright modern pop with a soft R&B groove, one warm female lead vocal, clear diction, vocal above
the instruments, playful finger snaps and light synth bass, mid-tempo, starts singing
immediately, no long intro, no added verses, no repeated sections, clean ending.
```

- "Rinsewell" is written "Rinse-well" so the model sings two clear syllables.
- Two takes made; take B chosen: every word intelligible, the voice sounds like the persona
  (late 20s/30s, warm), even though take A had the bigger mix.
- Measured length: 31.4 s; outro repeat after "now you know" trimmed at 29.8 s.
- Transcription diff flagged: "Rinse-well" (model 2 heard "rinse whale"), "chlorine" (both agree).
  User listened: correct in the take.

## Direction (approved)

- **Concept**: the hero is a young woman, Noor; the villain is personified chlorine: a small,
  smug, pale-green blob in a tiny swim cap that rides the shower spray. Mechanism room: a
  cross-section of her skin as a cosy brick wall whose mortar is crumbling.
- **STYLE block** (pasted everywhere):
  `Stylised 3D feature-animation look: soft rounded shapes, oversized expressive eyes, simplified
  smooth skin, saturated teal-and-coral palette, warm soft bathroom light, gentle bloom. NOT
  photorealistic, NOT a real person, NOT live action.`
- **Cast**: Noor only (+ the chlorine blob as a prop-character). Round tortoiseshell glasses keep
  her recognisable across expressions.

## Anchors (stage `references`)

| id | kind | prompt (abridged) |
|---|---|---|
| CAST_NOOR | character | STYLE. Character sheet, three poses on plain warm-grey: front waving, side-profile reaching for a shower knob, proud hands-on-hips. Noor, late 20s, deep-brown wavy shoulder hair, round tortoiseshell glasses, coral towel robe. Same design in all three. No text. |
| PROP_BLOB | prop | STYLE. Sheet of the chlorine villain: a small pale-green jelly blob, smug half-lidded eyes, tiny white swim cap, three poses. Colour "pale mint green, NOT yellow, NOT blue". No text. |
| SET_BATH | set | STYLE. Empty small city bathroom, teal tiles, chrome shower head, foggy mirror, one plant. No people, no creatures, no text. |
| PROD_LOCK | product | Image edit from the real product photo: STYLE applied to the object only. Reproduce the label: the word "RINSEWELL" exactly once, R-I-N-S-E-W-E-L-L, front face only, no mirrored or doubled letters. Real chrome and white body. |
| SET_SKIN | set | STYLE. Cross-section of skin as a cosy coral brick wall, cream mortar, some mortar crumbling and dusty; soft light from above. No characters, no text. |

## Storyboard (rows from the measured song)

| id | start-end | lyric | shot | parents |
|---|---|---|---|---|
| S01 | 0.00-2.10 | Seven a.m., the mirror's fogged | Close-up, slow push-in: Noor wipes a circle in the foggy mirror with her palm; her tired eyes appear behind her glasses. | CAST_NOOR, SET_BATH |
| S02 | 2.10-4.05 | Skin pulled tight before I'm dressed | Medium: she touches her cheek, the skin looks dull and slightly flaky, she winces. | CAST_NOOR, SET_BATH |
| S03 | 4.05-6.00 | Hair that snaps like winter straw | Insert: a comb drags through her hair; one strand snaps with a tiny "tink". | CAST_NOOR |
| S04 | 6.00-7.70 | I thought that I was doing my best | Wide: a counter crowded with expensive jars; she sighs. | CAST_NOOR, SET_BATH |
| S05 | 7.70-9.60 | Blamed my age, I blamed the cold | She squints at a calendar, then at a frosty window (two quick looks in one clip). | CAST_NOOR, SET_BATH |
| S06 | 9.60-11.40 | Bought the cream in the golden jar | She unscrews a plain gold jar (no label) and slathers cream on. | CAST_NOOR |
| S07 | 11.40-13.90 | Blame it on the water, ooh | HOOK SHOT: spotlight on the shower head; the smug chlorine blob slides out of a nozzle and waves. | PROP_BLOB, SET_BATH |
| S08 | 13.90-16.20 | Chlorine every morning, through and through | Cross-section: blobs ride the spray into SET_SKIN; mortar crumbles. | PROP_BLOB, SET_SKIN |
| S09 | 16.20-18.10 | Blame it on the water, not on you | Noor's face, relief: she lowers the gold jar, a small smile. | CAST_NOOR |
| S10 | 18.10-20.40 | Rinse-well on the shower head | Product used: her hands screw PROD_LOCK onto the shower head, label to camera. | PROD_LOCK, SET_BATH, CAST_NOOR |
| S11 | 20.40-22.90 | Vitamin C that catches the chlorine first | Inside the filter: a glowing orange bead layer; blobs bounce off it and fizzle away. | PROD_LOCK, PROP_BLOB |
| S12 | 22.90-25.20 | Same old shower, softer skin instead | AFTER of S02, same framing, derived from it: her cheek is smooth and has a soft glow; she smiles. | S02 |
| S13 | 25.20-27.60 | Twenty off the starter kit, link below | Product end card in-world: the filter on the shower head, steam, label sharp. | PROD_LOCK, SET_BATH |
| S14 | 27.60-29.80 | Blame it on the water, now you know | Noor towel-dries her hair, it swings soft; she winks to camera. | CAST_NOOR, SET_BATH |

## Two clip prompts

S10 (product use):
```
HOLD: Stylised 3D feature-animation look held exactly as the start frame; light unchanged; no
morphing, no new characters, no text appearing; the RINSEWELL label stays exactly as the start
frame, facing camera.
MOTION: Noor's two hands turn the filter clockwise onto the shower head one full turn; at the end
the filter sits snug on the shower head and her hands let go.
CAMERA: locked medium close-up on the shower head and her hands.
SOUND: a soft plastic click.
```

S12 (after, from S02 still):
```
HOLD: [STYLE] held exactly as the start frame; her face and glasses unchanged; no new characters,
no text.
MOTION: Noor slowly runs two fingertips down her cheek; the skin stays smooth with a soft warm
glow; she breaks into a small smile.
CAMERA: very slow push-in on her face.
SOUND: a soft contented exhale.
```

Audit notes recorded: S08 "use first 3.0 s, blobs multiply after"; S11 re-rolled once with the
named ban "the beads stay beads, no glass bottles".

## Edit notes

- Song is master; trims applied; outro cut at 29.8 s with a 0.6 s audio fade.
- Captions small, yellow active word, at 68% height; moved to the top band on S10, S11 and S13.
- Optional opening card (0-3 s): "It's not your skincare."
- Hook takes: H2 opens "My cream cost more than my rent" (made as a separate take from the lead
  song, cut in at "Seven a.m."), H3 opens "Nobody told me about the water".
