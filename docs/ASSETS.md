# Assets

Every file served from `public/`. Written by `python3 studio/manifest.py` (needs `webpinfo`, part of the WebP tools); the same list is in [assets.json](assets.json).

58 files, 20.6 MB. A live 3D visit loads no stills except the bag thumbnails; they are for reduced motion and for browsers without WebGL.

| File | Source | Licence | Size | Bytes | Status |
| --- | --- | --- | --- | --- | --- |
| `public/icon.svg` | Drawn by hand | Original, made for this template |  | 321 | final |
| `public/img/alpine-lake.webp` | Creator kit `assets/images/alpine-lake.png`, re-encoded | Generated concept image from the kit | 1672 x 941 | 166,524 | final |
| `public/img/kyoto-valley.webp` | Creator kit `assets/images/kyoto-valley.png`, re-encoded | Generated concept image from the kit | 1672 x 941 | 375,632 | final |
| `public/img/mediterranean-coast.webp` | Creator kit `assets/images/mediterranean-coast.png`, re-encoded | Generated concept image from the kit | 1672 x 941 | 514,456 | final |
| `public/img/stills/bag-dune.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 276 x 348 | 12,168 | final |
| `public/img/stills/bag-graphite.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 276 x 348 | 10,342 | final |
| `public/img/stills/bag-titanium.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 276 x 348 | 12,080 | final |
| `public/img/stills/closing.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 33,516 | final |
| `public/img/stills/config-dune-0.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 52,094 | final |
| `public/img/stills/config-dune-1.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 37,154 | final |
| `public/img/stills/config-dune-2.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 45,946 | final |
| `public/img/stills/config-dune-3.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 33,498 | final |
| `public/img/stills/config-graphite-0.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 47,682 | final |
| `public/img/stills/config-graphite-1.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 36,246 | final |
| `public/img/stills/config-graphite-2.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 42,372 | final |
| `public/img/stills/config-graphite-3.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 32,788 | final |
| `public/img/stills/config-titanium-0.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 51,546 | final |
| `public/img/stills/config-titanium-1.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 36,592 | final |
| `public/img/stills/config-titanium-2.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 45,020 | final |
| `public/img/stills/config-titanium-3.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 33,270 | final |
| `public/img/stills/craft.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 49,502 | final |
| `public/img/stills/hero.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 43,250 | final |
| `public/img/stills/inside.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 169,628 | final |
| `public/img/stills/macro-latch.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 59,076 | final |
| `public/img/stills/macro-lining.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 127,358 | final |
| `public/img/stills/macro-seal.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 54,036 | final |
| `public/img/stills/macro-shell.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 47,050 | final |
| `public/img/stills/open.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 114,510 | final |
| `public/img/stills/packing.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 119,576 | final |
| `public/img/stills/world.webp` | Rendered from the live scene: `node studio/stills.mjs` | Original, made for this template | 1920 x 1200 | 237,454 | final |
| `public/models/cabin.glb` | `npx tsx studio/cabin.ts`, from the kit starter dimensions and node names | Original, made for this template | 504,580 triangles | 4,293,380 | final |
| `public/models/camera.glb` | https://polyhaven.com/a/Camera_01, strap removed, maker's name painted out, trimmed with `studio/props.ts` | CC0 1.0 | 19,122 triangles | 670,136 | final |
| `public/models/coast.glb` | `npx tsx studio/coast.ts` | Original, made for this template |  | 3,384,860 | final |
| `public/models/coast.json` | `npx tsx studio/coast.ts` | Original, made for this template |  | 108,602 | final |
| `public/models/pack.glb` | `npx tsx studio/pack.ts`: the clothes, washbag, belt, passport and sunglasses | Original, made for this template | 298,516 triangles | 2,601,232 | final |
| `public/models/shoe.glb` | MaterialsVariantsShoe by Shopify, Khronos glTF sample assets, one colour kept and recoloured, trimmed with `studio/props.ts` | CC BY 4.0, credit required | 16,344 triangles | 424,368 | final |
| `public/tex/basalt-c.webp` | https://polyhaven.com/a/dark_rock (colour), re-encoded | CC0 1.0 | 1024 x 1024 | 39,300 | final |
| `public/tex/basalt-n.webp` | https://polyhaven.com/a/dark_rock (normal), re-encoded | CC0 1.0 | 1024 x 1024 | 218,248 | final |
| `public/tex/boulder-c.webp` | https://polyhaven.com/a/rock_boulder_dry (colour), re-encoded | CC0 1.0 | 1024 x 1024 | 216,772 | final |
| `public/tex/boulder-n.webp` | https://polyhaven.com/a/rock_boulder_dry (normal), re-encoded | CC0 1.0 | 1024 x 1024 | 226,308 | final |
| `public/tex/cliff-c.webp` | https://polyhaven.com/a/marble_cliff_04 (colour), re-encoded | CC0 1.0 | 2048 x 2048 | 983,046 | final |
| `public/tex/cliff-n.webp` | https://polyhaven.com/a/marble_cliff_04 (normal), re-encoded | CC0 1.0 | 2048 x 2048 | 488,658 | final |
| `public/tex/denim-c.webp` | https://polyhaven.com/a/denim_fabric_06 (colour), re-encoded | CC0 1.0 | 1024 x 1024 | 162,658 | final |
| `public/tex/denim-n.webp` | https://polyhaven.com/a/denim_fabric_06 (normal), re-encoded | CC0 1.0 | 1024 x 1024 | 367,350 | final |
| `public/tex/knit-c.webp` | https://polyhaven.com/a/knitted_fleece (colour), re-encoded | CC0 1.0 | 1024 x 1024 | 236,922 | final |
| `public/tex/knit-n.webp` | https://polyhaven.com/a/knitted_fleece (normal), re-encoded | CC0 1.0 | 1024 x 1024 | 309,214 | final |
| `public/tex/leather-c.webp` | https://polyhaven.com/a/brown_leather (colour), re-encoded | CC0 1.0 | 1024 x 1024 | 133,288 | final |
| `public/tex/leather-n.webp` | https://polyhaven.com/a/brown_leather (normal), re-encoded | CC0 1.0 | 1024 x 1024 | 189,850 | final |
| `public/tex/linen-c.webp` | https://polyhaven.com/a/rough_linen (colour), re-encoded | CC0 1.0 | 1024 x 1024 | 177,254 | final |
| `public/tex/linen-n.webp` | https://polyhaven.com/a/rough_linen (normal), re-encoded | CC0 1.0 | 1024 x 1024 | 191,768 | final |
| `public/tex/roof-c.webp` | https://polyhaven.com/a/clay_roof_tiles_02 (colour), re-encoded | CC0 1.0 | 1024 x 1024 | 193,504 | final |
| `public/tex/roof-n.webp` | https://polyhaven.com/a/clay_roof_tiles_02 (normal), re-encoded | CC0 1.0 | 1024 x 1024 | 333,668 | final |
| `public/tex/slab-c.webp` | https://polyhaven.com/a/seaside_rock (colour), re-encoded | CC0 1.0 | 1024 x 1024 | 272,906 | final |
| `public/tex/slab-n.webp` | https://polyhaven.com/a/seaside_rock (normal), re-encoded | CC0 1.0 | 1024 x 1024 | 468,324 | final |
| `public/tex/wall-c.webp` | https://polyhaven.com/a/castle_wall_slates (colour), re-encoded | CC0 1.0 | 1024 x 1024 | 297,468 | final |
| `public/tex/wall-n.webp` | https://polyhaven.com/a/castle_wall_slates (normal), re-encoded | CC0 1.0 | 1024 x 1024 | 494,540 | final |
| `public/tex/wool-c.webp` | https://polyhaven.com/a/poly_wool_herringbone (colour), re-encoded | CC0 1.0 | 1024 x 1024 | 205,838 | final |
| `public/tex/wool-n.webp` | https://polyhaven.com/a/poly_wool_herringbone (normal), re-encoded | CC0 1.0 | 1024 x 1024 | 238,416 | final |

The kit's other pictures and its starter model were used as reference only and are not served. They stay in `kit/`.

The three destination pictures are 1672 x 941, the size the kit supplies. They look soft when shown very large on a Retina screen.
