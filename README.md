# UNPACK

A dark, cinematic, scroll-driven landing page for a fictional suitcase, The Cabin 01. Scrolling lays the case down, turns its latches, opens the lid, raises a Mediterranean coast inside it and flies through a sea arch into that coast. After that you choose a destination on a folding map, take the case apart, move a light over its materials, configure one, and pack it all away again.

```bash
npm install
npm run dev      # http://localhost:5310
npm run build    # static site in dist/
npm test         # 24 browser tests against the build (run the build first; needs Google Chrome)
```

`dist/` is plain static files with no calls to other servers. It is silent.

## Make it yours

| To change | Edit |
| --- | --- |
| Product name, price, finishes' names, destinations, part and material texts | `src/content.json` |
| Headlines, buttons, footer, page title | `index.html` |
| Colours, type, spacing | the variables at the top of `src/style.css` |
| The metal colour of each finish | `FINISH` in `src/scene/engine.ts` |
| Camera path of the opening film | the tracks at the top of `src/scene/shots.ts` |
| Camera for each part, close-up, the shop and the ending | `PARTS`, `MACROS`, `config` and `finale` in `src/scene/shots.ts` |
| Studio lights | `SOFTBOXES` in `src/scene/light.ts` |
| How long each section scrolls | the `height` of `.film`, `.atlas`, `.craft`... in `src/style.css` |

After changing the case, a finish, the light or a camera, run the dev server and then `node studio/stills.mjs a` and `node studio/stills.mjs b`. They redraw the pictures used by the version without motion and by the bag.

## Connect a shop

The bag is a demo kept in the visitor's own browser, and the button says so. Replace the `[data-checkout]` handler in `src/ui/bag.ts` with a call to your shop, and remove the notices in `src/content.json` and `index.html`.

## How it works

- `src/main.ts`: the page, its controls, and where you are in the scroll.
- `src/scene/engine.ts`: draws the frame for a scroll position. A frame depends on the position and the current choices, not on how you got there, so scrolling back undoes everything exactly.
- `src/scene/`: the case, coast, water, sky, map, light and lens.
- `studio/`: tools that are not shipped. `cabin.ts` and `coast.ts` build the two 3D models (`npx tsx studio/cabin.ts`). `live.mjs`, `frames.mjs` and `full.mjs` take pictures; `perf.mjs` and `start.mjs` measure.

With "reduce motion" on, or without WebGL, the page becomes a still version with rendered pictures and the same choices, shop and bag. Resolution drops by itself when a device cannot keep up.

Useful addresses: `/?still` (still version), `/?lite` (phone settings), `/?nogl` (as if there were no WebGL).

## Documents

- [QA report](docs/QA.md), with a screenshot gallery and known limits
- [Assets](docs/ASSETS.md): source, licence, size and status of every file
- [Third-party licences](THIRD_PARTY_LICENSES.md)
- [Reference research](docs/research.md)
- The original brief is in `kit/`
