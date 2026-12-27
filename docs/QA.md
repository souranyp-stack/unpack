# QA report

26 December 2026, third round. Production build, Google Chrome 159, headless and muted, on an Apple M4 Pro that was busy with other work the whole time.

## Scores

These are the builder's own marks against `kit/docs/QA-SCORECARD.md`, not an outside judgement. The second round aimed for 9.5. The last column says what holds each one back.

| Category | Mark | Evidence | What keeps it from more |
| --- | --- | --- | --- |
| Art direction | 9 | Gallery, every section on desktop and phone; no edge visible at any join | The three destination pictures are only 1672 px wide |
| Motion | 9 | Tests compare the case, coast, map, ride and packing going down and back up; jumps, reload and resize too | Judged from frames and tests, not by a person scrolling |
| Materials and realism | 9 | Close-ups 02, 07, 08, 10, 14 | The village still reads as a fine scale model; folded cloth is a little too neat |
| UX and shop | 9 | Tests cover every destination, part, material and finish, the zip and the bag | |
| Accessibility and mobile | 8.5 | axe finds no WCAG A/AA problems on either version; 6 screen sizes; keyboard; touch | No screen reader or real phone used. axe cannot judge text drawn over the 3D canvas |
| Performance | 8 | Tables below | About 19 MB in all. No quiet computer, weak laptop or real phone to measure on |
| Reuse | 9 | README, content file, asset list, licences, a script for every picture | The sneakers need a credit line |

None of these is the 9.5 that was asked for. An outside eye and real devices are the next step towards it.

## Tests: 26 of 26 pass

| File | Covers |
| --- | --- |
| `tests/departure.spec.ts` | The entrance and its wheels, the header, the way out to each of the three places without a jump, changing your mind at the end |
| `tests/scroll.spec.ts` | Film forward and back, the ride inside the case, the packing order and the closing, the zip, header and skip links, Back button, links straight to a section, resizing at four places on the page |
| `tests/choices.spec.ts` | Destinations, parts, materials and light by click, key and drag; finish, turning, opening, quantity, bag |
| `tests/layouts.spec.ts` | 1440x900, 1280x800, 768x1024, 390x844, 360x800, 844x390; reduced motion; no WebGL |
| `tests/conditions.spec.ts` | Reload mid-film, PageDown, violent scrolling, touch swipes, a 1.6 Mbps line, an early order, axe audits |

The tests also fail on console errors and missing files in the runs that watch for them.

## Speed

The graphics chip was at 100 % from other programs during this round, so frame rates were compared, not taken at face value: the first-round version and this one, in turn, twice each, desktop 1440x900 at 2x.

| Frames per second, by section | First round | This round |
| --- | --- | --- |
| Film | 25 to 31 | 24 to 30 |
| Map | 34 to 41 | 27 to 45 |
| Inside the case | not there | 35 to 38 |
| Craft and close-up | 33 to 39 | 31 to 40 |
| Shop | 32 to 39 | 20 to 36 |
| Ending | 30 to 31 | 27 to 32 |

The same first-round version ran at 54 to 60 on 24 December, when the chip was free. This round has not been measured on a free chip.

| | Desktop 1440x900 at 2x | Phone layout 390x844 at 3x, phone settings |
| --- | --- | --- |
| Largest paint (target 2.5 s) | 0.06 to 0.14 s | 0.08 to 0.14 s |
| Layout shift (target 0.1) | 0.001 | 0.010 |
| 3D ready | 2.0 to 4.7 s | 2.5 to 3.1 s |
| Longest freeze while loading | 0.24 to 0.43 s | 0.28 to 0.29 s |

- Best time for one full-size frame, out of repeated runs (`studio/cost.mjs`): 4 to 5 ms for most scenes, 9 ms for the coast in the case, about 8 ms while packing. 60 frames a second allows 16.7 ms.
- Everything comes from a local server, so real network delay is left out. The page is about 19 MB in all (about 10.5 MB in the first round). The last 3.7 MB of models, the things to pack, load after the page is ready. On a 1.6 Mbps line the words and the shop work first and the 3D takes more than a minute.
- The page lowered its own resolution to 62 % on desktop during these runs, as it is meant to when a computer is busy.
- The phone column is this Mac drawing a phone-sized page. It says nothing about a phone's own speed.
- JavaScript is 257 KB compressed. The case is 4.3 MB, over the kit's 3 MB target for phones and under its 8 MB target for desktop.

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

![Phone](gallery/16-phone.webp)
![Tablet](gallery/17-tablet.webp)
