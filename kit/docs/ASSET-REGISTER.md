# Asset brief and production register
## Included original assets
- assets/images/hero-graphite.png: widescreen campaign key art with left negative space. Treat as provisional poster; rib orientation differs from model.
- assets/images/world-inside-suitcase.png: reveal target composition, surreal art direction, NOT a frame from the live model.
- assets/images/suitcase-model-reference.png: single product design geometry/material reference for Meshy/Tripo/Blender. Horizontal flutes are final design direction.
- assets/images/mediterranean-coast.png: photographic destination reference / fallback.
- Further destination and macro stills if present in assets/images: use as independent editorial images/fallbacks, not matched frames.
- assets/models/unpack-cabin.blend and .glb: mechanical starter geometry, glTF PBR material slots. Source under src/model.py. Root UNPACK_CABIN_ROOT, BASE, LID_HINGE, TELESCOPIC_HANDLE. In Blender hinge rotates about local Y (negative opens), verify exported local axis conversion in Three.js. Source uses meters, designed around shell width .38 m, length .55 m before wheels and depth .23 m. Actual total dimensions not a commercial claim. Root is horizontal resting closed pose, rotate to standing for first shot.
- Model is not yet animated, UV-textured to final quality or browser-tested; improve using exact reference. Generated images are not licensed stock or photographs of an actual product.

## Remaining production assets
Use tools only if actually accessible; log license + local path for every asset. For premium template resale ensure license permits redistribution (CC0 or original preferable); no gated component extraction.
1. Final cabin model: separate body, lid, rubber gasket, latches, hinges, handle grip/telescopes, dual wheels and liner; UV unwrap, material IDs and chamfers, contact shadows. GLB mobile target <3MB; desktop <8MB, LODs optional. Keep moving pivots and normals.
2. Mediterranean diorama: original terrain geometry with distinct arched cliff, stepped cream limestone village, tile roofs, cypresses, ocean basin, shore; no holes / levitating objects. Single reusable landmark layout for portal. Export `mediterranean-mini.glb` and `mediterranean-world.glb` if appropriate, same transform basis. Use instancing and LOD. Do not generate the entire diorama as fused model if it prevents animation/optimization.
3. Alpine and Kyoto scenes: use included editorial posters for atlas first. Only generate matching small relief geometry if needed; destination selection shouldn't require heavy world downloads.
4. PBR maps: brushed metal directional roughness + micro normal, textured charcoal fabric, dark rubber, basalt, limestone, plaster, roof tile. Source original procedural maps or known CC0 repositories with license verification. 2K maps standard; 4K only for closeup, use KTX2 or WebP. Non-color normal/roughness/metallic maps; sRGB color maps.
5. Lights: create neutral studio strip lights and baked or CC0 studio HDRI; coastal directional sunlight, sky gradient and atmospheric haze. No external runtime URLs. Use roughness/specular physically, not fake glowing materials.
6. Fonts: suggested Manrope/Inter and optional Instrument Serif, self-host permitted WOFF2 with license.
7. Poster images: render from final model with matching view for hero, open miniature, world, config and finish colors. Use true native dimensions, do not represent upscaled images as native 4K. Compress to WebP/AVIF for runtime but preserve originals.
8. No sound required by this brief; keep website silent by default.

## Generation prompts to use in FIL / Meshy / Tripo (if available)
SUITCASE: Use supplied suitcase-model-reference.png as image-to-3D guide. Premium original graphite aluminum cabin case, wide shallow horizontal flutes, rounded shell, twin inset latches and four dual spinner pods. Full model front/back/inside, no text/logos, clean topology, metallic/roughness textures. Do not merge hinge or lid into the base. Export GLB and Blender source if supported. If fused, split manually in Blender before animating.

LIMESTONE: Photogrammetry-like Mediterranean limestone coastal arch, eroded geological strata, pale ivory and gray, naturally broken edges, no pedestal, no floating stones. Mesh with UVs, rock normal/roughness/albedo, optimized LOD. Use as portal occluder and landmark.

VILLAGE MODULES: Cream limestone and hand-plastered coastal houses with weathered muted terracotta tile roofs, deep window reveals, dark shutters, 2–3 story varied silhouettes, no branding, clean metric scale, separate roofs/walls/walls trim. Asset group for instancing, avoid toy plastic look. Mediterranean cypresses separate instanced models, tapered realistic trunks, leaf clusters with transparency.
