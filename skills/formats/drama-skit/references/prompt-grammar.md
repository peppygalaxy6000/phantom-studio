# Take prompt grammar (reference mode, native audio)

Written for multi-reference, native-audio video models (e.g. Seedance 2.x reference mode). The
block order is load-bearing. Merge adjacent blocks on a simple take; never drop asset roles, prop
ownership or end states.

Set resolution, aspect ratio, duration and audio on the API call. Never in the prompt.

```text
【Generation Goal】
Generate <one sentence: what this take is>. The core subjects are <A> and <B>, and the principal
event is <one line ending in the state the take leaves behind>.

【Reference Asset Roles】
@Image1 is used for the <location>'s space, materials and lighting; do not use any people in it.
@Image2 is used for <A>'s facial features, skin and hair; do not use its background or clothing.
@Image3 is <A>'s character reference sheet. Use it ONLY for <A>'s clothing and body proportions.
Do not use its flat backdrop, its panel layout or its studio lighting, and do not reproduce the
multi-panel composition. The sheet shows several views of ONE single person: there is exactly one
<A> in this video and they appear only once in any frame.
@Image4 is used for <B>'s facial features, skin and hair; do not use its background or clothing.
@Audio1 is used for <A>'s voice timbre.   (optional)

【Unused Assets】
@Image5 is not used in this task for people, scenes, props, action, camera or sound.

【Characters】
<A>, <age, description>, wearing <wardrobe in words>, corresponds to @Image2 and @Image3.
<B>, <age, description>, wearing <wardrobe in words>, corresponds to @Image4.
Voice of <A>: <the identical voice sentence>. Voice of <B>: <...>.
Each character keeps their own appearance, clothing, dialogue and position throughout.

【Props】
The <prop> is the only one in the scene. At the start it is <owned by whom / resting on what>.

【Scenes】
The <location> references @Image1; use only its space, materials and lighting.

【Spatial Anchors】
<A> sits <anchored: "on the near side of the kitchen table, the window behind her">.
<B> stands <anchored>. They face each other across <the stable object>.

【Event Script】
0-5 seconds: At the start, <state of people, props, scene>. <One main event>. The camera <movement
+ subject + start + end>. <A> says in English: {<line>}. <B> listens with his mouth naturally
closed. At the end, <observable state, including who holds the prop>.

5-11 seconds: Continue from <state>. Cut to <new framing, centred on whom, what is behind them>.
<One main event>. <B> says in English: {<line>}. At the end, <observable state>.

11-15 seconds: <Concluding event>. Cut to <framing>. <A> says in English: {<line>}. At the end,
<final state: where every prop is and whose hand it is in>.

【Emotion】
The overall emotion shifts from <start> to <end>. After <trigger>, <A> first <immediate observable
reaction>. Then <two or three cues: eyes, brows, mouth, breath, gaze, hands> gradually <change>.
Finally <A> shows <target> through <observable performance>.

【Sound】
Use English for all dialogue, natural and conversational.
The ambience is <room tone / specific sounds>. <A camera shutter clicks once>
No subtitles or on-screen text appear. There is no music and no narration.

【Maintain Consistency】
Keep both characters' identities, faces and clothing, the <prop>'s count and ownership, the
spatial orientation of the <location> and the speaker relationship stable from the first second
to the last.
```

Symbols: music `(Soft piano plays)`, sound effect `<A door clicks shut>`, dialogue `{line}`. Do not
put character names in `<>` when `<>` carries sound effects.

## Translating bans into states

| ban (does not bind) | state (binds) |
|---|---|
| "the phone never floats" | "at the end, the phone is only in Dean's right hand" |
| "no identity drift" | "Rosa's appearance is defined by @Image2 throughout" |
| "nobody looks at the camera" | "Rosa looks at Dean, who stands off-frame beside the lens" |
| "no wardrobe changes" | "Rosa wears the heather-grey long-sleeve in every segment" |

Hands: describe contact, never gesture. "Two fingertips rest flat against her cheekbone and press
upward, staying in contact with the skin" survives; anything like a gesture renders as a raised
pointing finger.

Specialist camera terms are expanded into what you would see: shallow depth of field -> "she stays
sharp; the kitchen behind her falls into soft blur"; handheld -> "a slight continuous handheld
float, the camera tracking her head".

## Per-take checklist

- [ ] Every used asset has exactly one role; every unused asset is listed.
- [ ] Every character has a spatial anchor tied to a stable object.
- [ ] Every prop has an owner at the end of every segment it appears in.
- [ ] Each segment: one primary state change and an "at the end" clause.
- [ ] Every speaking segment binds speaker, line and "in English"; listeners' mouths closed.
- [ ] Camera instructions name subject, start and end; about one cut per 3-5 s.
- [ ] Wardrobe restated in words; voice sentences identical to the spec.
- [ ] No API parameters and no generic negative packs in the prompt.
