# UNPACK: the prompts

The prompts behind [I Built a 3D World Inside a Suitcase with Claude Opus 5.6 + Three.js](https://youtu.be/xWA4icyI0FY). Copy them, change them, and open your own product on a small world.

- **[The one-shot prompt](#the-one-shot-prompt):** paste it once to build the opening of the page.
- **[Step by step](#step-by-step):** the shorter prompts from the video, in order.

---

## The one-shot prompt

Open an empty folder in Claude Code and paste this. To make it yours, change the first block, **MY PRODUCT**, and keep the rest.

It was written after the page was finished, with the real sizes, timings and colours from its code. Your result will not be identical, so expect a few rounds of notes after it.

```text
Build a cinematic, scroll-driven 3D landing page with Three.js, Vite and TypeScript. Work until it is finished and checked in a real browser. Do not stop at a plan.

MY PRODUCT
- Product: a premium cabin suitcase called The Cabin 01, by UNPACK. 55 x 34 x 20 cm.
- What it opens on: a small Mediterranean island, with a white cliff, a sea arch and a stone village.
- Headline: "Go further. Carry less."
- Line under it: "A considered companion for wherever life takes you."
- Buttons: "Explore the journey" and "Shop Cabin 01".

THE STORY
A closed suitcase stands in a dark studio, open by a finger, with warm light leaking out. I scroll. It turns, lies down, its latches turn and the lid opens. An island rises inside it. The camera flies in, under the stone arch, and we are standing in the village. The sun goes down and the windows light up one by one. Then the camera backs out and finds the open suitcase glowing in the dark like a lantern.

THE RULE THAT MATTERS MOST
It is one continuous camera move through one 3D scene. The small island in the case and the place we stand in are the same model. No crossfade, no cut, no video, no second scene.

ONE TIMELINE
- The scroll gives one number, p, from 0 to 1. Everything on screen is calculated from p: the pose of the case, the camera, the island, the light.
- Never store progress from frame to frame. The same p always gives the same picture, so scrolling back closes the case exactly the way it opened.
- Use native scrolling, a fixed full-screen canvas, and real HTML text on top. No scroll hijacking and no snapping.
- Smooth the scroll a little so a mouse wheel does not look like steps.
- The opening is 520vh tall and the evening is 420vh.

THE OPENING, p FROM 0 TO 1
- 0.00 to 0.09: the case turns to its side.
- 0.03 to 0.14: it tips over and lies down on the stone.
- 0.16 to 0.21: close-up on the latches as they turn.
- 0.24 to 0.40: the lid opens on its hinge while the camera rises to look inside.
- 0.39 to 0.50: the rock comes up.
- 0.44 to 0.54: the sea fills in.
- 0.49 to 0.61: the houses rise.
- 0.53 to 0.63: the trees come last.
- 0.64 to 0.76: the camera drops toward the arch.
- 0.76 to 0.82: it flies through the arch, low over the water.
- 0.82 to 1.00: it slows down and stops in front of the village.
Field of view: 24 degrees in the studio, 28 over the open case, 46 inside the arch, 41 at the end. Ease every move in and out. Never let the camera pass through rock, lid or water.

THE SUITCASE
- Model it in code at its real size. No single fused mesh: two shells, two latches, hinge, four pods with two wheels each, a sliding handle, a rubber seal and a wool lining are separate parts, each with its pivot in the right place.
- Shells: rounded corners of about 5 cm, soft edges of about 2.5 cm, eleven shallow horizontal flutes.
- Metal: brushed, with fine lines that run across the case so highlights stretch sideways. Soft shadows in the seams and corners.
- Inside: charcoal wool, cognac leather edges, pale linen stitches, brass hardware.
- No part may cut through another, open or closed.

THE ISLAND
- One solid piece of land that fits inside the open base, with the sea touching the walls of the case.
- Pale limestone with ledges and cracks, a pointed arch cut by the waves, terraces, plaster houses with terracotta roofs, one bell tower, cypress trees.
- Everything stands on the ground. Nothing floats.
- Use free CC0 textures from Poly Haven for the stone, the plaster and the rock. Save them in the project and keep a list of sources and licences.
- Deep teal water with small waves, reflections, and foam where it meets the rock.

THE LIGHT
- Studio: near black, with soft boxes painted into a small room and turned into a reflection map. One narrow warm strip behind left for the rim, one wide neutral window in front left, one cool fill on the right, one bank overhead.
- Island: low warm sun, real shadows, a little haze.
- Evening: one more number, from 0 (golden hour) to 1 (night), moves the sun, the moon, the colour of the air and the lamps. The village does not change, only its light. Windows come on one by one, not all together.
- AgX tone mapping, a light bloom on lamps only, shallow focus in the close-ups.

THE LOOK
- Colours: background #0A0B0C, second #111316, graphite #24272A, text #F2EFE8, quiet text #B4B5B1. The only accent is brass, #D5AD78.
- Type: Manrope for headlines, Inter for text, Instrument Serif italic for one short line only. Host the fonts in the project.
- Headline: very large, tight, two lines, on the left. The case stands on the right.
- Text appears over calm, dark parts of the picture and never covers the product.
- Do not use: purple gradients, floating glass cards, random numbers, fake reviews, fake badges, emoji, or a grid of feature cards.

WHEN THE PAGE LOADS
The headline is there at once. The case rolls in from the right on its own wheels, the wheels really turn, it rocks once and settles, and the lid opens by a finger.

AFTER THE EVENING
End with one simple shop section: the case, three finishes that change the real metal (Graphite #5B5E62, Titanium #A8AAA9, Dune #B9A58B), a quantity, and an "Add to bag" button. Say clearly that it is a concept product and that nothing is sold.

FOR EVERYONE
- Phones: their own framing, not a cropped desktop. Buttons at least 44 px.
- Keyboard: everything can be reached, with a visible focus and a link to skip the film.
- "Reduce motion", or no WebGL: a still version with pictures rendered from the same scene.
- Silent. No calls to other servers.

SPEED
- Show the first scene first, and load the island while I read the headline.
- Do not draw what the camera cannot see.
- Lower the resolution by itself when the computer gets slow. Aim for 60 frames per second on a laptop.

WORK IN THIS ORDER, AND CHECK EACH STEP BEFORE THE NEXT
1. The case in the studio light, closed. It must look like a photo before you go on.
2. The opening: turn, lie down, latches, lid. Test it backwards.
3. The island growing in the case.
4. The flight through the arch to the village.
5. The evening and the way back out.
6. The text, the shop section, phones and the still version.
7. Speed.

HOW TO CHECK
After every step, open the page in a real browser and take screenshots at p = 0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.76, 0.8, 0.9 and 1, on a computer (1440 x 900) and on a phone (390 x 844). Look at each one like an art director. Tell me what looks wrong, fix it, and take it again. Then scroll to the end and back, and check that p = 0 looks the same as before. Commit to git after every step. At the end, tell me honestly what is still weak.
```

### Change it to your product

Only the first block has to change. Then replace the parts, the island and the finishes with your own. Some ideas:

- A perfume bottle that opens on a garden after the rain
- A coffee tin that opens on a mountain farm
- A camera bag that opens on a desert at night

If your product is soft or organic (a shoe, a face, an animal), make the model in Tripo or Blender first, and give Claude the file.

---

## Step by step

These are cleaned-up versions of what I typed while building the page, except the ideas prompt, which I wrote for the tutorial. They are easier to follow if it's your first 3D page.

### Before you start

```text
I want to build a 3D landing page with Three.js. Check what is missing on this computer, and set it up for me.
```

### Step 1. The idea

[2:21 in the video](https://youtu.be/xWA4icyI0FY?t=141)

```text
Give me 8 ideas for a creative landing page that people want to share. Each one starts with a normal object, and something impossible happens when you scroll.
```

Say the idea in one sentence to a friend. If they say "wait, show me", that's the one.

### Step 2. The brief

[3:12 in the video](https://youtu.be/xWA4icyI0FY?t=192)

```text
Build a landing page about a premium cabin suitcase.

Story: A closed suitcase stands in a dark studio. It lies down. It opens. An island rises inside. The camera flies in, under a stone arch, and we are standing in the destination.

Mood: dark studio, warm light, real metal. Only one accent color: brass.

Don't: no purple gradients, no floating glass cards, no random numbers.

The most important rule: one continuous camera move, not a crossfade between two pictures.
```

```text
Read the brief and give me a plan first. Do not build anything yet.
```

### Step 3. The suitcase

[4:15 in the video](https://youtu.be/xWA4icyI0FY?t=255)

```text
Model a cabin suitcase in code with Three.js, 55 x 34 x 20 cm. Parts: two metal shells, two latches, a hinge, four double wheels, a handle that slides, and a wool lining. Keep every moving part separate, so the lid can open and the wheels can turn.
```

```text
Make the metal look real: tiny brushed lines on the surface, soft shadows in the corners, and big studio lights that it can reflect.
```

### Step 4. Scroll and camera

[5:45 in the video](https://youtu.be/xWA4icyI0FY?t=345)

```text
Make one timeline from 0 to 1, put every camera move on it, and make it work backwards too.
```

Scroll down, then scroll back up. It should close exactly the way it opened.

### Step 5. The island

[6:37 in the video](https://youtu.be/xWA4icyI0FY?t=397)

```text
Grow the island in this order: the rock comes up, the sea fills in, then the houses, and the trees come last. Use free textures from Poly Haven for the stone, the plaster and the rock.
```

```text
Now give me the evening. As I scroll, the sun goes down, the moon comes up, and the windows turn on one by one. Keep the same village, only change the light.
```

### Step 6. The sections

[7:36 in the video](https://youtu.be/xWA4icyI0FY?t=456)

```text
https://www.inspora.design/posts/fabric-map-component Study how this folds, and adapt it to a paper map, with real creases. Keep my colors and my type.
```

```text
How can we show that this suitcase is strong, without a list of claims?
```

### Notes that work

[8:48 in the video](https://youtu.be/xWA4icyI0FY?t=528)

Take a screenshot, draw a box around the part, and write one sentence: what you see, and what you want to feel.

```text
When the page loads, the suitcase rolls in slowly from the right, and the wheels really turn.
```

### Step 7. The test

[9:20 in the video](https://youtu.be/xWA4icyI0FY?t=560)

```text
Open the page, scroll through it, take screenshots on a computer and on a phone, tell me what looks wrong, and fix it.
```

```text
Load the first scene first, don't draw what the camera can't see, and lower the resolution if the computer gets slow.
```

### The short version

[10:15 in the video](https://youtu.be/xWA4icyI0FY?t=615). Change the words in brackets.

```text
Build a one page website with Three.js about [my product]. Model it in code, with its real size, and keep every moving part separate.
When I scroll, it opens, and [a small world] grows inside. Then the camera flies in, in one continuous shot.
Use one timeline from 0 to 1, and make it work backwards.
Take screenshots, tell me what looks wrong, and fix it before you show me.
```

---

UNPACK is a concept product. Made with Claude Code and Claude Opus 5.6 by [Sourany](https://x.com/SouranyPhomhome).
