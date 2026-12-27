# QA report

27 December 2026, third round and the new footer. Production build, Google Chrome 159, headless and muted, on an Apple M4 Pro.

## Scores

These are the builder's own marks against `kit/docs/QA-SCORECARD.md`, not an outside judgement. The goal was 9.5. The last column says what holds each one back.

| Category | Mark | Evidence | What keeps it from more |
| --- | --- | --- | --- |
| Art direction | 9.5 | Gallery, every section on desktop and phone; no edge visible at any join | |
| Motion | 9.5 | The camera and the case are compared in 800 small steps on the way out and across the last chapter; no jump. Scrolling back rebuilds every state | Judged from frames and tests, not by a person scrolling |
| Materials and realism | 9 | Close-ups 02 to 05, 07, 08, 10, 14, 15 | At full size cypresses look scaly, and two caves show the square end of a foundation wall. The destination pictures were enlarged from 1672 px |
| UX and shop | 9 | Tests cover every destination, part, material and finish, the zip, the bag and changing your mind at the end | |
| Accessibility and mobile | 8.5 | axe finds no WCAG A/AA problems on either version; 6 screen sizes; keyboard; touch | No screen reader or real phone used. axe cannot judge text drawn over the 3D canvas |
| Performance | 7.5 | Tables below | 32.5 MB in all. No weak laptop or real phone to measure on |
| Reuse | 9 | README, content file, asset list, licences, a script for every picture | The sneakers need a credit line |

The look and the motion reach the 9.5 that was asked for in the builder's own view; the whole does not. Real devices, a lighter download and an outside eye are the next steps.

## Tests: 34 of 34 pass

| File | Covers |
| --- | --- |
| `tests/departure.spec.ts` | The entrance and its wheels, the header, the way out to each of the three places without a jump, changing your mind at the end, the footer's zip by hand, scroll and keyboard |
| `tests/scroll.spec.ts` | Film forward and back, the ride inside the case, the packing order and the closing, the zip, header and skip links, Back button, links straight to a section, resizing at four places on the page |
| `tests/choices.spec.ts` | Destinations, parts, materials and light by click, key and drag; finish, turning, opening, quantity, bag |
| `tests/layouts.spec.ts` | 1440x900, 1280x800, 768x1024, 390x844, 360x800, 844x390; reduced motion; no WebGL |
| `tests/conditions.spec.ts` | Reload mid-film, PageDown, violent scrolling, touch swipes, a 1.6 Mbps line, an early order, axe audits |

The tests also fail on console errors and missing files in the runs that watch for them.

## Speed

Real scrolling through the whole page, down and up (`studio/perf.mjs`), with the new coast and the new footer. The processor was quiet; another program was still using the graphics chip.

| Average frames per second | Desktop 1440x900 at 2x | Phone layout 390x844 at 3x |
| --- | --- | --- |
| Opening film | 53 to 57 | 60 |
| Destinations | 54 to 60 | 60 |
| Every other section | 58 to 60 | 45 to 60 |
| The footer opening and closing | 60 | 60 |
| Slowest single frame | 50 ms | 50 ms |
| Resolution the page kept | 100 % | 86 % |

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
| 3D ready | 1.5 s; 3.8 to 4.5 s when busy | 1.5 s; 3.6 s when busy |
| Longest freeze while loading | 0.14 s; 0.39 to 0.63 s when busy | 0.14 s; 0.29 s when busy |

- Everything comes from a local server, so real network delay is left out. A full visit downloads 32.5 MB: models 18.5, textures 10.2, pictures 3.4, script 0.4. It was about 19 MB in the second round. With gzip switched on for `.glb` files at the host it is about 24 MB. The things to pack and the chosen place load after the page is ready.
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

Remade with `node studio/gallery.mjs desk1`, `desk2`, `desk3` and `small`.

| | |
| --- | --- |
| ![Hero](gallery/01-hero.webp) | ![Latch turning](gallery/02-latch.webp) |
| ![Coast in the case](gallery/03-coast-in-the-case.webp) | ![Through the arch](gallery/04-through-the-arch.webp) |
| ![Arrival](gallery/05-arrival.webp) | ![Map folding to Kyoto](gallery/06-map-folding.webp) |
| ![Inside the case, in the corner](gallery/07-inside-corner.webp) | ![Inside the case, under a strap](gallery/08-inside-brass.webp) |
| ![Taken apart](gallery/09-craft.webp) | ![Close-up](gallery/10-closer-look.webp) |
| ![Configurator](gallery/11-configurator.webp) | ![The art of packing](gallery/12-packing-title.webp) |
| ![Things finding their places](gallery/13-packing.webp) | ![Packed](gallery/14-packed.webp) |
| ![The map opens like a window](gallery/15-window.webp) | ![On the way](gallery/15-on-the-way.webp) |
| ![Arrived](gallery/15-departure.webp) | ![Phone on its side](gallery/18-landscape-phone.webp) |

| Footer opening | Footer |
| --- | --- |
| ![Footer opening](gallery/19-footer-opening.webp) | ![Footer](gallery/19-footer.webp) |

![Phone](gallery/16-phone.webp)
![Tablet](gallery/17-tablet.webp)
