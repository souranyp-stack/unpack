# Reference research

Seen 24 Dec 2026 in headless Chrome at 1440x900. Numbers are computed styles read from the live page. `em` values are tracking divided by font size. "Sticky a/b" means a pinned box `a` px tall inside a track `b` px tall. Principles only: no code, composition or asset is taken from any of these pages. The machine was under heavy load, so no animation duration was measured.

## Inspora (curated archive)

| URL | Observed | Apply here |
| --- | --- | --- |
| [Fabric map](https://www.inspora.design/posts/fabric-map-component) | A small folded square (label, scale, key) opens into a wide map. Mid-open, one corner still shows cloth folds and shading. After that the map is usable: pins, route, a place card with distance, zoom. It folds back to the same square. Monochrome dots and one white pin. | The fold must uncover real information (place, distance, pack list), be reversible, and end flat and legible. Texture shows during the movement, not at rest. |
| [Club playing cards](https://www.inspora.design/posts/club-playing-cards) | Particles gather into a star whose points sharpen as the rank rises: loose at 2, needle-thin at 10. Card frame and corner index never move. K and Q invert to black. | Fix the frame, change one variable. Use for destination or finish switching: same framing and label position, only the subject changes. |
| [Home](https://www.inspora.design/) | Four-column masonry, Inter 13–14px interface text, white ground, work supplies all colour. | Quiet interface. It is an archive, not a layout model. |

### Taken into the second round (26 December 2026)

| Principle | Where it went in UNPACK |
| --- | --- |
| Controls are small objects from the subject's own world | The page's progress is the case's zip, with a leather pull. Buttons have a flap that lifts like its latches. Lines are sewn |
| The interface stays quiet and the work supplies the colour | One brass accent; everything else ivory on near-black |
| Fix the frame and change one variable | The packing scene keeps its camera and moves only the things |
| One lit subject per frame, words of a few letters | "Climb in." "Packed. Now go." |

## ThreeUI (public previews only)

| URL | Observed | Apply here |
| --- | --- | --- |
| [Three.js](https://threeui.com/three-js), [Motion design](https://threeui.com/motion-design) | Page ground rgb(5,6,8), text rgb(247,248,248), JetBrains Mono, H1 26px. Labels drop to 8–11px and are hard to read. The strongest thumbnails show one lit object on near-black with a headline of a few words. Some tiles were black when captured. | One lit subject per frame. Do not copy the tiny labels: our floor is 13px. |
| [MØBEL](https://threeui.com/landing-pages/mobel-landing-page) (its public preview, about 22 screens tall) | One room fills up piece by piece as you scroll, under a nearly fixed camera; lamps light last, then the camera moves upstairs. Sticky 900/2520, 3060, 2250, 2520. Opening line mixes Inter 300 at 83px and Instrument Serif at 119px. Scene captions sit bottom left at x=36: serif 52px, a short text, an "04 / 05" counter bottom right. Captions fade in and out; between them the scene runs with no text. Then it becomes a calm shop: serif H2 75–92px, -0.025em, line height 0.92, 44px gutter. | Keep one world and add to it. Leave silent scroll between captions. Follow cinema with plain, readable commerce. Weak point to avoid: small caption text over bright floorboards. |
| [Hourglass loader](https://threeui.com/three-js/hourglass-loader) | Only a 10-second video, mostly covered by an upgrade panel. The board and progress bar were visible, and a small thumbnail of the glass. The page says it drains, glides and tips over on its own rim; **not verified by eye**. | Give each part a physical reason to move, with a real pivot and clearance. |

## Case studies

| URL | Observed | Apply here |
| --- | --- | --- |
| [Tabasco, Hilo Studio](https://hilostudiolab.com/en/projects/tabasco) | Case-study page read in full; the live Tabasco site was not opened. Three 3D moments only: pepper, barrel, bottle. In the stills, each chapter has its own ground (black, red, white), a two-to-four-word heading and one short paragraph. The studio states Three.js, GSAP ScrollTrigger and Lenis, a full mobile version, and an Awwwards Honorable Mention on 26 Jul 2026. | Few chapters, one object and one idea each. Mobile gets the whole story. |
| [VanMoof, RESN (PDF)](https://assets.awwwards.com/awards/gallery/2020/10/resn-vanmoof.pdf) | All 13 slides. Order: countdown, founder intro and CGI reveal, real-time 3D exploration, feature keynote, shop and AR. Dark frames show little more than a rim-lit edge and one red lamp; red is the only accent. The PDF claims 4,440 bikes sold in 24 hours (studio figure). | Reveal, then inspect, then buy. Let the first frame be mostly dark. One accent, used rarely (brass). |

## Three current Awwwards nominees

Listed on [the nominees page](https://www.awwwards.com/websites/nominees/) on 24 Dec 2026.

| Live site | Observed | Apply here |
| --- | --- | --- |
| [DJI Avata 2 concept](https://dji-avata-2.openship.mdxcorp.net/) (nominee: MDX) | Urbanist 400. H1 74.8px, -0.02em, line height 1.02; H2 56.4px, -0.02em, 1.06; lead 21.5px and body 16px, both weight 300; labels 13px caps, +0.16em. Copy stays in one 544px column at x=36 (38% of the width), first line at y=184; specs sit in a box bottom right. Text is rgb(242,243,245) at 100%, 74% and 58%. Copy rises with scroll while opacity goes 0 to 1 and blur 8px to 0, label first, then heading, then body; it leaves by fading upward. Hero track 9.8 screens, most chapters 1.8–2.2. | Our closest precedent. Fixed copy column, specs in the opposite corner, copy held still while the object moves. Weak point: thin body text crosses the drone. |
| [Chawan matcha set](https://chawanset.com/) (nominee: Emotion Agency) | Inter Display. Wordmark 307px/900, edge to edge, with the product standing in front of it; H2 151px/800, -0.005em, line height 1.0; statement 44px/500, -0.025em, 1.08; body 24px/24px; gutter 52px. Dark green ground rgb(47,52,44), one window-shaped light, and a shadow that follows the parts as the set comes apart. Body enters line by line with a small rise. The wordmark leaves letter by letter. The statement fills from dim to white with scroll. Ends in a split panel with four ruled spec rows. | Take the scale jump (huge word against 24px text), the single light source and the exploded view that lands on a ruled list. Skip per-letter exits; the storyboard asks for lines. |
| [Baan Tepa](https://baantepabkk.com/) (nominee: Sand Studio & Co.) | Custom serif 44px, +0.2px, line height 1.2, bottom left over a full-bleed photo; intro 22px serif, centred, 837px wide; sans 16px. Gutter 64px. Cream rgb(245,244,240) and sand rgb(229,210,190) on oxblood. Numbered pins on a garden photo; one italic phrase in the closing line. No text entrance was detected. | Small serif over a rich picture already feels expensive. Use this calm for the destination scenes, and one italic phrase only. |

## Not accessible or not verified

- ThreeUI source is gated and was not sought. The hourglass motion was hidden by the upgrade panel.
- The DJI page was viewed to about y=5,700 of 32,222; later chapters are known only from their track heights. Chawan was viewed through its Details section (total length unknown); Temae and Order were not seen.
- Every listed page loaded. Other nominees were only skimmed to choose these three.

## Decisions for UNPACK

These are design judgements from the evidence above, kept inside `kit/docs/ART-DIRECTION.md` except where marked.

1. **Type scale at 1440:** hero 100–104px, section headings 56–72px, statement 40–44px, lead 20–22px, body 17–18px, labels 14px, 13px minimum.
2. **Tracking (change proposed):** the kit asks for -0.055em. The large headings measured here run from -0.03em to -0.005em. Start Manrope at -0.035em for the hero and -0.025em for sections, then judge by eye. Capital labels +0.12em. Body 0.
3. **Line height:** hero 0.98–1.0, sections 1.04–1.08, body 1.55.
4. **Weight:** headings 500. Body 400, never 300 on a dark moving scene.
5. **Text entrance:** masked by line, 16–24px rise, 0.075s apart, order label, heading, body. Optional blur up to 6px on headings only. No letter effects. Exit is a faster fade upward. With reduced motion, text is simply there.
6. **Captions:** one column, lower left, 72px gutter, 5 columns wide at most (about 520px). One label, one line, up to two lines of body. Specs go bottom right. The object must not pass behind body text; if it can, darken the scene there with light, not a box.
7. **Colour of text:** ivory at 100% for headings, about 74% for body. Do not go lower for anything informative, and check contrast on the brightest frame.
8. **Pacing:** opening pin 330–430vh, as storyboarded; other pinned scenes 180–220vh. At least a third of each pin has no text. Never pin two scenes back to back without a normal section between them.
9. **Light:** one key light per scene, and shadows that move with the parts. Brass marks one thing per screen.
10. **Order:** reveal, enter, choose, inspect, configure, buy. After the portal, the page gets calmer with every section. Every movement also runs in reverse.
