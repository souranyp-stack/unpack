# QA report

24 December 2026. Production build, Google Chrome 159, headless and muted, on an Apple M4 Pro that was busy with other work the whole time (load average 55 to 190).

## Scores

The brief asks for 9 in every category, backed by evidence. These are the builder's own marks against `kit/docs/QA-SCORECARD.md`, not an outside judgement. Three reach 9; the last column says what holds the others back.

| Category | Mark | Evidence | What keeps it from more |
| --- | --- | --- | --- |
| Art direction | 8.5 | Gallery, all sections at desktop and phone | The three destination pictures are only 1672 px wide |
| Motion | 9 | Tests compare case, coast and camera going down and back up; jumps, reload and resize also tested | Judged from frames and tests, not by a person scrolling |
| Materials and realism | 8 | Close-ups 02, 08, 09 | The village reads as a fine scale model, not as a photograph; plants are simple up close |
| UX and shop | 9 | Tests cover every destination, part, material and finish, and the bag | |
| Accessibility and mobile | 8.5 | axe finds no WCAG A/AA problems on either version; 6 screen sizes; keyboard; touch | No screen reader or real phone used. axe cannot judge text drawn over the 3D canvas |
| Performance | 8 | Table below | Never measured on a weak laptop or a real phone |
| Reuse | 9 | README, content file, asset list, licences | |

## Tests: 24 of 24 pass

| File | Covers |
| --- | --- |
| `tests/scroll.spec.ts` | Film forward and back, the ending in order, header and skip links, Back button, links straight to a section, resizing mid-film |
| `tests/choices.spec.ts` | Destinations, parts, materials and light by click, key and drag; finish, turning, opening, quantity, bag |
| `tests/layouts.spec.ts` | 1440x900, 1280x800, 768x1024, 390x844, 360x800, 844x390; reduced motion; no WebGL |
| `tests/conditions.spec.ts` | Reload mid-film, PageDown, violent scrolling, touch swipes, a 1.6 Mbps line, an early order, axe audits |

The tests also fail on console errors and missing files in the runs that watch for them.

## Speed

| | Desktop 1440x900 at 2x | Phone layout 390x844 at 3x, phone settings |
| --- | --- | --- |
| Largest paint (target 2.5 s) | 0.10 to 0.19 s | 0.19 to 0.41 s |
| Layout shift (target 0.1) | 0.009 | 0.024 |
| 3D ready | 2.9 to 4.8 s | 2.3 to 4.1 s |
| Longest freeze while loading | 0.41 to 0.62 s | 0.25 to 0.45 s |
| Frames per second, any section | 54 to 60 | 59 to 60 |
| Worst single frame | 100 ms | 33 ms |

- Two runs each, from a local server, so paint and ready times leave out real network delay. On a simulated 1.6 Mbps line the words appeared after about 0.5 s; the 3D needs about 10.5 MB, close to a minute on that line. Until it arrives the words and the shop work.
- In the slower desktop run the page lowered its own resolution to 74 %.
- The phone column is this Mac drawing a phone-sized page. It says nothing about a phone's own speed.
- Largest scene: 1.1 million triangles, 190 draw calls. JavaScript is 238 KB compressed.
- The case model is 1.75 MB. The coast is 3.38 MB, over the kit's 3 MB target for phones and under its 8 MB target for desktop.

## Found and fixed while testing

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
- Alpine and Kyoto are pictures on the map, as the asset register suggests. Only the Mediterranean is a 3D place.
- The kit's starter model gave the proportions and part names. The shipped case is rebuilt from code.

## Gallery

| | |
| --- | --- |
| ![Hero](gallery/01-hero.webp) | ![Latch turning](gallery/02-latch.webp) |
| ![Coast in the case](gallery/03-coast-in-the-case.webp) | ![Through the arch](gallery/04-through-the-arch.webp) |
| ![Arrival](gallery/05-arrival.webp) | ![Map folding to Kyoto](gallery/06-map-folding.webp) |
| ![Taken apart](gallery/07-craft.webp) | ![Close-up of the latch](gallery/08-closer-look.webp) |
| ![Configurator](gallery/09-configurator.webp) | ![Packing up](gallery/10-packing.webp) |
| ![Ending](gallery/11-departure.webp) | ![Finishes](gallery/15-finishes.webp) |
| ![Tablet](gallery/13-tablet.webp) | ![Phone on its side](gallery/14-landscape-phone.webp) |

![Phone](gallery/12-phone.webp)
![Bag](gallery/16-bag.webp)
