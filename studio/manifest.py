# Lists every file the site ships.  python3 studio/manifest.py  ->  docs/ASSETS.md and docs/assets.json
import json, os, re, subprocess
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
PH = {'cliff': 'marble_cliff_01', 'boulder': 'rock_boulder_dry', 'stone': 'yellow_stone_wall', 'rubble': 'coral_stone_wall', 'plaster': 'sandstone_cracks', 'basalt': 'dark_rock', 'slab': 'seaside_rock', 'leather': 'brown_leather', 'wool': 'poly_wool_herringbone', 'linen': 'rough_linen', 'denim': 'denim_fabric_06', 'knit': 'knitted_fleece'}
WAY = {'terrace': 'rock_tile_floor', 'rubble': 'yellow_stone_wall', 'planks': 'wood_planks_grey', 'path': 'stone_tiles_02', 'gravel': 'gravel_stones', 'moss': 'aerial_grass_rock'}
PLACE = {'mediterranean': 'potted_plant_01, potted_plant_02, planter_pot_clay, shrub_04', 'alpine': 'wooden_lantern_01, rock_moss_set_02, fern_02', 'kyoto': 'rock_moss_set_02, fern_02'}
KIT = {'alpine-lake', 'kyoto-valley', 'mediterranean-coast'}
def dims(p):
    o = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout.split()
    return ' x '.join(o[0].split(',')[:2]) if o else ''
rows = []
for d, _, fs in os.walk('public'):
    for f in sorted(fs):
        if f.startswith('.'): continue
        p = os.path.join(d, f); n = f.rsplit('.', 1)[0]; size = ''; lic = 'Original, made for this template'
        if '/tex' in d and n.startswith('way-'): _, k, t = n.split('-'); src = f'https://polyhaven.com/a/{WAY[k]} ({dict(c="colour", h="height", n="normal")[t]}), `studio/places.ts`'; lic = 'CC0 1.0'; size = dims(p)
        elif n in ('leaf-c', 'leaf-a'): src = f'Leaf sheet ({"colour" if n[-1] == "c" else "cut-out"}): `node studio/leaves.mjs`, from Poly Haven plants island_tree_02, searsia_burchellii, searsia_lucida; pine, cypress and blossom are drawn'; lic = 'CC0 1.0'; size = dims(p)
        elif n == 'sea-n': src = 'Sea waves, computed: `node studio/waves.mjs`'; size = dims(p)
        elif '/tex' in d: k, t = n.split('-'); src = f'https://polyhaven.com/a/{PH[k]} ({"colour" if t == "c" else "normal"}), re-encoded'; lic = 'CC0 1.0'; size = dims(p)
        elif '/stills' in d: src = 'Rendered from the live scene: `node studio/stills.mjs`'; size = dims(p)
        elif n.removesuffix('-s') in KIT: src = f'Creator kit `assets/images/{n.removesuffix("-s")}.png` (1672 x 941), ' + ('small copy for the first look' if n.endswith('-s') else 'enlarged on this computer with `studio/upscale.swift`'); lic = 'Generated concept image from the kit'; size = dims(p)
        elif f == 'cabin.glb': src = '`npx tsx studio/cabin.ts`, from the kit starter dimensions and node names'; size = '538,308 triangles'
        elif f in ('collar.glb', 'flight.glb'): src = '`npx tsx studio/flight.ts`: ' + ('the pleated collar' if f[0] == 'c' else 'the airplane, its seats and its bins'); size = '17,560 triangles' if f[0] == 'c' else '63,670 triangles'
        elif f.startswith('place-'): src = f'Poly Haven models {PLACE[n[6:]]}, trimmed with `studio/places.ts`'; lic = 'CC0 1.0'
        elif f == 'pack.glb': src = '`npx tsx studio/pack.ts`: the clothes, washbag, belt, passport and sunglasses'; size = '298,516 triangles'
        elif f == 'shoe.glb': src = 'MaterialsVariantsShoe by Shopify, Khronos glTF sample assets, one colour kept and recoloured, trimmed with `studio/props.ts`'; lic = 'CC BY 4.0, credit required'; size = '16,344 triangles'
        elif f == 'camera.glb': src = 'https://polyhaven.com/a/Camera_01, strap removed, maker\'s name painted out, trimmed with `studio/props.ts`'; lic = 'CC0 1.0'; size = '19,122 triangles'
        elif f.startswith('coast'): src = '`npx tsx studio/coast.ts`'
        else: src = 'Drawn by hand'
        rows.append(dict(path=p, source=src, licence=lic, size=size, bytes=os.path.getsize(p), status='final'))
rows.sort(key=lambda r: r['path']); json.dump(rows, open('docs/assets.json', 'w'), indent=1)
out = ['# Assets', '', 'Every file served from `public/`. Written by `python3 studio/manifest.py` (needs `ffprobe`, part of ffmpeg); the same list is in [assets.json](assets.json).', '', f'{len(rows)} files, {sum(r["bytes"] for r in rows)/1e6:.1f} MB. A live 3D visit loads no stills except the bag thumbnails; they are for reduced motion and for browsers without WebGL.', '', '| File | Source | Licence | Size | Bytes | Status |', '| --- | --- | --- | --- | --- | --- |']
out += [f'| `{r["path"]}` | {r["source"]} | {r["licence"]} | {r["size"]} | {r["bytes"]:,} | {r["status"]} |' for r in rows]
out += ['', 'The kit\'s other pictures and its starter model were used as reference only and are not served. They stay in `kit/`.', '', 'The three destination pictures are served at 3840 x 2160. The kit supplies them at 1672 x 941; the extra detail was reconstructed on this computer, not photographed. Real 4K masters under the same file names would be sharper still.']
open('docs/ASSETS.md', 'w').write('\n'.join(out) + '\n')
