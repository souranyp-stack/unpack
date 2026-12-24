# Acceptance criteria and evidence
Score based on actual browser/artifact evidence; aim >=9/10 in each category, not fabricated. Highest-priority issues must be fixed before submission. Do not promise an award.

| Category | 9/10 threshold | Evidence |
| --- | --- | --- |
| Art direction | distinctive original identity, hierarchy, image coherence, confident editorial pacing at desktop and mobile; no generic template motifs | screenshot at every section |
| Motion choreography | physically grounded hinge, continuous portal, stable camera, reverse scroll exact, unique useful section behavior, no jank or magnetic interactions | forward/reverse capture, sampled timeline |
| Materials / realism | one consistent case, PBR specular/roughness, realistic wheel/handle/latch, coherent scene lighting, no floating assets or photoreal mismatch | studio wide, latch macro, open, portal frames |
| UX / commerce | meaningful section content, clear CTA, configurable variants and quantity, working bag state, scroll and keyboard navigation | interaction test log |
| Accessibility / mobile | visible focus, contrast, alt text, no horizontal overflow, reduced motion and non-WebGL fallback, touch gestures not blocked | screenshot 390x844, test with keyboard |
| Performance / engineering | successful production build, no uncaught errors, local assets, reasonable GPU/CPU memory, measured targets vs device and throttling | npm/test log, profiler, bundle report |
| Reusability | clean file structure, content/theme editable, no inaccessible runtime dependencies, every asset has source + license | README / manifest |

## Test matrix
- 1440x900 / 1280x800 / 768x1024 / 390x844 / 360x800 and landscape orientation.
- Test fast scroll, slow scroll, reverse, resize while pinned, direct deep links, reload mid-scroll, touch swipe, keyboard PageDown, reduced-motion setting, no WebGL, slow network.
- Test selecting all variants, destination tabs, inspector buttons, add/remove/change quantity, empty bag, Escape/focus restore, opening bag on mobile.
- Confirm no bad pixels: title clipping, fake tiny text, overlapping type, dull black silhouette, oversaturated effects, visible clipping of model, lid penetration, wheel separation, double-rendered CTA, broken image, repetitive sections. Inspect actual animation and not only static frames.
- Record measured FPS/device/browser, LCP/CLS and build, screenshot URLs, open issues; distinguish not tested from passed. Prioritize blockers and run up to 3 polish passes after initial build; document remaining gaps honestly.
