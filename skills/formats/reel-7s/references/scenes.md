# Scene library + worked batch

## Scenes

Each scene's full prompt is a description (setting, 2-3 foreground props, light) ending with:
"Realistic, lived-in, slightly imperfect everyday look, natural phone-camera exposure. No text, no
logos, no brand names."

| id | name | camera modes | fits |
|---|---|---|---|
| car_day | Parked car, daytime | selfie | all |
| car_night | Parked car, night | selfie | fragrance, beauty, nightlife |
| bathroom_counter | Bathroom sink counter | candid | beauty, skincare, fragrance, wellness |
| bathroom_mirror | Bathroom mirror selfie | selfie | beauty, fragrance, grooming |
| kitchen_morning | Kitchen, morning | selfie, candid | food, drinks, wellness, home |
| bed_unmade | Unmade bed, afternoon | candid | wellness, apps, fashion, sleep |
| couch_evening | Couch with blanket, evening | candid | home, snacks, apps, wellness |
| desk_home | Home office desk | candid | tech, apps, career, productivity |
| sidewalk | City sidewalk | selfie | fashion, fragrance, tech |
| vanity_ringlight | Vanity with ring light | candid | beauty, fragrance, skincare |
| cafe_window | Coffee shop window seat | candid | all |
| gym_locker | Gym locker room | selfie | fitness, grooming, wellness, drinks |
| closet_ready | Closet, getting ready | candid | fashion, fragrance, beauty |
| balcony_golden | Balcony, golden hour | selfie | fragrance, lifestyle, luxury |
| grocery_aisle | Grocery store aisle | selfie | food, home, wellness |
| patio_back | Backyard patio | candid | home, food, lifestyle |
| hotel_room | Hotel room | candid | travel, fragrance, luxury |
| entryway | Apartment entryway | selfie | fragrance, fashion, grooming |
| airport_gate | Airport gate | selfie | travel, fragrance, tech |
| laundry_room | Laundry room | candid | home, cleaning |
| dining_table | Dining table, daylight | candid | all |
| restaurant_date | Restaurant table, evening | candid | fragrance, fashion, luxury |

Pick distinct scenes per batch; a repeat is allowed only with a different time of day and camera
mode.

## Worked batch: Dewline lip oil (fictional brand), 4 of 10 slots

**Brain**: Dewline tinted lip oil, shade "Fig", jojoba + raspberry seed oil, non-sticky, $18.
Persona: women 20-30, hate sticky gloss, reapply lip balm all day. Angles: A1 "not sticky",
A2 "lasts through coffee". CTA: "Link's below."

**Creator**: Leah, mid-20s, honey-blonde wavy lob, green-grey eyes, straight soft brows, light
warm skin with freckles across the nose, slim build, thin gold chain necklace (signature).
Voice: "bright mid-20s American voice, quick, friendly, a little conspiratorial".

| # | angle | archetype | scene / mode / style | overlay | spoken line (12-16 words) | action |
|---|---|---|---|---|---|---|
| 01 | A1 | problem | car_day / selfie / classic | "why is every gloss so sticky" | "If your gloss glues your hair to your face, try this Dewline oil. Link's below." | swipes the wand once, presses lips |
| 02 | A2 | unexpected | cafe_window / candid / box_white | "still there after my latte??" | "Okay I just finished a whole latte and it's still here. Dewline, Fig. Link's below." | lifts the cup, shows the rim clean |
| 03 | A1 | doubter | bathroom_mirror / selfie / box_white | "i thought lip oils were all hype" | "I was so sure lip oils were hype, but this one isn't sticky at all. Link's below." | taps lips with a fingertip, shows it clean |
| 04 | A2 | friendasked | couch_evening / candid / classic | "my roommate keeps stealing this" | "My roommate keeps stealing this Fig lip oil, so now we have two. Link's below." | holds up two bottles, then one |

Judge scores: 01 27/30, 02 26/30, 03 25/30, 04 24/30 (specificity 3, kept).
Uniqueness: first two words all differ ("If your", "Okay I", "I was", "My roommate"); four
archetypes, four scenes, two modes balanced.

Keyframe prompt (slot 02, abridged): "{Leah locked appearance}. Oversized cream knit sweater.
Seated at a coffee-shop window seat, a half-finished latte on the table, holding the Dewline bottle
from the reference beside her chin, label facing camera, phone propped on the table at chest
height. Overcast daylight from the window. Realistic, lived-in, natural phone-camera exposure. No
text, no logos other than the product label."
