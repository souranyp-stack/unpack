# Motion storyboard and section architecture
Use native scroll, visual scene behind DOM. Timeline drives exact state from progress; set mode changes deterministically. Avoid hard cuts unless an authored foreground occlusion hides them. Do not add scroll pin to every section.

| Section | Layout / content | Signature motion | Action |
| --- | --- | --- | --- |
| 1. Arrival | Header UNPACK / Experience / Craft / Collection / Bag; two-line headline, concise descriptor, hero suitcase on basalt | Warm rim light tracks the metal surface as camera reveals suitcase. Text line masks (not random letters). | Explore the journey or Shop Cabin 01 |
| 2. The opening | Pinned cinematic sequence, minimal narrative in lower left, visible skip | Stand-to-horizontal controlled tilt; zoom to lock; two latches move; lid swings about real hinge; fabric cavity appears; terrain arises behind rim. | Scroll or skip |
| 3. Into the world | A full-bleed coastal scene, one elegant editorial line, no overlaid card deck | Camera and miniature scale match into full coastal geometry with a foreground occlusion, then fly low along ocean toward stone arch. | Discover destinations |
| 4. Destination atlas | Editorial image stage + compact tabbed location labels (Mediterranean, Alpine, Kyoto); location descriptors | Selection unfolds a relief terrain slice / map with deliberate fold sequence, then image revealed beneath a matching contour edge. Use original cartographic abstraction, not an exact replica of a reference. | Pick destination, previous/next keyboard supported |
| 5. Made to move | 3:2 dark studio view plus technical caption with numbered actual features only | Exploded assembly moves shell/lining/wheels by mechanical axis, then reassembles; hover or select actual feature zooms to it. | Inspect shell, handle, wheels, latches |
| 6. A closer look | Overscale macro on left, materials labels on right, swipeable inspection | Light sweep changes reflection as material selected; controlled zoom onto grain, lining, and edge seal. | Select material |
| 7. Make it yours | Real product configurator with 3D stage left, finish & summary right | Finish material interpolates in linear light and settles with a clean angle change; drag rotates only when engaged, not on pointer hover. | Choose finish, quantity, add to bag |
| 8. Your next departure | Bold type paired with a final suitcase close on right, quiet footer | The coastal scene compresses behind the shell rim, lid closes, latch settles; final still readable. | Shop, jump back, bag drawer |

## Detailed pinned opening: single normalized progress
Start with an accessible normal hero; pin one scene for approx 330–430vh desktop, 180–240vh on mobile (tune by interaction testing, don't force long scrolling).
- 0.00–0.12: camera approaches waist-height; suitcase leans onto a stable support, geometry remains grounded.
- 0.12–0.24: camera tracks latch, opening each 0–20° using mechanical pivot (no clip). Fade hero type away and insert short sentence “Every journey begins here.”
- 0.24–0.40: swing lid to ~105°; hinge axis from model inspected in browser after GLTF coordinate conversion. Preserve clear arc and attached wheels/lining. Settle without bounce.
- 0.40–0.51: layered terrain begins to rise from inside case as one landmass; hidden/bounded by case floor and rim; ocean plane grows level, rock and foliage reveal without floating.
- 0.51–0.64: buildings settle onto terraces; miniature has real contact shadows, no object intersections; ocean ripple and reflections; hold on wide miniature hero composition.
- 0.64–0.76: camera heads to foreground limestone arch; matched geometry and lighting; an occluding rock can hide world LOD swap, not a full-screen random dissolve. Preserve visual direction, position and scale continuity.
- 0.76–0.94: glide forward over water and curve toward town; camera horizon stable, no jitter or excessive roll. One landmark connects miniature and world; avoid unmapped AI morph.
- 0.94–1.0: settle on scenic composition, keep DOM copy readable; release pin into destination atlas. Reverse reconstructs all states.

## Professional motion language
- Scroll-scrub tween ease none with scrub 0.55–0.9 seconds desktop or direct for mobile sensitivity; choose a single damping layer (don't combine heavy lerps and smoothing). Keyframe camera path with arc-length sampling, look-at independently interpolated, quaternion orientation, no abrupt FOV jumps.
- Entrance/exit text: power3.out, .75–1.05 s, line-mask stagger .075 s, 12–24 px amplitude; respect reduced motion. Section heading reveals once but timeline state deterministic when seeking.
- Mechanical snap: power2.inOut or custom cubic-bezier 0.65,0,0.35,1, .45–.8 s; end settle tiny, no elastic bounce.
- Selection change: power2.out 360–550 ms, direct visual feedback by 100ms. Bag panel 320 ms using transform + opacity, dialog focus trap and escape close.
- Material/lighting transitions 500–700ms; preserve luminance and realistic reflections. Scroll-to CTA native accessible, no trapping; if GSAP handles anchor, honor reduced motion and focus.
- Any pointer rotation is confined to explicit draggable 3D product viewport; offer arrow keys/buttons, reset, touch-safe vertical scrolling. No magnetic buttons/cursor followers.
- Reduced motion: remove pin, use poster sequence / normal sections, no fly-through or parallax; all actions intact. WebGL failure fallback uses supplied campaign images as separate visuals, not simulated animation.
