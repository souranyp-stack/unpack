# UNPACK

![The Cabin 01 in the dark studio](docs/gallery/01-hero.webp)

**[Watch how it was made](https://youtu.be/xWA4icyI0FY)** · **[The one-shot prompt and every prompt from the video](PROMPTS.md)**

A dark, cinematic, scroll-driven landing page for a fictional suitcase, The Cabin 01. The case rolls in and waits a finger open, with light leaking out. It lies down, turns its latches and opens; a Mediterranean coast rises inside it and the camera flies through a sea arch to its village. Night falls there as you scroll, or as you drag the sun, and the camera backs out to find the open case glowing like a lantern. The view folds into a paper map where visitors choose a destination. After a ride through the inside of the case, its parts and the shop, everything is packed, the case locks and tilts onto its wheels, and it rolls through the unfolded map into the place that was chosen.

```bash
npm install
npm run dev      # http://localhost:5310
npm run build    # static site in dist/
npm test         # 45 browser tests against the build (run the build first; needs Google Chrome)
```

`dist/` is plain static files with no calls to other servers. It is silent. The build squeezes the 3D models by itself (`vite.config.ts`), and the page unpacks them, so nothing has to be set up at your host.

## Make it yours

| To change | Edit |
| --- | --- |
| Product name, price, finishes' names, destinations, part and material texts | `src/content.json` |
| Headlines, buttons, footer, page title | `index.html` |
| Colours, type, spacing | the variables at the top of `src/style.css` |
| The metal colour of each finish | `FINISH` in `src/scene/engine.ts` |
| Camera path of the opening film | the tracks at the top of `src/scene/shots.ts` |
| Camera for each part, close-up and the shop | `PARTS`, `MACROS` and `config` in `src/scene/shots.ts` |
| The evening: its camera, and how fast night falls | `dusk` and `hourAt` in `src/scene/shots.ts` |
| Sunset, moon and air colours, and the clock | `src/scene/hour.ts` |
| How many windows and lanterns are lit | `PANE` in `src/scene/world.ts`, `src/scene/lamps.ts` |
| How far the case stands open at the top | `AJAR` in `src/scene/engine.ts` |
| The five tests: when each one runs, the fall, the cameras | `AT`, `fall` and the tracks in `src/scene/proof.ts`; the words are `#tests` in `index.html` |
| Size and litres, slim and wide | `size` in `src/content.json`; how far the collar comes out is `STRETCH` in `src/scene/cabin.ts` |
| The ride inside the case | `src/scene/inside.ts` |
| What is packed, in which order and where it goes | `ITEMS` in `src/scene/pack.ts`; the list's words are `packing` in `src/content.json` |
| The entrance | `enter()` in `src/scene/engine.ts`, `arrive()` in `src/scene/shots.ts` |
| The way out and the three places at the end | `PLACES` in `src/scene/away.ts`; the words are `stop` in `src/content.json` |
| The footer and the zip that opens it | `<footer>` in `index.html`, `src/ui/lining.ts`; its colours are at `footer` in `src/style.css` |
| The zip on the right edge | `src/ui/zip.ts`, and `CHAPTERS` in `src/main.ts` |
| Studio lights | `SOFTBOXES` in `src/scene/light.ts` |
| How long each section scrolls | the `height` of `.film`, `.nightfall`, `.atlas`, `.craft`, `.proof`... in `src/style.css` |

After changing the case, a finish, the light or a camera, run the dev server and then `node studio/stills.mjs a`, `b`, `c` and `d`. They redraw the pictures used by the version without motion and by the bag.

After adding or remaking a picture or a borrowed model, run `npx tsx studio/shrink.ts`: it turns every new `.webp` in `public/` into the smaller `.avif` the page asks for (needs ffmpeg with SVT-AV1).

## Put it on Aura

Aura holds the page, but not its 3D files, so those live on a web host of your own.

1. `HOST=https://your-host/folder/ npx vite build --outDir dist-aura` makes a build that looks for its files there.
2. Upload everything in `dist-aura` except `index.html` to that address. The host must allow other sites to load the files (CORS); GitHub Pages does.
3. Import `dist-aura/index.html` into Aura as an HTML project. The headlines and texts in it can be edited there.

After a new build repeat all three steps: the code files get new names each time.

## Connect a shop

The bag is a demo kept in the visitor's own browser, and the button says so. Replace the `[data-checkout]` handler in `src/ui/bag.ts` with a call to your shop, and remove the notices in `src/content.json` and `index.html`.

## How it works

- `src/main.ts`: the page, its controls, and where you are in the scroll.
- `src/scene/engine.ts`: draws the frame for a scroll position. A frame depends on the position and the current choices, not on how you got there, so scrolling back undoes everything exactly.
- `src/scene/`: the case, coast, water, sky, map, light and lens.
- `studio/`: tools that are not shipped. `cabin.ts`, `coast.ts` (with `village.ts`), `places.ts`, `pack.ts` and `flight.ts` build the 3D models (`npx tsx studio/cabin.ts`); `props.ts` trims the two borrowed ones. `live.mjs`, `frames.mjs`, `hover.mjs` and `full.mjs` take pictures, `gallery.mjs` remakes the ones in `docs/gallery`; `perf.mjs`, `load.mjs` and `start.mjs` measure.

With "reduce motion" on, or without WebGL, the page becomes a still version with rendered pictures and the same choices, shop and bag. Resolution drops by itself when a device cannot keep up.

Useful addresses: `/?still` (still version), `/?lite` (phone settings), `/?nogl` (as if there were no WebGL).

## Documents

- [Prompts](PROMPTS.md): the one-shot prompt, then step by step
- [QA report](docs/QA.md), with a screenshot gallery and known limits
- [Assets](docs/ASSETS.md): source, licence, size and status of every file
- [Third-party licences](THIRD_PARTY_LICENSES.md)
- [Reference research](docs/research.md)
- The original brief is in `kit/`
