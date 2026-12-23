# ThemeHub preview gallery

[Browse all previews](../../README.md#gallery) · [Credits and sources](../../CREDITS.md) · [File manifest](manifest.json)

The README has **40 dashboard recordings across 36 themes**, plus a [music player demonstration](music.gif). These looping GIFs use sample Steam data at a 16:10 aspect ratio. The captures show navigation and ambient movement in the browser preview. They do not measure performance on a Steam Deck.

| Set | What it covers |
| --- | --- |
| 39 gallery recordings | 35 theme IDs in the external Hub gallery. Xbox 360 has four recordings for one layout ID. Wii U has a grid and a Plaza recording. |
| 1 bundled dashboard | [Paper Home](../../defaults/hub-previews/paper-home.gif) ships with its own 400 × 250 preview. The README links directly to it. |
| 1 feature demo | The shared music player in the PS5 style, with repeat and shuffle. |

The manifest’s `recordings` and counts describe the external gallery theme set used by the Hub coverage check. `supplementalPreviews` describes the two additional files above. File paths are relative to this folder. The checksums identify the files displayed in the README. Refreshing the README does not publish a new Hub archive.

Most recordings date from 16 November 2026. The Feisar Home fly-by with optional ship models and Retrovision storm were captured on 3 December. The 23 December update shows the Wii service channels, GameAmp cover navigation, the NXE Friends card and the shared music player. The dashboard gallery excludes imported skins and community submissions.

## Re-record

Requires the project Node dependencies, Playwright Chromium, Python with Pillow and imageio-ffmpeg, and the local theme asset packs used by the preview builder.

```powershell
$env:SKIP_THEME_PACK_BUILD='1'
$env:PREVIEW_OUTPUT='preview/gallery-capture-runtime.html'
node preview/build.mjs
node tools/capture_theme_previews.mjs --gallery-only
python tools/make_theme_gifs.py
```

Set `PREVIEW_THEMES` to a comma-separated list of IDs to retry selected captures. `python tools/make_theme_gifs.py <id> ...` re-encodes selected themes. Select the theme IDs in the manifest to cover the full gallery, including the additional Xbox 360 variants and Wii U Plaza. Generated frames and Hub posters/GIFs live under ignored `out/theme-previews/`. Review the first, middle and last frames for startup screens and missing artwork. Copy approved GIFs here and update the dimensions, duration, frame count, byte size and SHA-256 in `manifest.json`.
