# Progress toward 200 distinct imported Switch coverflows

The prior compatibility fixes were committed locally to `experimental` as `26211c2`. This follow-up keeps the target at **200 distinct cover arrangements**, rather than treating different wallpaper packages as different coverflows.

## Current result

- 241 completed comparison cases: 193 earlier theme comparisons, 43 published layout-only fixtures, and five additional unmodified author packages.
- 75 distinct captured arrangements; 125 more are needed to reach the requested target. The latest 48 cases duplicate existing captured arrangements and do not increase that count.
- All 43 published layouts and five author packages pass browser checks. The new cases have been inspected visually against available source overlays/screenshots. Host game art, account count, system-glyph substitutes and animation phase differ.
- Conversion tests: 73 passed. TypeScript passes. A recorded browser test verifies actual system-row movement and unchanged game positions.

The grouping still compares the first captured cover pose, normalized for whole-row translation and uniform scale. It does not prove complete animation equivalence, pixel parity, or that 200 distinct layouts exist in the available sources. Published layout-only fixtures contain the author's unmodified layout/common JSON in an importer container with a neutral wallpaper; they are explicitly not additional downloaded theme packages.

## Additional compatibility fix

The ATRI/NX Duo author package contains `RdtBase_SystemAppletPos.bflan` entries for `N_System`. Those entries were diagnostic failures even though the individual system-button entries worked. The importer now binds the mounted row's translation, alpha and visibility channels to its applet-layout playback state. Other channels remain diagnostic rather than being silently accepted. Reader version 49 invalidates old cached conversions.

The rendered movement test uses the actual imported package with a controlled 120-pixel translation applied to its existing track. It verifies a corresponding movement of the system buttons, unchanged game geometry, and animation-disable support. This controlled regression variant is not counted as a new coverflow. Screenshots and the recording are in `out/switch-system-row-motion`.

The extended 42/3/1-game traversal also exposed selection entering a hidden All Software slot. The Home selection boundary now excludes an explicitly hidden launcher and clamps remembered selection to a visible game; rendering and vertical navigation use the same availability flag. A one-game library with a hidden launcher stays on its only game. This is importer compatibility, not a change to the stock menu design.

## Sources and evidence

- [ThemezerNX/Layouts](https://github.com/ThemezerNX/Layouts), revision `05424f269fc2def05222c0af51f59b7990a1ac2b`: 44 Home folders, of which 43 contain a published layout JSON. The Default folder has metadata only. Source overlays and actual imported captures are in `preview/themezer-published-layouts-2026-12-21`.
- [la-lo-go/NXThemes-by-lalogo](https://github.com/la-lo-go/NXThemes-by-lalogo): Star Wars Home.
- [FrameEnder/NXThemes](https://github.com/FrameEnder/NXThemes): Chill Home.
- [ourigen/nxthemes](https://github.com/ourigen/nxthemes): Game Room x Pokemon and JAG x Project Clean Home.
- [lxterminal/ATRI-Switch-Theme](https://github.com/lxterminal/ATRI-Switch-Theme): NX Duo Home. The exact source revisions and archive hashes are retained in `work/switch-author-packs-2026-12-21/manifest.json`; comparisons are in `preview/themezer-author-packs-2026-12-21`.

Third-party source repositories, theme archives, art and generated browser bundles remain local research material and are not added to the plugin commit.

## Visual limits that remain visible

- The ATRI package describes a seven-applet firmware-17 layout, but its layout JSON declares `TargetFirmware: 2000`. Automatic firmware selection therefore includes newer applets, producing a mismatch against its screenshot. The existing Classic firmware setting is the appropriate manual comparison; the importer does not rewrite conflicting author metadata based on a repository description.
- The published PS5 overlay shows bright inactive placeholders while its JSON assigns the inactive game root alpha 2 (out of 255). The imported renderer follows that low alpha. This is retained as an unresolved source/reference discrepancy, not brightened merely to match an overlay.
- The earlier MacOS Tahoe package still has 41 unsupported secondary-dialog visual edits. Its Home coverflow passing does not imply complete secondary-dialog support.

## Download blocker and resumption

A single availability check of the previously blocked Themezer package download still returned HTTP 429, with no `Retry-After` header. Further requests to that download service were stopped. Independent published GitHub sources were checked instead; the public MazuNX/Switch-Layouts repository was empty.

The target is **not complete**. Resume with the remaining discovered candidates in `work/themezer-frontier-2026-12-21/candidates.json` only when downloads are permitted, or with additional independently supplied published layouts. Continue comparing against `preview/switch-coverflow-inventory/inventory.json`; do not inflate the count with wallpaper changes, arbitrary generated layouts, or repeated captures of the same source.
