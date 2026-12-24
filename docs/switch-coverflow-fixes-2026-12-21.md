# Imported Switch coverflow fixes — 2026-12-21

Continuation of the [initial expansion](switch-coverflow-expansion-2026-12-21.md). This pass screened 232 additional unique cached theme IDs across four queues (93, 73, 32 and 37 results, with three overlaps). Repeated captured arrangements receive geometry/loading/error screening; admitted cases receive navigation checks. These are real imported Home Menu packages, not synthetic layouts.

## Fixed

- **PSP Classic / FFF4:** hidden spare slots no longer incorrectly turn the vertical scrolling row into a fixed page. Row scrolling keeps the selected game and All Software reachable with one, three or 42 games, including reversed/rotated rows. Cursor size no longer reapplies its template scale.
- **Button-instance scale:** identity slots retain the shared game-button scale, while custom instance scales replace it. This corrects oversized Vita-style circles without shrinking Jujutsu Kaisen, Crash, Optimus and other custom grids through repeated scaling. Real reference comparisons and explicit artwork-size assertions cover both cases.
- **Repeating animated wallpapers:** supported scale-only texture motion now uses the existing raster sampler. Zelda 103A2 retains its castle and logo instead of sampling the wrong mirrored region. A source-to-render crop comparison measured zero mean RGB error in the logo region.
- **News resource spelling:** narrowly validated `RdtBtnNoti` resources, picture names, groups and matching animation filenames map to their actual News destinations. Unknown panes and materials still produce diagnostics. Source archives remain unchanged.
- **Rounded game covers:** very large finite shader radii saturate to a circle instead of being rejected; nonfinite values remain invalid. This repairs Vita-style cover masks.
- **Capture transition frames:** measured single-frame `W_MaskLT` window materials now draw their authored frame above the captured image during the GPU transition. A pixel test verifies the black frame and unchanged capture center. This does not implement arbitrary window-frame textures or every window mode.
- **Cursor glow draw mode:** valid signed integer draw-mode registers are preserved. An explicitly enabled imported glow outline paints; zero removes it. Ordinary stock focus does not acquire this decoration.
- **Inventory freshness:** new captures supersede older captures of the same theme before grouping. Correcting a renderer bug no longer creates a phantom second arrangement for the same theme.

## Verification and review

The consolidated regression set is in `preview/themezer-current-corpus-2026-12-21/checks.json`, with side-by-side author references and actual renders in the same directory's `index.html`. It contains 188 themes, including the final 37 previously unchecked cached Home packages. It is rebuilt from the current source before browser validation, rather than reusing an older preview bundle.

The extended interaction checks exercise complete forward/reverse traversal, idle stability, missing-art placeholders, one/three/42-game libraries, 16:9 and 16:10 screens, and disabled animation. All 15 layouts across the final-fixes, corrected-instance-scale and last-cache interaction sets passed. Screenshots and recordings are retained under `out/switch-coverflow-*`. Separate tests verify scroll geometry, scaled wallpaper sampling, capture-frame pixels and cursor-outline pixels. The Python conversion suite contains 72 passing cases; the numeric-layout suite adds three passing cases. TypeScript, focused shadow and GPU-capture regression checks also pass.

Visual review compares cover placement, size, shape and focus against the author's screenshots. Host game artwork, account count, system glyph substitutes, fonts and animation phase can differ. A pass is not a claim of pixel parity or exhaustive support for every button and animation channel. The arrangement inventory compares one captured pose, not complete motion equivalence. The combined inventory contains 193 tested themes and 75 distinct captured arrangements. All 853 cached Home Menu archives have a completed browser screen (including duplicate-arrangement screening); cached secondary-screen packages are outside this coverflow audit. The last 37 packages have no locally available author screenshots, so their renders were visually inspected without a reference-parity claim.

## Remaining limits

- **MacOS Tahoe Glass / 208A4:** Home coverflow behavior passes, but 41 visual edits to secondary dialogs remain unsupported. They include virtual-card and cloud-backup controls for which this renderer has no complete mounted equivalent/base geometry. These warnings remain visible; the theme is not represented as fully supported.
- **Further discovery:** Themezer returned HTTP 429 while fetching E593 after 32 packages in the next preparation batch. Requests were stopped. The prepared cached queues have been checked; unprepared candidates and the entire remote catalogue have not been exhausted.
- Third-party archives, screenshots and generated research bundles stay local. This pass was subsequently committed locally as `26211c2`; it has not been pushed. See [the follow-up toward 200 distinct coverflows](switch-coverflow-target-200-2026-12-21.md).

## Reproduction

Prepare the cached packages and current-corpus manifest, then rebuild the runtime:

```powershell
$env:SKIP_THEME_PACK_BUILD='1'
$env:PREVIEW_OUTPUT='preview/switch-exhaust-base.html'
node preview/build.mjs
node tools/validate_switch_themezer_batch.mjs --manifest=work/themezer-current-corpus-2026-12-21/manifest.json --batch=themezer-current-corpus-2026-12-21 --out=preview/themezer-current-corpus-2026-12-21 --template=preview/switch-exhaust-base.html --workers=2
python tools/audit_rendered_switch_coverflows.py
```

Real-package browser tests explicitly skip when their local fixtures have not been prepared. Geometry, parser and focused pixel tests remain separate from the fixture-dependent corpus.
