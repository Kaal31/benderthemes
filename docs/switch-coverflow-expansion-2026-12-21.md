# Switch coverflow testing expansion — 2026-12-21

Historical first-pass results below. The PSP failure was subsequently fixed and testing continued; see [the follow-up fixes and coverage report](switch-coverflow-fixes-2026-12-21.md) for current status.

Screened 79 additional real Home Menu candidates: 56 newly fetched archives and 23 previously cached candidates without completed browser checks. The rendered-geometry filter rejected 76 repeats and admitted three new captured arrangements. The aggregate inventory increases from 55 to **58 distinct captured arrangements**, represented by 135 completed comparisons.

This count compares cover bounds, relative spacing, aspect ratio and membership at one pose, ignoring wallpaper, colour, whole-row translation and uniform scale. It does not prove complete animation uniqueness or pixel parity. Duplicate candidates receive the geometry/loading/error screen; only admitted candidates receive the full navigation checks.

The 42-game demo includes synthetic games without cover art. Their normal generated artwork placeholders are accepted; they are not reported as downloaded covers or as missing-image defects.

## New arrangements

| Theme | Distinct arrangement | Visual comparison |
| --- | --- | --- |
| Doki Doki home screen · F33F | One large circular cover and three small circles along the lower right | Cover arrangement and wallpaper match the author screenshot; host artwork, profiles and substitute system glyphs differ. |
| Minimalist Zelda Remastered · 10AA4 | Eight covers along the bottom; selected cover enlarged and raised | Cover placement matches the reference. Game art, profile count and live status values differ. |
| Monster Hunter Generations Ultimate · EBC1 | Four lower covers with a wide central gap around the wallpaper logo | Selected cover and split arrangement match. Game art, profiles and system glyphs differ. |

The source IDs are added to `tests/fixtures/switch/themezer-cases.json`. Third-party archives, screenshots and generated runtime bundles remain local research artifacts.

Local comparison: [author screenshots beside imported renders](../preview/themezer-expanded-2026-12-21/index.html). [Comparison image](../preview/themezer-expanded-2026-12-21/comparison.jpg). [Geometry and behavior results](../preview/themezer-expanded-2026-12-21/checks.json).

## Broader interaction checks

`tests/verify-switch-coverflow-variety.mjs` records real imported layouts and checks:

- 42-game and three-game libraries;
- forward navigation and reversal to the same game;
- 24 rapid inputs in each direction;
- selection stability after input stops;
- selected artwork loading, finite bounds and viewport intersection;
- 1280×800 and 1280×720 viewports;
- animation disabling, plus browser runtime errors.

Seven arrangements are exercised: the three new ones, the vertical PSP layout FFF4, the single-cover PS5-style layout 119FF, the raised eight-cover row 15114 and the bottom nine-cover row E2B9. The final Deck-sized screenshots and recordings are in `out/switch-coverflow-deck`; earlier diagnostic runs are in `out/switch-coverflow-expanded`, `out/switch-coverflow-expanded-additional` and `out/switch-coverflow-new-arrangements`. The final run hides the preview toolbar and waits for interface readiness rather than all remote image requests to finish.

### Open failure

Final interaction result: **six passed, one failed**. The test exits with status 1 for the real FFF4 failure; the failure is not suppressed. All three new arrangements pass the extended checks. Full results are also retained in [the machine-readable report](switch-coverflow-expansion-2026-12-21.json).

**FFF4, three-game library:** rapid rightward navigation reaches an offscreen All Software tile. Its 42-game checks pass. The failure reproduces with the freshly built runtime, and the screenshot and recording were inspected; it is not marked as passed or repaired. The pre-existing cursor size discrepancy also remains outside this testing change. No production renderer changes were made.

## Reproduction

Prepare local fixtures with the existing survey tools. Build the current runtime rather than reusing an older comparison bundle:

```powershell
$env:SKIP_THEME_PACK_BUILD='1'
$env:PREVIEW_OUTPUT='preview/switch-expanded-base.html'
node preview/build.mjs
node tools/validate_switch_themezer_batch.mjs --manifest=work/themezer-expanded-2026-12-21/manifest.json --batch=themezer-expanded-2026-12-21 --out=preview/themezer-expanded-2026-12-21 --template=preview/switch-expanded-base.html --dedupe-from=preview/switch-coverflow-inventory/inventory.json --resume=true --workers=2 --prune-duplicates=true
python tools/audit_rendered_switch_coverflows.py
$env:SWITCH_FLOW_GALLERY='preview/themezer-expanded-2026-12-21'
$env:SWITCH_FLOW_IDS='F33F,10AA4,EBC1'
$env:SWITCH_FLOW_OUT='out/switch-coverflow-new-arrangements'
node tests/verify-switch-coverflow-variety.mjs
```

The fixture-dependent interaction test explicitly skips when required local skin data is absent. It is not a self-contained CI corpus. New comparison cases can be regenerated from the public IDs using the existing fixture fetch tool.
