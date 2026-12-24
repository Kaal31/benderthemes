# Expanded WiiFlow coverflow checks

21 December 2026, experimental checkout. The first pass used cached sources;
the expansions below also retrieved public source configurations.

The cached BOB, Metallic, Royal and VioletGrey packages provide 21 configured
modes, grouped into 16 distinct browse-geometry configurations. Some shared
browse configurations have different preview poses; these are retained in the
fixtures. A source configuration count is not a claim of 16 perceptually unique
layouts or of completing the earlier 100-arrangement target.

## Checks completed

- 32 rendered browser cases: one representative of each browse configuration in
  widescreen and 4:3. Visual captures cover ordinary rows, curved walls, tilted
  rows, nine-row arrangements, edge-on shelves and vertical piles.
- 84 source browse/preview centre-pose checks across all 21 modes and both aspect
  ratios, including full-turn authored rotations.
- Delayed artwork, unique game allocation, directional selection, preview/back,
  five-game libraries, empty libraries and no accidental launch while browsing.
- An additional 80-game Royal nine-row check in both aspect ratios.
- Existing multi-row and transition-clearance browser checks, plus 20 Python
  WiiFlow importer/runtime/download checks.

VioletGrey's pile intentionally blocks the next browse move during a slotting
animation. The expanded test waits for that animation before checking the
reverse input; the interaction itself was not changed.

## Fix

The imported renderer limited row counts to five even when Royal's mode 4
requests nine. The cached original WiiFlow `CCoverFlow::setRange` implementation
supports nine visible rows. Both game allocation and horizontal browse stepping
now honor nine rows, and the shipped renderer bundle was rebuilt.

The fast source-pose regression is included in the experimental workflow. The
full browser matrix remains a separate local audit because it is much heavier.

## Artifacts and limits

The local gallery is
`http://127.0.0.1:8829/out/wiiflow-layout-matrix/index.html` while the preview
server runs. Numbered test art makes duplicate games easy to spot. The gallery
shows browsing and preview-transition samples, not original theme artwork or
necessarily settled preview poses.

These checks do not establish console shader fidelity, collision freedom at
every animation frame, or hardware performance on a Steam Deck. This first
pass was committed with the second expansion in `82f1cec`.

## Second expansion

Six additional numeric layout files from
[WiiFlow Mod6, revision a9fbd217](https://github.com/iamerror80/WiiFlow_Mod6/tree/a9fbd217517319a4fed1f7b7b005710fff8ec6b0/wii/wiiflow/themes_lite/coverflows)
provide 102 configured modes. After excluding existing configurations and
normalizing floating-point noise, they add 42 source geometry configurations.
They include cartridge boxes, CD/FDS cases, PC boxes, rotated SNES cartridges,
snapshot grids, stacks and curved walls. This remains a source-configuration
count, not proof of 42 perceptually distinct designs or the earlier 100 target.

- All 42 were rendered in widescreen and 4:3 using the production layout code:
  84 geometry/selected-pose pairs. The wide contact sheets were visually reviewed.
  The geometry atlas uses simplified numbered cases without the full UI,
  reflections, authored shaders or production texture-loading path.
- The fast regression now checks 252 browse/preview centre poses across 63
  retained source modes, plus short/large allocations and row-index ordering.
- Ten additional full-renderer cases cover five representative configurations
  in both aspect ratios, including delayed art, Up/Down selection, preview/back
  and empty libraries.

### Further fixes

The converter now reads declared game-layout families such as `CART_BOX`,
`CD_CASE`, `FDS_CASE`, `PC_BOX` and `_SNAPSHOTS`, preserving selected poses and
family labels. Standard `_COVERFLOW` layouts remain first. `_SMALLFLOW` stays
reserved for source menus; unrelated UI sections are not treated as game layouts.
Previously, imports with classic layouts omitted their other families, while
family-only files fell back to compatibility placement. Existing converted
imports need reimporting to recover omitted source data.

Multi-row slot placement now follows the native index direction: the previous
game is above the focused game, matching Up; the next is below, matching Down.
The former inverted row assignment made vertical input select the opposite case.

The expanded numeric fixtures contain no source artwork, audio or fonts. Each
new configuration records its pinned source URL. The first two passes were
committed and pushed to experimental in `82f1cec`.

Geometry atlas:
`http://127.0.0.1:8829/out/wiiflow-layout-matrix/expansion/geometry-atlas/index.html`

Additional full renderer captures:
`http://127.0.0.1:8829/out/wiiflow-layout-matrix/expansion/full-renderer/index.html`

## Third expansion

Retrieved 20 INI files from public WiiFlow theme repositories, WiiFlow Lite's
defaults and the official v4.4.0-r1161 theme archive. These contain 203 configured
modes and contribute 141 normalized browse configurations beyond the earlier
fixtures. Source URLs are retained in `continued-layout-modes.json`.

Older themes declare `_BREWFLOW_N` and `_EMUFLOW_N` directly without a family
header or `number_of_modes`. The converter now recognizes those known legacy
families while retaining the geometry requirement and excluding source menus.
Existing converted imports must be reimported to recover omitted source modes.

Validation: 24 Python tests, 816 source centre-pose checks across 204 retained
modes, 282 geometry/selected-pose pairs and eight additional full-renderer
navigation/artwork/preview cases passed. Both widescreen and 4:3 contact sheets
were visually reviewed. The geometry atlas uses simplified numbered cases;
full-renderer preview captures may show an intermediate transition.

No unrecognized game-layout sections remain in the retrieved queue. This does
not establish exhaustive internet coverage, native GX shader fidelity, or
Steam Deck performance. The third-pass importer fix and fixtures were committed
locally as `8e9dd1a`.

Continuation galleries:
`http://127.0.0.1:8829/out/wiiflow-layout-matrix/continued/geometry-atlas/index.html`
`http://127.0.0.1:8829/out/wiiflow-layout-matrix/continued/full-renderer/index.html`

## 200-arrangement verification

Added two source configurations from
[WiiFlow Kids, revision 4cd4906](https://github.com/gmaxpwnage/WiiFlow-Kids/blob/4cd490629413373a0037257d29b4f3b8be0a8d8c/data/theme/kids_coverflow.ini).
Also screened the default configurations in FIX94/open-wiiflow-mod,
miigotu/wiiflow-plus and etcetera-yt/wiiflow-lite-media; those did not contribute
additional configurations beyond this retained set.

The four fixture files contain 206 retained modes. The verification index selects
200 distinct complete arrangements, based on generated visible-slot positions,
angles and scales plus camera position/aim, for browsing and selected previews
in both aspects. Values are rounded to two decimal places. Names, color, text
and floating-point noise do not inflate the count. Close variants can remain;
this is not a claim of 200 radically different designs or 200 separate themes.

Completed and visually reviewed 400 production-renderer cases: all 200 in
widescreen and 4:3, with browsing and selected screenshots for each case.
Every case checks unique game allocation, numbered artwork loading, directional
selection, preview/cancel, finite transforms and no accidental game launch.
Additional centre-pose assertions were exercised on eight representative browser
cases; the separate source-target regression checks 824 centre poses across all
206 retained modes. The complete browser run used 27 games and animations off
for settled captures. Larger layouts leave unused slots empty.

The actual animated layout code also passed six navigation/preview transitions
per arrangement and aspect, with 21,600 sampled animated states checked for
nonfinite transforms, repeated games and disappearing focused cases. This
numeric test does not inspect every collision or establish hardware frame rate.
No new functional defect was reproduced beyond the legacy-family importer gap
already fixed in `8e9dd1a`.

The new visual captures include production case geometry/artwork loading with
generated numbered covers and default UI. They do not validate every source's
custom fonts, buttons, background, cover tints or native GX shader effects.
The fast uniqueness regression is included in the experimental workflow; the
long browser and animation suites remain separately runnable.

Gallery: `http://127.0.0.1:8829/out/wiiflow-200/index.html`
Artifact folder: `D:/ThemeHub-coverflow-200-2026-12-21/full-renderer`.
