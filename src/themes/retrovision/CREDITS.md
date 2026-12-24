# Credits

Retrovision is made of its own code; these are the projects, sites and ideas it draws on.

## Code and libraries

- **three.js** (MIT, © 2010–2024 three.js authors) — the 3D renderer, bundled. Licence: `third-party/three-LICENSE.txt`.
  Also its `RoundedBoxGeometry` (examples/jsm).

## Looks this theme is modelled on

- **CRTFilter.js** by Aka (Ichiaka) — https://github.com/Ichiaka/CRTFilter (MIT, © 2025 Aka).
  The library itself is not used: four of its effects were re-implemented in Retrovision's own TV shader
  (`src/scene/room.ts`): phosphor bloom, the shadow-mask dot pattern, a touch of desaturation, and the rolling
  signal-loss band (here only while a tape plays).
- **ps2_legacyshader** by SasoriZero — https://github.com/SasoriZero/ps2_legacyshader (MIT, © 2020 SasoriZero).
  A Unity shader; none of its code is used. Retrovision's "PS2 look" (`src/scene/ps2.ts`) follows its idea: vertices
  snapped to a coarse screen grid (it uses 160 × 120), together with a 448-line frame and 15-bit dithered colour.

## Content shown in the room

- **spelunkr.tv** — "Cable TV, but weirder": 24/7 channels of forgotten Internet Archive video. The standalone release uses Steam’s browser to show the site. Theme Hub’s built-in room uses its own CRT display.
  Retrovision is not affiliated with spelunkr.tv.
- **Game art** on the tapes, the TV and the posters is your own Steam library's art (and your own screenshots), read
  from Steam on the device; none of it ships with the plugin.
- **The Half-Life 3 tape** is a joke prop. Its cover is drawn in code after a fan-made "Half-Life 3" cover design;
  Half-Life and the lambda logo are trademarks of Valve Corporation. Not affiliated with or endorsed by Valve.

Everything else in the room (walls, furniture, posters' frames, the TV/VCR, the city outside, the tape sleeves) is
painted procedurally in this plugin's code.

## VHS sound effects

Case handling and VCR mechanics are edited from Pierre Sibanarco’s CC0 Museum of Lost Sounds recordings.
[VHS player](https://bigsoundbank.com/vhs-player-s2688.html),
[VHS case opening](https://bigsoundbank.com/vcr-vhs-tape-s2689.html),
[cassette insertion](https://bigsoundbank.com/vcr-cassette-insertion-s2690.html),
[cassette ejection](https://bigsoundbank.com/vcr-cassette-output-s2694.html).

The clamshell lid snap is from [Nicholas Judy's CC0 clamshell recording](https://freesound.org/people/designerschoice/sounds/807647/).
Tape pickup uses a trimmed excerpt of [slide.wav by j1987 (CC0)](https://freesound.org/people/j1987/sounds/79389/).
