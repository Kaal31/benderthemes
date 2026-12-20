# Additional distinct Switch arrangements — 2026-12-20

Current status: the Cartopeia-v2/OEM input diagnostics described in this earlier run are now resolved by validated shared repairs; see [repair verification](switch-input-repairs-and-layout-search.md).

60 previously untested Home candidates were converted and screened against the existing 40 captured arrangements. Eight new arrangements passed full browser behavior checks and were compared with their author screenshots; 52 repeats were excluded. A captured-pose difference does not establish complete animation or interaction uniqueness.

## Shared renderer improvements

- Bind Cursor3_Wait to the idle event for imported main and glow passes. Previously Xbox Classic and Ghost Pokémon reported unmapped idle cursor entries.
- Parse S_RoundRadius animation as a dedicated numeric channel and apply the live value to cursor outline masks, shadow silhouettes and general scene paint. Idle transforms retain imported X/Y/Z rotation and scale channels. Disabled motion applies the terminal radius.
- Preserve alpha silhouettes for authored substitute HUD glyphs when material black registers are opaque. Cartopeia's Wi-Fi and charging symbols no longer become solid diamond/rectangular quads. Extracted native pictures are left on their existing material path.
- Allow discovery/preparation/reference tools to use separate output directories and batches, avoiding overwriting prior survey results. This batch searches catalog pages 51–67 and selected custom layouts; all IDs from prior screening were excluded.

Cartopeia-v2 still reports two shop animation diagnostics. Its source uses FLVI visibility tracks with AnimationTarget=16 and material content Target=1. Standard pane visibility is FLVI target 0; neither pretending these malformed channels are alpha tracks nor silently dropping them would reproduce the package reliably. The warning stays visible pending evidence of an intended encoding. The source/reference discrepancy is documented, not marked fixed.

All eight admitted cases pass artwork loading, navigation, selected-cover viewport intersection, animation disabling, runtime-error and independent backing-panel checks. Python conversion tests, TypeScript compilation, live idle cursor mask/rotation checks and an opaque-register HUD pixel test pass. Native key/firmware data is not bundled.

The preview build encountered a full disk. Only generated duplicate-skin copies, temporary failed build files and intermediate self-check bundles from this survey were cleared; source archives, reference images and final admitted previews were retained.

## Comparisons

[Open eight side-by-side comparisons](http://127.0.0.1:8774/preview/themezer-distinct-search-2026-12-20/index.html). Raw checks.json and duplicates.json separate tested arrangements from rejected repeats.

| Theme | Findings |
|---|---|
| [shuHome](https://themezer.net/switch/themes/shuhome-1129E) · 1129E | One small circular selected cover beside the character, with the other slots hidden. Wallpaper, selected-cover position and applet placement compared; host artwork/account count and substitute glyphs differ. |
| [P. Legends Arceus - Home v1](https://themezer.net/switch/themes/p-legends-arceus-home-v1-F53B) · F53B | Circular wheel of covers around the right-hand launcher, with an enlarged selected cover on its left. Cover positions and vertical dock compared against the author screenshot. |
| [Cartopeia-v2](https://themezer.net/switch/themes/Cartopeia-v2-2CCD) · 2CCD | Rounded portrait row with purple focus, vertical battery and bottom applet accents. Shared substitute-HUD alpha masking restores Wi-Fi arcs and the charging silhouette instead of solid quads. Two invalid-looking shop FLVI tracks remain warned: material Target=1, AnimationTarget=16; they are not silently reinterpreted as normal pane visibility. |
| [Kirby SXos](https://themezer.net/switch/themes/kirby-sxos-E81E) · E81E | Eight tilted covers along a low row with right-side applets. Cover tilts, spacing, launcher and wallpaper compared; game artwork, live HUD and one host account differ. |
| [Xbox Classic Home Menu](https://themezer.net/switch/themes/xbox-classic-home-menu-104D8) · 104D8 | Circular lower cover row in an Xbox dashboard. Imported idle cursor rotation and changing round radius now play in the outline and shadow passes; unsupported entries reduced from two to zero. |
| [VENOM home 2](https://themezer.net/switch/themes/venom-home-2-F06E) · F06E | Ten circular cover slots split into two curved side columns, leaving the central subject clear. Positions, sizes and bottom controls compared; game art, host accounts and substitute glyphs differ. |
| [GHOST POKEMON home](https://themezer.net/switch/themes/ghost-pokemon-home-EAD7) · EAD7 | Upper-right two-row cover grid with selected-cover motion toward the lower-left. Idle cursor rotation and animated radius now supported. The archive defines ten usable game slots; the reference displays nine games, while the 42-game demo fills all ten. This count difference is host data, not an extra invented pane. |
| [Grand Theft Auto VI - Home 1](https://themezer.net/switch/themes/grand-theft-auto-vi-home-1-10A0A) · 10A0A | Single enlarged cover above a title capsule on the left, with wide custom bottom applets and footer. Positions, wallpaper and colored button backings compared; native online-service state, host art and account count differ. |

The Ghost Pokémon reference contains nine game covers; its source defines ten visible slots. The 42-game demo fills the tenth slot. Host game art, profile count, live clock/battery values and original substitute glyph/font shapes also differ from references. Those data differences are recorded separately from renderer defects.

Reproduce with the survey tools using --out=work/themezer-distinct-search-2026-12-20 and --batch=themezer-distinct-2026-12-20, then validate with --manifest=work/themezer-distinct-search-2026-12-20/manifest.json --out=preview/themezer-distinct-search-2026-12-20 --dedupe-from=preview/switch-coverflow-inventory/inventory.json. Third-party archives/screenshots and generated preview bundles remain local artifacts.
