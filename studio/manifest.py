# Lists every file the site ships.  python3 studio/manifest.py  ->  docs/ASSETS.md and docs/assets.json
import json, os, re, subprocess
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
PH = {'cliff': 'marble_cliff_04', 'boulder': 'rock_boulder_dry', 'wall': 'castle_wall_slates', 'roof': 'clay_roof_tiles_02', 'basalt': 'dark_rock', 'slab': 'seaside_rock', 'leather': 'brown_leather', 'wool': 'poly_wool_herringbone', 'linen': 'rough_linen', 'denim': 'denim_fabric_06', 'knit': 'knitted_fleece'}
KIT = {'alpine-lake', 'kyoto-valley', 'mediterranean-coast'}
def dims(p):
    o = subprocess.run(['webpinfo', p], capture_output=True, text=True).stdout
    w, h = re.search(r'Width: (\d+)', o), re.search(r'Height: (\d+)', o)
    return f'{w[1]} x {h[1]}' if w and h else ''
rows = []
for d, _, fs in os.walk('public'):
    for f in sorted(fs):
        if f.startswith('.'): continue
        p = os.path.join(d, f); n = f.rsplit('.', 1)[0]; size = ''; lic = 'Original, made for this template'
        if '/tex' in d: k, t = n.split('-'); src = f'https://polyhaven.com/a/{PH[k]} ({"colour" if t == "c" else "normal"}), re-encoded'; lic = 'CC0 1.0'; size = dims(p)
        elif '/stills' in d: src = 'Rendered from the live scene: `node studio/stills.mjs`'; size = dims(p)
        elif n in KIT: src = f'Creator kit `assets/images/{n}.png`, re-encoded'; lic = 'Generated concept image from the kit'; size = dims(p)
        elif f == 'cabin.glb': src = '`npx tsx studio/cabin.ts`, from the kit starter dimensions and node names'; size = '504,580 triangles'
        elif f == 'pack.glb': src = '`npx tsx studio/pack.ts`: the clothes, washbag, belt, passport and sunglasses'; size = '298,516 triangles'
        elif f == 'shoe.glb': src = 'MaterialsVariantsShoe by Shopify, Khronos glTF sample assets, one colour kept and recoloured, trimmed with `studio/props.ts`'; lic = 'CC BY 4.0, credit required'; size = '16,344 triangles'
        elif f == 'camera.glb': src = 'https://polyhaven.com/a/Camera_01, strap removed, maker\'s name painted out, trimmed with `studio/props.ts`'; lic = 'CC0 1.0'; size = '19,122 triangles'
        elif f.startswith('coast'): src = '`npx tsx studio/coast.ts`'
        else: src = 'Drawn by hand'
        rows.append(dict(path=p, source=src, licence=lic, size=size, bytes=os.path.getsize(p), status='final'))
rows.sort(key=lambda r: r['path']); json.dump(rows, open('docs/assets.json', 'w'), indent=1)
out = ['# Assets', '', 'Every file served from `public/`. Written by `python3 studio/manifest.py` (needs `webpinfo`, part of the WebP tools); the same list is in [assets.json](assets.json).', '', f'{len(rows)} files, {sum(r["bytes"] for r in rows)/1e6:.1f} MB. A live 3D visit loads no stills except the bag thumbnails; they are for reduced motion and for browsers without WebGL.', '', '| File | Source | Licence | Size | Bytes | Status |', '| --- | --- | --- | --- | --- | --- |']
out += [f'| `{r["path"]}` | {r["source"]} | {r["licence"]} | {r["size"]} | {r["bytes"]:,} | {r["status"]} |' for r in rows]
out += ['', 'The kit\'s other pictures and its starter model were used as reference only and are not served. They stay in `kit/`.', '', 'The three destination pictures are 1672 x 941, the size the kit supplies. They look soft when shown very large on a Retina screen.']
open('docs/ASSETS.md', 'w').write('\n'.join(out) + '\n')
