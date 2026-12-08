# Worked example: Mossgrove gut gummies (fictional brand), 75 s claymation story

## Brain (excerpt)

- **Product**: Mossgrove Daily Gut Gummies: a prebiotic fibre blend (inulin from chicory root,
  green banana flour) plus 3 named probiotic strains, 2 gummies a day, apple flavour, no added
  sugar. Bottle of 60.
- **ICP**: women 35-55, bloated by mid-afternoon, tried kombucha and "detox" teas.
- **Offer**: 15% off the first bottle, 60-day money-back guarantee. Real facts only.
- **Don't**: no disease claims; say "supports digestion", "less bloated feeling".

## VO (made first; ~190 words, measured 74.2 s at 0.93x)

```
This is Hana. She runs the bakery on Elm Street, and she has never missed a morning. But lately, by
three o'clock, her apron feels two sizes too small.
It started at her niece's birthday, when her sister leaned over. "Are you alright? You look so
uncomfortable." Hana laughed it off, and quietly undid her top button.
Online, everyone swore by kombucha and detox teas. So she tried them. The kombucha fizzed, the teas
sent her running, and by three o'clock, the bloat was back.
Here is what nobody told her. Deep in your gut is a tiny garden. The good bacteria are the
gardeners, and they need fibre to eat. Without it, the garden runs wild, and the weeds make gas.
Mossgrove brings the gardeners and their food together. Chicory root and green banana flour feed
them, and three named strains join the crew, so the garden grows back calm and tidy.
Her friend at the market handed her a bottle. "Two a day. That's it."
Two weeks later, three o'clock came and went, and the apron fit just fine.
Get fifteen percent off your first bottle, with a sixty-day money-back guarantee. Tap below.
```

Character line: the sister's line and the friend's line are separate TTS voices placed at their
beats. "Mossgrove" is checked by ear.

## Sheets

| id | kind | key words |
|---|---|---|
| HANA | cast | woman about 45, round face, rosy-tan clay skin with pressed-dot freckles, dark hair in a low bun with cut strand grooves, flour-dusted navy apron over a mustard knit jumper; close-ups: proud smile, uncomfortable wince, quiet worry. Before state: a slightly puffed tummy under the apron. |
| HANA_AFTER | cast (from HANA) | same face and clothes, relaxed posture, apron lying flat, brighter cheeks. |
| SISTER | cast | about 50, grey pixie cut, round red glasses, teal cardigan. |
| FRIEND | cast | about 60, white curly hair, green market apron. |
| GARDENERS | cast | tiny gut-garden crew: round clay gardeners in straw hats and green overalls, watering cans. |
| BAKERY | set | empty miniature bakery: wooden counter, bread on shelves, chalkboard with blank coloured shapes (no writing), morning light. |
| PARTY | set | empty miniature living room with bunting (plain colours, no letters), a cake on a table. |
| GUT | set | cross-section of the gut as a terraced clay garden in a soft pink tunnel: rows of plants, some overgrown with grey weeds puffing small clay gas clouds. |
| FAILS | prop | a plain amber bottle of fizzy drink and a plain paper tea box, no logo, no writing. |
| PRODUCT | product | the real Mossgrove bottle, label exact, M-O-S-S-G-R-O-V-E. |

## Sections

| id | time | sheets | shots |
|---|---|---|---|
| SEC01 Hook | 0.0-10.6 | HANA, BAKERY | SH01 Hana slides a tray of loaves onto the shelf, proud. SH02 Close-up: she glances down at her apron, smile fading (the "But lately"). SH03 She tugs the apron band, which looks tight. |
| SEC02 Party | 10.6-22.4 | HANA, SISTER, PARTY | SH04 wide: the birthday, cake. SH05 the sister leans in (lips closed). SH06 Hana forces a laugh. SH07 insert: her fingers undo the top button under the table. |
| SEC03 Broken loop | 22.4-35.0 | HANA, BAKERY, FAILS | SH08 phone glow, eyebrows up. SH09 she pours the fizzy drink, it foams over. SH10 she hurries out of frame clutching the tea box. SH11 clock at three, she sags against the counter. |
| SEC04 Garden | 35.0-49.8 | GUT, GARDENERS | SH12 fast push-in toward her tummy until clay fills frame. SH13 the garden revealed, wide. SH14 gardeners stand idle by empty seed sacks. SH15 weeds grow, grey clay gas clouds puff up. |
| SEC05 The fix | 49.8-61.0 | GUT, GARDENERS | SH16 orange chicory-root chunks and green banana pieces drop from above like supplies. SH17 three new gardeners in coloured hats march in. SH18 the crew pulls weeds and plants neat rows; clouds shrink. |
| SEC06 Handover | 61.0-66.5 | HANA, FRIEND, PRODUCT | SH19 market stall: the friend presses the bottle into Hana's hands, label to camera. SH20 close-up: Hana reads the label. |
| SEC07 After | 66.5-71.0 | HANA_AFTER, BAKERY | SH21 the shop clock at three; Hana hums, apron flat, kneading dough. |
| SEC08 Offer | 71.0-74.2+1.0 | PRODUCT, BAKERY | SH22 the bottle on the bakery counter beside a loaf, two gummies in a small dish, morning light. |

## SEC04 prompt (multi-shot reference mode)

```
@Image1 is the location reference for the gut garden: use it only as the design reference for
this place (its terraces, plants, tunnel walls, colours and materials) whenever a shot is set
there; frame it freely with each shot's own camera and lighting, and never show @Image1 itself as
a still frame. @Image2 is the character sheet of the gardeners, tiny round clay gardeners in straw
hats and green overalls: use @Image2 only as the identity reference for them; never show the
sheet itself, its plain backdrop or the characters standing in a row.
Shot 1 (0.0-2.4 s): Extreme close-up, fast push-in toward the front of a mustard knit jumper and
navy apron until the knit fills the frame.
Shot 2 (2.4-6.0 s): Wide, slow pull-back. A terraced clay garden inside a soft pink tunnel is
revealed, rows of small plants, warm light filtering in from above.
Shot 3 (6.0-10.1 s): Medium, static. Three gardeners stand idle beside empty cloth seed sacks,
one leaning on a rake, one yawning.
Shot 4 (10.1-14.8 s): Medium, slow push-in. Grey clay weeds sprout fast between the rows and puff
small round grey clay clouds that drift upward.
Stop-motion claymation film aesthetic, hand-sculpted plasticine, matte clay with fingerprints,
shallow miniature-set depth of field. Ambient sound only: a soft underground hum, a few tiny
puffs. No narration, no dialogue, no music, no subtitles or on-screen text.
```

## Edit

- VO master; each shot cut on its phrase; 0.25 s lead/tail; music bed (warm acoustic, low) under,
  fading over SH22.
- Captions one-two words, white all-caps with black stroke, just above centre; moved above the
  bottle on SH19, SH20, SH22.
- SEC06: as "chicory root" and "green banana flour" are named earlier, small clean icons can
  float around the bottle on SH20 as a recap.
- End card holds 1.0 s with "15% OFF + 60-DAY GUARANTEE".
