# Validated input repairs and further layout search — 2026-12-20

The outstanding Cartopeia-v2 and OEM Banned Vertical 15D30 diagnostics are resolved by narrowly validated shared input repairs. Both now have zero unsupported entries. Browser tests verify actual shop visibility changes and an actually hidden news tooltip, rather than merely changing diagnostic classification. Original archives remain byte-for-byte unchanged.

## Input repair contract

Cartopeia contains FLVI tracks with material Target=1, AnimationTarget=16 and strictly boolean keys. FLVI denotes pane visibility, whose documented property is 0. When the named resource has a matching pane/material pair and every track is of this exact boolean form, the importer normalizes to pane Target=0, visibility property 0, step interpolation. This is recovery of malformed input based on its semantics, **not a claim that Nintendo's renderer interprets the original invalid instruction this way**. Nonboolean data, additional samplers, unknown destinations and mixed tag forms remain diagnostic failures.

OEM Banned Vertical names `RdtBtnNoti.bflyt`; the supported news resource is `RdtBtnNtf.bflyt`. Recovery is limited to pane-only edits whose destination panes exist in the known news resource. Material/group edits and unknown panes are not guessed. Its N_Tip:false edit now reaches the actual news button.

Every repair produces an inputRepairs record containing the source, original target, replacement and reason. These records remain visible in browser checks and conversion JSON. Broad unknown-property warning suppression was not added.

References: [FLVI target documentation](https://layoutdocs.themezer.net/guide/7-animations/paitags-and-targets/); [installer vector deserialization](https://github.com/exelix11/SwitchThemeInjector/blob/master/SwitchThemesNX/source/SwitchThemesCommon/Layouts/LayoutDeserializer.cpp); [installer vector structs](https://github.com/exelix11/SwitchThemeInjector/blob/master/SwitchThemesCommon/Layouts/Patches.hpp).

## Further distinct-layout search

311 deeper Home catalog candidates were discovered, plus selected console reinterpretations. All earlier screened IDs were excluded before preparation. Themezer accepted 24 archive downloads and then returned HTTP 429. Requests stopped at that limit; the remaining candidates have not been imported or tested.

All 24 available candidates were converted/rendered. Three new captured arrangements passed full behavior checks; 21 repeated arrangements were excluded. The inventory is now 51 captured arrangements, so the requested 100-arrangement target remains unfulfilled and is blocked by further archive access. This is not a claim that a static-pose difference proves unique animation or interaction behavior.

[Open new comparisons](http://127.0.0.1:8774/preview/themezer-toward-100-arrangements/index.html).

| Theme | Findings |
|---|---|
| [Fizz Aero](https://themezer.net/switch/themes/fizz-aero-8ECD) · 8ECD | Three rows of four covers in separate glass-like cells, with a vertical left dock. Cover dimensions, spacing and backings compared with the reference. Host profiles, game artwork and live HUD data differ. |
| [Dark Wii Menu - (Home)](https://themezer.net/switch/themes/dark-wii-menu-home-11A38) · 11A38 | Current archive paints five small top-row covers. Its older reference shows a twelve-cover Wii grid. The package explicitly sets Scale:{} on slots 05–11; the public installer zero-initializes omitted vector axes, so these slots are hidden on the native JSON path as well. The importer preserves that command instead of inventing a twelve-cover patch. This is a source/reference mismatch, not a claim of visual parity. |
| [PS5 UI Home Theme v3](https://themezer.net/switch/themes/ps5-ui-home-theme-v3-FD70) · FD70 | Large single selected cover under the Games/Media header, with title below it. Wallpaper, selected-cover geometry and title position compared; user accounts and host-service/substitute symbols differ. |

Dark Wii's reference discrepancy was checked against the public installer, not hand-waved: Vector2 is zero-initialized and omitted Scale axes remain zero. The archive explicitly hides seven cover slots. Replacing those instructions with twelve visible covers would be a separate package repair inferred from a screenshot, not faithful conversion; no such theme-specific override is applied.

Validation covers source preservation, recorded repair metadata, rejection of ambiguous recovery cases, full-corpus unsupported diagnostics, actual active/inactive shop painting, hidden tooltip behavior, TypeScript, and browser navigation/visibility checks. The earlier completed Switch work was committed locally as 3ff782b; subsequent repairs/search results remain uncommitted.

To relieve a full C: drive, only this task's generated `work/themezer-validation` directory was moved to `D:/CodexArtifacts/deckygamescreenplugin/switch-validation-20261220`, with a junction preserving the workspace path. Archives, images and preview links were preserved. The survey writers now publish JSON atomically so a failed disk write cannot truncate the last successful manifest.
