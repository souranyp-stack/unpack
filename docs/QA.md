# QA report

27 December 2026, fifth round: the tests. Production build, Google Chrome 159, headless and muted, on an Apple M4 Pro.

## Scores

These are the builder's own marks against `kit/docs/QA-SCORECARD.md`, not an outside judgement. The goal was 9.5. The last column says what holds each one back.

| Category | Mark | Evidence | What keeps it from more |
| --- | --- | --- | --- |
| Art direction | 9.5 | Gallery, every section on desktop and phone; no edge visible at any join | |
| Motion | 9.5 | The camera and the case are compared in 800 small steps on the way out and across the last chapter; no jump. Scrolling back rebuilds every state | Judged from frames and tests, not by a person scrolling |
| Materials and realism | 9 | Close-ups 02 to 05, 07, 08, 10, 14, 15 | At full size cypresses look scaly, and two caves show the square end of a foundation wall. The destination pictures were enlarged from 1672 px |
| UX and shop | 9 | Tests cover every destination, part, material and finish, the zip, the bag and changing your mind at the end | |
| Accessibility and mobile | 8.5 | axe finds no WCAG A/AA problems on either version; 6 screen sizes; keyboard; touch | No screen reader or real phone used. axe cannot judge text drawn over the 3D canvas |
| Performance | 8 | Tables below | 17.8 MB in all. No weak laptop or real phone to measure on |
| Reuse | 9 | README, content file, asset list, licences, a script for every picture | The sneakers need a credit line |

The look and the motion reach the 9.5 that was asked for in the builder's own view; the whole does not. Real devices, a lighter download and an outside eye are the next steps.

## The tests, new in this round

A chapter between "A closer look" and the shop. It answers "why buy this one" with the real 3D case instead of a list of claims.

| Test | What happens | What the visitor can do |
| --- | --- | --- |
| Drop it | It is lifted to table height, falls on one corner, bounces and rocks upright. The stone cracks | Drop it again, at real speed |
| Soak it | Rain, beads and running drops on the shell, rings on the wet stone | |
| Touch it | The latches turn, the lid opens and the handle rises by themselves. The wool is dry | Open and close it |
| Stretch it | A pleated collar comes out of the seam: 20 to 26 cm deep, 32 to 41 litres | Pull it wider or slimmer |
| Stow it | It slides into the bin above the seats of an airplane and the door shuts | Pull it wider: the door opens, the case backs out, and the page says it will not fit |

- **These are animations, not measurements.** Strength, water, automatic opening and all sizes are sample features of a concept product, as the notice in the shop says. For a real product, replace them with tested figures before publishing.
- The sizes count the wheels. The model is drawn a little larger than life; its proportions match 55 x 34 x 20 cm. Limits differ between airlines, so the page promises none by name.
- The collar and airplane add 0.25 MB. In the still version the five tests are pictures.

## The evening, from the fourth round

- Scrolling past the arrival turns the golden hour into dusk and then a moonlit night. Windows and lanterns light up one by one and are mirrored in the sea.
- "Hold the sun" lets visitors set the hour by drag, touch or arrow keys. Scrolling on lets it go.
- The camera backs out through the arch and finds the open suitcase in the dark, lit by the village inside it.
- At the top of the page the case waits a finger open with light leaking out. It opens a little more when the pointer comes near or the first button has focus, and shuts as the journey starts.
- The models are squeezed at build time, so the page is lighter on any host.

Found and fixed on the way: a studio lamp lit the hillside at night, the sun control was unreadable over pale cliffs and overlapped the headline on phones, and moonlight shone through the foot of the cliffs.

### Beside Minamo House

The page this round was measured against, on the same computer, headless and muted.

| | Minamo House | This page |
| --- | --- | --- |
| Download | home 3.1 MB, walk 2.4 MB | 17.8 MB, 10.0 MB of it before the page is ready |
| Whole page can be scrolled | about 60 s after opening the walk | at once; 3D ready in 1.5 s on a quiet computer |
| Frames per second | 57.6, slowest frame 117 ms | 59 to 60, slowest frame 33 ms |

It is still far lighter, and its single idea is understood in a second.

## Tests: 45 of 45 pass

| File | Covers |
| --- | --- |
| `tests/departure.spec.ts` | The entrance and its wheels, the header, the way out to each of the three places without a jump, changing your mind at the end, the footer's zip by hand, scroll and keyboard |
| `tests/evening.spec.ts` | Nightfall both ways, the camera without jumps from the arrival to the lantern, holding the sun by hand and by keyboard, the case that waits a finger open |
| `tests/proof.spec.ts` | All five tests forward and back, dropping again, opening by hand, the wide case refused by the bin and the slim one accepted, by keyboard; the still version; words and controls inside the screen at three sizes |
| `tests/scroll.spec.ts` | Film forward and back, the ride inside the case, the packing order and the closing, the zip, header and skip links, Back button, links straight to a section, resizing at four places on the page |
| `tests/choices.spec.ts` | Destinations, parts, materials and light by click, key and drag; finish, turning, opening, quantity, bag |
| `tests/layouts.spec.ts` | 1440x900, 1280x800, 768x1024, 390x844, 360x800, 844x390; reduced motion; no WebGL |
| `tests/conditions.spec.ts` | Reload mid-film, PageDown, violent scrolling, touch swipes, a 1.6 Mbps line, an early order, axe audits |

The tests also fail on console errors and missing files in the runs that watch for them.

## Speed

Real scrolling through the whole page, down and up (`studio/perf.mjs`).

| Average frames per second | Desktop 1440x900 at 2x, computer fairly quiet | Desktop, graphics chip about 80 % taken by other programs | Phone layout 390x844 at 3x, busy |
| --- | --- | --- | --- |
| Opening film | 60 | 32 to 59 | 60 |
| Evening | 59 to 60 | 32 to 60 | 46 to 60 |
| Destinations | 60 | 38 to 60 | 60 |
| Every other section | 60 | 55 to 60, once 32 in the shop | 60 |
| Slowest single frame | 33 ms | 300 ms | 50 ms |
| Resolution the page kept | 100 % | 62 % | 86 % |

The quiet run was made before the last two small changes (shade behind the sun control, shadows redrawn every third frame while only the sun moves). The computer has been busy since. Compared in alternation inside one page, the second change saves 1 to 2 ms a frame, and the evening costs about as much as the opening film.

While the coast was being built the computer was overloaded, so its versions were timed in turn, best frame of 40 (`studio/cost.mjs`). 60 frames a second allows 16.7 ms.

| Best frame at 2880x1800, busy computer | Second-round coast | New coast, first version | New coast, now |
| --- | --- | --- | --- |
| Hero, for comparison | 5 to 6 ms | 5 to 8 ms | 7 ms |
| Coast in the case | 11 to 13 ms | 13 to 23 ms | 14 ms |
| Arrival at the village | 7 to 8 ms | 14 to 27 ms | 12 ms |

The land, the houses and the plants are now cut into squares, so what is out of view is not drawn, and small parts are left out of the sea's reflection. The picture stays the same (similarity 0.997 or more in six places). The page also shares one light baker now, so it builds 79 shader programs instead of 101.

| | Desktop 1440x900 at 2x | Phone layout 390x844 at 3x, phone settings |
| --- | --- | --- |
| Largest paint (target 2.5 s) | 0.08 s; 0.16 to 0.46 s when busy | 0.07 s; 0.29 s when busy |
| Layout shift (target 0.1) | 0.001 | 0.010 |
| 3D ready | 1.5 s; 6.5 to 8.7 s when very busy (the version before this round took 7.1 to 9.4 s in the same minutes) | 1.5 s; 3.6 s when busy |
| Longest freeze while loading | 0.14 s; 0.39 to 0.63 s when busy | 0.14 s; 0.29 s when busy |

- Measured again with the tests chapter in, computer quiet: 60 frames per second in every chapter, down and up, slowest frame 17 ms.
- Everything comes from a local server, so real network delay is left out. A full visit downloads 17.8 MB (`studio/weight.mjs`): models 8.0, textures 5.3, pictures 2.5, code and fonts 1.1, page and data 1.0. The build before this diet downloads 25.9 MB in the same measurement. The whole built site is 21 MB on disk; it was 36.5.
- The diet kept every picture's size and every triangle. Pictures became AVIF, the models are packed tighter, and only Latin fonts are shipped. Old and new were compared scene by scene: 41 to 58 dB apart, no difference seen in crops at full size. It needs a browser from about 2023 on (Safari 16.4 or newer), as the page did before. The things to pack and the chosen place load after the page is ready.
- On a 1.6 Mbps line the words and the shop work first and the 3D takes minutes.
- When a computer is busy the page lowers its own resolution. It fell to 64 % on desktop in the busy run.
- The phone column is this Mac drawing a phone-sized page. It says nothing about a phone's own speed.

## The footer

It was small text laid straight on the last picture. It now has a surface of its own: the picture is zipped shut along its foot, and scrolling on, or pulling the slider, opens it onto an ivory linen lining. Text on the lining has a contrast of 5.0 to 15.2 to 1 in all three places. The line for changing your mind moved from the picture into the footer. Found on the way: a quick pull shut again when let go, the shut zip hid the wheels, a hidden canvas counted as a layout shift on phones, and a long name pushed the phone layout wide.

## Found and fixed in the third round

- The camera snapped by 9 mm just before packing began: it aimed at a point that had already moved.
- A patch of the stone stayed lit after the lid had shut over the camera.
- The telescopic handle started with a jolt.
- The tall photographs of the places could show their mirrored edge on narrow and very wide screens. They now stay inside their own edges.
- Cliff joints could run along the rock face and leave thin flaps of stone in front of hollows. Blocks are now chosen along the face.
- The maker's plate on the lid was mirrored.
- On a phone held sideways, the last headline sat under the header.
- The lid, camera and case are checked for jumps in small steps by `studio/joins.mjs` and `tests/departure.spec.ts`.

## Found and fixed in the second round

- The sea covered the straps and dividers of the new interior. The dividers now fold flat and the straps sink before the coast rises.
- Resizing the window after the map could leave the lens reading a picture of the old size, with graphics errors on every frame.
- After Back, a delayed jump could pull visitors away from where they had scrolled to.
- The packing scene drew everything four times per moving frame. It now draws three times, without stitches nobody could see.
- After a resize the case could look stretched for up to half a second. It now follows the window at once.
- The clothes and small goods held up the opening. They now load after the page is ready and are first drawn while it is at rest.
- The zip's label area covered the "Add to bag" button.
- On phones, part names stayed on screen after their chapter and the footer sat on the last button.
- The version without motion had its last headline on top of the packed case. Packing now has its own picture.

## Found and fixed in the first round

- Back button: a late jump pulled visitors away from where they had returned to.
- Slow line: "Add to bag" pressed before the script arrived reloaded the page and lost the order. It is now kept and completed.
- Tablet: the case was cropped in the hero and the shop.
- Phone on its side: words sat on the destination picture and on the close-ups.
- Graphite and titanium looked almost alike.
- Start-up froze for 1.6 s, and the first scroll stuttered for 0.55 s.

## Not tested

Safari, Firefox, Edge, Windows, any real phone or tablet, screen readers, and a computer with a weak graphics chip. Try Safari and one mid-range Android phone before launch.

## Differences from the kit

- Headline tracking is -0.042em and -0.034em, not -0.055em, after measuring the reference sites (`research.md`).
- Only the Mediterranean is a full 3D landscape. The three places at the end are real 3D foregrounds, about ten metres deep, in front of a picture.
- The kit's starter model gave the proportions and part names. The shipped case is rebuilt from code.

## Gallery

Remade with `node studio/gallery.mjs desk1`, `desk2`, `desk3`, `desk4` and `small`.

| | |
| --- | --- |
| ![Hero](gallery/01-hero.webp) | ![Latch turning](gallery/02-latch.webp) |
| ![Coast in the case](gallery/03-coast-in-the-case.webp) | ![Through the arch](gallery/04-through-the-arch.webp) |
| ![Arrival](gallery/05-arrival.webp) | ![Dusk](gallery/05-dusk.webp) |
| ![Evening](gallery/05-evening.webp) | ![The case as a lantern](gallery/05-lantern.webp) |
| ![Map folding to Kyoto](gallery/06-map-folding.webp) | |
| ![Inside the case, in the corner](gallery/07-inside-corner.webp) | ![Inside the case, under a strap](gallery/08-inside-brass.webp) |
| ![Taken apart](gallery/09-craft.webp) | ![Close-up](gallery/10-closer-look.webp) |
| ![Dropped on stone](gallery/20-test-drop.webp) | ![In the rain](gallery/21-test-rain.webp) |
| ![Opens by itself](gallery/22-test-open.webp) | ![The collar pulled out](gallery/23-test-size.webp) |
| ![In the bin above the seats](gallery/24-test-plane.webp) | |
| ![Configurator](gallery/11-configurator.webp) | ![The art of packing](gallery/12-packing-title.webp) |
| ![Things finding their places](gallery/13-packing.webp) | ![Packed](gallery/14-packed.webp) |
| ![The map opens like a window](gallery/15-window.webp) | ![On the way](gallery/15-on-the-way.webp) |
| ![Arrived](gallery/15-departure.webp) | ![Phone on its side](gallery/18-landscape-phone.webp) |

| Footer opening | Footer |
| --- | --- |
| ![Footer opening](gallery/19-footer-opening.webp) | ![Footer](gallery/19-footer.webp) |

![Phone](gallery/16-phone.webp)
![Tablet](gallery/17-tablet.webp)
