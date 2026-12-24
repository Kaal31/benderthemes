# Console importer visual audit

Current pass: 20 December 2026, recorded on local `experimental`.

## Coverage

The available batch contains 55 real packages: 44 PS3, six Wii U and five
Nintendo 3DS/2DS themes. Every package was decoded, rendered in the browser,
and visually compared with its published or supplied theme preview. Browser
checks found no uncaught page errors or broken visible images in this batch.
This is **55 packages, not 100 verified unique arrangements**. Additional
downloads are deferred; wallpaper variations alone must not count as distinct
arrangements.

The local comparison gallery is served at
`http://127.0.0.1:8829/out/importer-100/index.html` while the preview server runs.
Generated packages, decoded resources and captures remain outside release
assets. Screenshots use Steam games instead of console software and can show
different moments of authored animations.

## Reproduced gaps fixed

- Wii U Windows XP: follow indexed picture/parts material bindings to find
  renamed dock textures and its layout wallpaper. Preserve a layout wallpaper
  when the model underneath is intentionally black.
- Wii U launcher frames: honor changed visibility, opacity and frame colors,
  including replacement mask/specular maps that clear the native rim.
  Leave unchanged stock framing alone. Homebrew Channel, Vaporwave and Wii Menu
  exercise different combinations of these edits.
- Wii U wallpaper animation: retain the authored diffuse texture steps and
  timings rather than treating an animated model texture as a still picture.
- Wii U cursor: base/held art, glow, scaling and input-mode cleanup.
- Wii U audio: resolve supported grouped archive references and single-sample
  sequences, preserving diagnostics for unsupported compound sequences.
- PS3 pointer assets/hotspots and imported notification glyphs.
- PS3 script output: ordinary `print`/`write` messages no longer appear as
  importer failures; actual interpreter errors remain reported.
- 3DS file borders: mirror the supplied half-frame texture and crop its gutter,
  preserving large and small variants, toolbar and back-button colors.

## Investigated without changing authored content

Yoko Littner Animated includes almost blank pink frames in its original
84-frame animation. The rendered pale frame agrees with the decoded source
frame; the opening frame also matches the published preview. This is not an
import failure. Slideshow themes likewise need comparisons across multiple
slides rather than assuming one thumbnail represents every frame.

## Verification

- `python -m unittest discover -s tests -p 'test_wiiu*.py'`
- `python -m unittest discover -s tests -p 'test_ps3*.py'`
- `python -m unittest discover -s tests -p 'test_n3ds*.py'`
- `node tests/verify-imported-console-pointers.mjs`
- `node tests/verify-n3ds-file-frame.mjs`
- `node tests/verify-ps3-script-output.mjs`
- `node tests/verify-ps3-resource-lifecycle.mjs`
- `npx tsc --noEmit`

## Remaining limits

Full firmware screen geometry, arbitrary console shaders and compound Wii U
audio sequence synthesis are not emulated. In particular, the Fountain of
Dreams package still has compound cues/music that cannot be rendered faithfully;
supported navigation cues and wallpaper animation work. This pass does not
establish Steam Deck hardware performance or complete support for every theme.
