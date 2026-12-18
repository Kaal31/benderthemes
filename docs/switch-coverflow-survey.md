# Distinct Switch coverflow survey — 2026-12-18

The requested target is 200–300 themes with different coverflows. It has **not** been reached. The prior importer changes were committed locally on `experimental` as `198ede5`.

The existing 153-fixture corpus produces 85 normalized cover-geometry command signatures. This is more useful than counting differently named wallpapers, but a differing command signature still requires visual review: defaults, parked panes and equivalent transforms can produce the same effective layout.

Two additional cached packages have distinct signatures and have been visually compared against their Themezer screenshots:

| Theme | Coverflow | Unsupported | Browser checks |
|---|---|---:|---|
| [cute bear](https://themezer.net/switch/themes/cute-bear-259A9) | Rounded single row with raised selected cover and upper controls | 0 | Passed |
| [kamisama kiss theme](https://themezer.net/switch/themes/kamisama-kiss-theme-25D0C) | Small diagonal staggered cover arrangement | 0 | Passed |

Both references use the light system palette. Host profile count, artwork and clock/battery values differ from the author screenshots. They are tested using original substitute graphics, without extracted native pictures, textures or fonts. Neither package exposed a new unsupported property or required a theme-specific renderer override.

The corpus now contains 155 fixtures and 87 cover-geometry command signatures. Eight other cached Home candidates duplicated existing geometry and are excluded from the distinct count; 38 cached packages targeted other screens. The wider catalog scan found 285 untested candidate IDs, including non-Home screens and variants, rather than 285 unique coverflows.

Further archive downloads returned HTTP 429. The service response says: “Too many requests! Scraping? Please reach out to the Themezer team.” No Retry-After header was supplied. Bulk download requests were stopped; there is no claim that the remaining candidates were imported or tested. The survey tool now stops at the first 429 and has a cache-only mode. It does not switch endpoints to bypass the limit.

## Results and continuation

- [New side-by-side comparisons](http://127.0.0.1:8774/preview/themezer-unique-coverflows/index.html)
- [Previous 93 comparisons](http://127.0.0.1:8774/preview/switch-validation-results/index.html)
- Local inventory: `work/themezer-coverflow-survey/inventory.json` (representative IDs, duplicates and normalized geometry).
- Run `python tools/survey_switch_coverflows.py --cached-only` without downloading anything. To resume the wider survey once downloads are permitted, omit `--cached-only`; the default target is 300 distinct command signatures, not 300 blindly counted theme files.

The 200–300 goal requires additional permitted source archives and visual verification of genuinely different effective layouts. The current count must not be presented as 200–300 unique tested coverflows.

## Retry and rendered-position audit

The download service temporarily accepted requests on retry. Eleven more candidates were downloaded and imported before HTTP 429 returned; requests then stopped. They add Bounce, Careful, Doge, Doge M, Eternal Returnal, Fanciful Finch, Flow, Goose and Gravity variants to the comparison batch. All eleven have zero unsupported entries and pass the browser checks. The corpus now contains 166 packages, with 98 source-command geometry signatures.

Those signatures overstate distinct effective coverflows. A second audit now compares actual rendered cover bounds, aspect ratio, relative spacing, size and painted membership. It removes screen translation and uniform scaling, so moving or enlarging the same row does not produce a new arrangement. The 106 comparison captures from the three expanded batches collapse to **31 distinct captured arrangements**. The other 60 legacy fixtures are not included in that rendered-position count. All thirteen candidates in this batch match an arrangement in the preceding comparison batches; they do not increase that count.

This audit checks a fixed captured pose, not every frame, rotated polygon, navigation state or animation. Different behavior can exist within a group. It is a stricter filter for the requested coverflow diversity, not proof of complete equivalence.

- [One representative per captured arrangement](http://127.0.0.1:8774/preview/switch-coverflow-inventory/index.html)
- [All thirteen candidate comparisons](http://127.0.0.1:8774/preview/themezer-unique-coverflows/index.html)
- Rebuild the grouping with `python tools/audit_rendered_switch_coverflows.py` after updating the comparison captures.

The 200–300 genuinely different coverflow target remains unfulfilled. Further source downloads are rate-limited; duplicates have not been counted toward it.
