# 200-candidate Switch survey — 2026-12-19

Current status: the Cartopeia-v2/OEM input diagnostics described in this earlier run are now resolved by validated shared repairs; see [repair verification](switch-input-repairs-and-layout-search.md).

200 previously unregistered Home candidate IDs, each with a distinct archive SHA-256, were converted and screened in the browser. Nine arrangements were admitted after runtime checks and reference comparison; 191 repeated arrangements were excluded. Ten cases received full behavior checks, including one duplicate retained for investigation of its warning. This does **not** meet a target of 200 genuinely different coverflows.

The geometry filter compares rendered relative cover bounds, aspect ratio and painted membership. It ignores wallpaper, color, whole-row translation and uniform scaling. It measures one captured pose, so it does not prove that grouped themes have identical navigation or animation. Duplicate candidates do not receive repeated full behavior checks.

## Shared fixes found by the survey

- Preserve finite native float32 scale values. Xbox dashboard layouts use a parent X scale of 1e-10 and a child X scale of 1e10; dropping the latter collapsed all covers to zero width. Halo, Elder and Forza now render their covers. Nonfinite and out-of-float32-range scales are still rejected.
- Support the first game-art texture sampler's translation, rotation and scale animation channels, independently of pane transforms. Berserk's inactive artwork now receives its authored 15-degree UV rotation. Additional sampler indices remain unsupported and reported.
- Measure a ready sampled canvas instead of its intentionally hidden source image when checking artwork visibility.
- Draw launcher outline primitives with authored width/height instead of a stock square view box; preserve the backing's four vertex colors. This restores the Xbox launcher's tall book shapes and gradient.
- Make candidate batches resumable, reject empty explicit ID lists, avoid self-matches, and serialize admission while loading up to three isolated browser pages.

## Results and remaining input diagnostic

199 candidates have zero unsupported entries. Candidate 15D30 retains `Unmapped pane: blyt/RdtBtnNoti.bflyt:N_Tip`. It is not mapped by the supported resource set; the warning has not been hidden or reinterpreted as a successful operation. Its captured cover arrangement duplicates 2CCB and it is excluded from the new-flow gallery. Its basic runtime checks pass despite that input diagnostic.

Host profile count, clock/battery values, Steam cover art and original substitute glyphs/fonts differ from the author screenshots. These differences are separate from layout and rendering defects.

Validation: 78 Python tests (one skipped), TypeScript compilation, native picture UV checks, and real-fixture checks for reciprocal-scale cover visibility, tall launcher outlines/gradient and inactive game texture rotation. All ten full browser cases pass navigation, artwork loading, selected-cover viewport intersection, animation disabling, runtime-error and backing-layer checks.

## New arrangement comparisons

[Open the side-by-side table](http://127.0.0.1:8774/preview/themezer-custom-200/index.html). Full screening outcomes, including duplicates, are in the gallery's checks.json and duplicates.json; summary.json separates candidate, behavior and arrangement counts.

| Theme | Reference comparison |
|---|---|
| [OLED-Vertical BANNED](https://themezer.net/switch/themes/OLED-Vertical-BANNED-2CCB) · 2CCB | Tall rectangular single row with minimal dock. Cover positions and proportions compared with the reference; game art, host accounts and substitute symbols differ. |
| [SwitchBros. Home V2](https://themezer.net/switch/themes/switchbros-home-v2-FCE1) · FCE1 | Compact portrait row below the SwitchBros wallpaper logo. Lower cover and launcher placement compared with the reference; host accounts and glyph details differ. |
| [TOTK Pattern - Home](https://themezer.net/switch/themes/totk-pattern-home-11B10) · 11B10 | Raised selected cover within a larger row, patterned wallpaper, upper custom dock and lower-left account group. Placement compared; game titles/art and host account count differ. |
| [Home Xbox Halo](https://themezer.net/switch/themes/home-xbox-halo-1191D) · 1191D | Xbox dashboard: the reciprocal-scale parser fix restores six covers; the launcher now retains its tall book outlines and vertex-color gradient. Remaining account/artwork/HUD differences come from host data or substitute graphics. |
| [Nami](https://themezer.net/switch/themes/nami-26359) · 26359 | Compact bottom row inside a capsule with an enlarged selected cover and combined top HUD/dock pill. Layout compared; host account count, artwork and original glyph shapes differ. |
| [HOME V1](https://themezer.net/switch/themes/home-v1-F65C) · F65C | Two-row five-column grid in the lower-right with a right-side dock. Layout and wallpaper compared; game art and host accounts differ. |
| [HOME V2](https://themezer.net/switch/themes/home-v2-F65D) · F65D | Split left/right cover pairs around the central wallpaper subject. Layout and right-side accounts compared; host provides one account rather than the reference placeholders. |
| [Another Berserk Theme Home](https://themezer.net/switch/themes/another-berserk-theme-home-11C54) · 11C54 | Circular selected cover with inactive covers moved into the upper dock. Shared game-art UV support now applies the authored 15-degree inactive texture rotation; sampled-canvas output is included in visibility measurements. |
| [Clean](https://themezer.net/switch/themes/clean-2634C) · 2634C | Large rounded cover row with a glass-like bottom dock and upper-right HUD pill. Cover/dock placement and translucent wallpaper layers compared; game art and host accounts differ. |

## Reproduce

Discover public Home cards with `tools/discover_switch_custom_candidates.py`. Prepare a separate candidate manifest with `tools/prepare_switch_custom_survey.py --target=200`; downloads are paced and stop at the first HTTP 429. Reconvert cached cases using --refresh. Run `tools/validate_switch_themezer_batch.mjs --manifest=work/themezer-custom-survey/manifest.json --batch=themezer-custom-200 --out=preview/themezer-custom-200 --dedupe-from=preview/switch-coverflow-inventory/inventory.json --resume=true --workers=3`. Fetch screenshots only for admitted or diagnostic cases with `tools/fetch_switch_survey_references.py`.

Third-party archives, author screenshots and generated gallery bundles remain local test artifacts. Only the nine admitted arrangements enter the regression fixture list. No keys or firmware binaries are bundled.
