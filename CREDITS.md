# ThemeHub credits and sources

[Theme gallery](README.md#gallery) · [Theme references](#theme-art-and-references) · [Audio](#sound-packs-and-music) · [Fonts](#fonts) · [Code](#code-and-dependencies) · [Download sources](#download-sources) · [Notices](#notices)

## Theme creators

**Stefana** · [u/Sad_Engineering_5648 on Reddit](https://www.reddit.com/user/Sad_Engineering_5648/) · Original creator of **CyberpunkOS**.

Thank you to the artists, developers, sound designers and collectors whose work appears in ThemeHub. When a catalogue provides the creator’s name, ThemeHub shows it in the theme details. A mirror or collection maintainer may be a different person.

## Project origins

- [Deck Home Themes](third-party/Original-Deck-Home-Themes-BSD.txt) is the original plugin. Its BSD 3-Clause notice is preserved.
- [justinca92’s SpinDeck](https://github.com/justinca92/spindeck) inspired the project and informed the [wheel controller input](docs/SILVER-WHEEL.md).
- ThemeHub adapted its numbered-release updater from SLSDeck.
- [otisabiburada’s Finally Achievement Plugin](https://github.com/otisabiburada/finally-achievement-plugin) inspired the themed achievement popups. ThemeHub defers to Finally when it is detected.

## Theme art and references

| Theme or feature | Work and contributors |
| --- | --- |
| Paper Home | Shikhar’s papercraft tools for procedural paper surfaces and synthesized paper sounds. [MIT notice](third-party/papercraft-LICENSE.txt) |
| Retrovision | Aka / Ichiaka’s CRTFilter.js and SasoriZero’s ps2_legacyshader informed the rendering effects. The room draws inspiration from [spelunkr.tv](https://spelunkr.tv/). [Detailed credits and audio sources](src/themes/retrovision/CREDITS.md) |
| Santa Express | [mkalygin’s snowflakes](https://github.com/mkalygin/snowflakes) with adapted motion, rendering and lifecycle controls. [Source notes](themes/santa-express/vendor/SOURCE.md) and [MIT notice](themes/santa-express/vendor/snowflakes-LICENSE.txt) |
| Old Big Picture and Old Beta Big Picture | Valve’s Steam interfaces, artwork and sounds. [SteamTracking](https://github.com/SteamDatabase/SteamTracking) provided a reference for Steam’s focus and controller behavior. |
| Original Xbox | [MrMilenko’s Theseus](https://github.com/MrMilenko/Theseus) for dashboard design, orb art and textures. [Asset notes](third-party/Theseus-ASSETS.txt), [GPL-3.0](third-party/Theseus-LICENSE.txt) and [upstream credits](third-party/Theseus-THIRD-PARTY.md) |
| Xbox 360 dashboards | [thedev0ps’ Xbox 360 Dashboard Archive](https://github.com/thedev0ps/Xbox-360-Dashboard-Archive) for Microsoft dashboard resources. Team Blackbolt’s [MC360 2.1](third-party/MC360-ASSETS.txt) for Blades textures and font. [Fabxx’s XBMC360](https://github.com/Fabxx/XBMC360) and [ZivvoZ’s dashx360](https://github.com/ZivvoZ/dashx360) as visual references. [Dashboard recording notes](docs/X360-REFERENCE-LAYOUTS.md) credit Stubbertville and BachiHD. |
| Xbox avatars and cases | [360sona](https://360sona.com/) for compatible personal avatar exports. [diegobergonsi’s Steam case covers](https://github.com/diegobergonsi/steam-case-covers) inspired the reusable Aurora cover frame. |
| PS1 and PS2 | [Saud’s PS2 browser](https://www.imsaud.me/browser) for the PS2 menu and orbiting lights. The lineage-shell projects informed [stock interface research](docs/PS2-STOCK-THEME.md). |
| PSP and PS3 | esseti’s PlayStation 3 XMB icon set from DeviantArt and the supplied PSP reference sheets. [Vector adaptation notes](third-party/XMB-ICONS.txt) and [stock resource research](docs/PLAYSTATION-STOCK-SOURCES.md) |
| Monochrome XMB icons | [Libretro’s RetroArch Assets](https://github.com/libretro/retroarch-assets), monochrome set, resized to 128 px. [CC BY 4.0 attribution](assets/xmb-monochrome/CREDITS.txt) |
| Vita and PSP | [VitauMX’s vita-ui](https://github.com/VitauMX/vita-ui), [hammerill’s LiveArea specifications](https://github.com/hammerill/livearea-specs), [uofw](https://github.com/uofw/uofw) and [pauliquib’s Vlnky](https://github.com/pauliquib/Vlnky) for Vita presentation, PSP research and the PSP wave model layout |
| Wii and Wii U | [giantpune’s Wii System Menu Player](https://github.com/giantpune/wii-system-menu-player) for layout research. [jaames’ Mii assets](https://github.com/jaames/mii-assets) and [ariankordi’s FFL.js](https://github.com/ariankordi/FFL.js) for [Mii resource references](docs/MII-CREATOR.md) |
| WiiFlow | WiiFlow developers, skin authors and contributors to [WiiFlow Mod6](https://github.com/iamerror80/WiiFlow_Mod6) and [WiiFlow Kids](https://github.com/gmaxpwnage/WiiFlow-Kids). [Coverflow test sources](docs/wiiflow-coverflow-audit.md) |
| Switch and Nintendo 3DS | [exelix11’s SwitchThemeInjector](https://github.com/exelix11/SwitchThemeInjector) and [DanTheMan827’s 3DS theme parser](https://github.com/DanTheMan827/node-3ds-theme-parser) for [file format and layout research](docs/THEME-IMPORTER-AUDIT.md) |
| Floating Castle | [Warren Uhrich’s SAO UI](https://warrenuhrich.github.io/SAO-UI/) for animation references |
| iiSU style | The iiSU emulation frontend inspired the independently drawn interface. |
| Cases and reflections | [kmturley’s Cover Forge](https://github.com/kmturley/cover-forge) for sleeves, spines and gloss ([CC0 notes](third-party/CoverForge-NOTES.txt)). [TheRensei’s SteamDeckCSSThemes](https://github.com/TheRensei/SteamDeckCSSThemes) for reflections ([MIT notice](third-party/TheRensei-MIT.txt)). |
| On-screen keyboard | Steam’s keyboard and the [console keyboard references](docs/KEYBOARD-REFERENCES.md) used for the themed key surfaces |
| Video backgrounds | [seatann-dev’s decky-wall](https://github.com/seatann-dev/decky-wall) for video wallpaper ideas |

## Sound packs and music

### DeckThemes packs

These are the 44 [DeckThemes](https://deckthemes.com/) packs in the [audio catalogue](py_modules/deckthemes_audio_catalog.json). Some are optional alternatives. Each link opens the original pack page.

| Credited creator | Packs |
| --- | --- |
| cadecomposer | [windows xp sounds](https://deckthemes.com/packs/view?themeId=aaa89214-749f-4423-a9ca-c4d34886392b) |
| calencyr | [Xbox 360 UI](https://deckthemes.com/packs/view?themeId=a8a38b38-2e81-4cd2-8b43-259a32bfd766) |
| Creeper Of Doom#5959 | [Wii U SFX](https://deckthemes.com/packs/view?themeId=9b4152ca-d5dc-41fc-94ec-6c5a1d2812f1), [Wii U - Home Menu (TV)](https://deckthemes.com/packs/view?themeId=a0bb3841-c697-4ffa-8496-9a356118e252), [Nintendo 3DS Home Menu](https://deckthemes.com/packs/view?themeId=4063c9d1-88df-431e-8767-f21f1070515f) |
| Defalt303 | [Steam Big Picture Ambience](https://deckthemes.com/packs/view?themeId=e5875375-c3c0-4ab2-a1d0-5f58f6b5b000) |
| DreamerSouls | [iisu SFX](https://deckthemes.com/packs/view?themeId=db4bf996-bf29-47fb-892d-52e2fe87637d) |
| EMERALD0874 | [Switch](https://deckthemes.com/packs/view?themeId=28c07fe6-6ead-44b1-8c31-2372cfffcb60) |
| Gecked#0108 | [Minecraft Console Legacy](https://deckthemes.com/packs/view?themeId=edee1e8d-2c9d-4d3e-a8cd-b6e884785288) |
| Haxorzz | [Wii U Settings](https://deckthemes.com/packs/view?themeId=e2b1f1bf-a2c7-4b43-8ea2-f11cfc8bc640), [Wii U Main Menu](https://deckthemes.com/packs/view?themeId=c247606a-d3ea-4710-9b67-2675fd519ce6), [Wii U Friends theme](https://deckthemes.com/packs/view?themeId=836687e6-943b-4af5-9ad8-02f9b9fed6a6), [Wii U Download Management](https://deckthemes.com/packs/view?themeId=54932345-213f-4e35-9e60-88e4d5694154) |
| Helljumper | [Nintendo 3DS UI](https://deckthemes.com/packs/view?themeId=a3fddc99-d74a-413a-adc5-3f9d81b4be73), [Xbox 360 NXE Dash UI](https://deckthemes.com/packs/view?themeId=1dca56a8-bb7c-4182-9b64-f83a8b568f15), [Xbox 360 Blades Dash UI](https://deckthemes.com/packs/view?themeId=06e79321-cc1f-42ac-a6ab-e2a800b0456c), [Nintendo DSi UI Sounds](https://deckthemes.com/packs/view?themeId=61867c03-9f24-4c1c-a482-28a6f1841d04) |
| IvanGamer004 | [Wii Sports SFX Pack](https://deckthemes.com/packs/view?themeId=fb1780d7-12af-493d-a36d-28700870528a) |
| Junomede | [PS2 System Sounds](https://deckthemes.com/packs/view?themeId=e530e13b-aca0-42b4-8946-7d54accf17fa) |
| kobacat | [PlayStation 5 Home Menu](https://deckthemes.com/packs/view?themeId=8519fe47-d26d-4990-8d9f-4d2c51487718), [PlayStation 4 Home Menu](https://deckthemes.com/packs/view?themeId=ff13ca01-5b3a-4630-aafe-ac11524b3489) |
| kordanot | [Nintendo 3DS Home Menu (No intro)](https://deckthemes.com/packs/view?themeId=9eb68e00-d0ed-4ed2-935b-e6992e588192) |
| MadmanEpic | [XMB](https://deckthemes.com/packs/view?themeId=7c6ccf59-105a-4253-bba7-79076549a979) |
| Midnight | [PS4](https://deckthemes.com/packs/view?themeId=3228beea-7c1d-4c1c-9906-5da170b49443) |
| MrFlappi | [Big Picture Mode](https://deckthemes.com/packs/view?themeId=cadb90ee-b772-493c-8d7d-72443029960a) |
| noltails6 | [Windows 7 Default Sounds](https://deckthemes.com/packs/view?themeId=4f23d4af-256b-4b4e-8bc9-3d3c7c8acbd6) |
| Ollum | [Original Xbox Sound Pack](https://deckthemes.com/packs/view?themeId=ac9179c2-f0b0-4ee5-b5a1-d6b569a94fe6), [Original Xbox Music Pack](https://deckthemes.com/packs/view?themeId=cc6114e1-119d-4779-bf7b-224c5f97652f) |
| OT-Archmage | [Wii Menu Sounds](https://deckthemes.com/packs/view?themeId=10494ed2-1526-4b69-b5b4-67c2f743fccb), [Wii Menu Music](https://deckthemes.com/packs/view?themeId=f3d6b5e1-55e5-43ab-90f8-51e8a622763a) |
| plumber-craic | [PS3 Menu Music](https://deckthemes.com/packs/view?themeId=2b132959-5f9d-458c-bb4f-acd6ab4dcc1a) |
| samiscool51 | [Nintendo GameCube Menu Music](https://deckthemes.com/packs/view?themeId=e2f01d10-042d-4b8b-af01-f11b044c72cb) |
| SGL-Galaxy | [PSP Sounds](https://deckthemes.com/packs/view?themeId=72cb45a8-bf25-40c3-8eb3-959a5e7308e7) |
| sks2002 | [Windows Media Center Vista W7 Sounds](https://deckthemes.com/packs/view?themeId=38e737c7-4024-4f37-ad32-487600d7a7ac) |
| squabbled | [Xbox 360 Blades](https://deckthemes.com/packs/view?themeId=c88e382d-a2cc-4f38-b963-403c0fac4b47) |
| Star | [Switch 2 Sounds](https://deckthemes.com/packs/view?themeId=12b04b34-00c1-4600-8e71-eb0a77f47962) |
| Starlogical | [PSVita Menu](https://deckthemes.com/packs/view?themeId=3ac02fe0-0b1a-4653-83a1-fd1a8668210a) |
| superfluid-cs | [PS2 Ambience](https://deckthemes.com/packs/view?themeId=5fd67a22-fba5-450b-ba61-0882368ed6e6) |
| that_green_neko | [PS5_Plus](https://deckthemes.com/packs/view?themeId=a1310bea-1e0a-4013-88bc-b649246b9fda) |
| theamanproject | [PS5_Sounds](https://deckthemes.com/packs/view?themeId=c9e78ffc-c400-403f-b438-b72fe04b9b5a) |
| trollfacegaming420 | [PsVita SFX](https://deckthemes.com/packs/view?themeId=9dab732c-e05c-4f4b-a6b4-c648a8c144d3) |
| VortexisTV | [Nintendo GameCube Menu SFX](https://deckthemes.com/packs/view?themeId=cdc948e9-399c-4179-94ff-0f72f9d89fed) |
| Who!#6464 | [Sword Art Online Sound FX](https://deckthemes.com/packs/view?themeId=ac198925-37e4-4f1f-bf20-838be9f9f2af) |
| woohoowi | [Xbox 360 Metro UI Sounds](https://deckthemes.com/packs/view?themeId=c053c9d5-5b2d-45ba-a392-d87a9256593a) |

### Additional music and effects

| Pack or recording | Credit |
| --- | --- |
| Theseus Xbox Dashboard sounds | Team UIX (Theseus) |
| Xbox 360 dashboard sounds | Microsoft (extracted) |
| MC360 Blades sounds | Team Blackbolt |
| Classic Battlefront Menu SFX (Galactic Republic) | [EldeBH / Florisvdwetering](https://www.nexusmods.com/starwarsbattlefront22017/mods/2673?tab=description) · Palpatine Suite supplied by Jorah the Andal |
| Sweden — C418 (Block Worlds) | (https://www.youtube.com/watch?v=aBkTkxKDduc) |
| Crossing Fields, instrumental remix — Half Ghoul Music (Floating Castle) | (https://www.youtube.com/watch?v=jilKPK6rAyg) |
| No Man’s Dawn, instrumental — Mayu Maeshima (Nazarick) | (https://www.youtube.com/watch?v=UC7pZIZPVkc) |
| Girei, Pain’s Theme Song — Action X Now (Six Paths) | (https://www.youtube.com/watch?v=PCfiqY05BpA) |

Sony, Microsoft, Nintendo and the other rights holders retain their respective sounds.

- Retrovision’s VHS effects use recordings by **Pierre Sibanarco**, **Nicholas Judy** and **j1987**. [Individual CC0 recordings and edits](src/themes/retrovision/CREDITS.md#vhs-sound-effects)
- Alien Dial has an [original synthesized sound pack](bundle/sounds/DHT%20Alien%20Dial/pack.json) and edited cues from a supplied recording. [Cue timings and processing](bundle/dial/SOURCES.txt)
- The Onyx preview pack lists [Soundsnap iPod recordings](defaults/sounds/DHT%20Onyx%20iPod/SOURCES.json). Its source notice specifies personal preview use and requires licensed downloads for public distribution.
- Big Picture startup videos on Steam Deck Repo include [Steam Big Picture Mode Intro (2012-2022) by Mafiastunters](https://steamdeckrepo.com/post/nLjBY/steam_big_picture_mode_intro_2012_2022) and [Classic Steam Big Picture/Tenfoot Intro (HD) by Commenter](https://steamdeckrepo.com/post/EkyGP/classic_steam_big_picturetenfoot_intro_hd).
- The [Steam Deck Repo intro catalogue](py_modules/intro-video-catalog.json) identifies the original posts for [PSP by quantum.](https://steamdeckrepo.com/post/ErbLO/psp_style_fade_to_black), [PS5 by 𝖘𝖙𝖊𝖋𝖆𝖓](https://steamdeckrepo.com/post/PDkLD/ps5), [Vita by AAAAAAAAAAAAAAAAAAAAAAAAAAAAAA](https://steamdeckrepo.com/post/ENNRE/vita_boot), [Wii U by rocketmarker](https://steamdeckrepo.com/post/EKz7n/wii_u_startup), [Xbox by Lumecko](https://steamdeckrepo.com/post/nd4LJ/handheld_xbox_original_boot_animation), [Xbox 360 by AlexWooz](https://steamdeckrepo.com/post/ER3bL/xbox_360_boot_original), [Floating Castle by ヘラルドGM](https://steamdeckrepo.com/post/YWW55/sword_art_online_sao_link_start_short_custom_transition).
- The [recorded startup source list](defaults/assets/console-intros/sources.json) credits ChaoticWolf, SenorPoncho92, Patexi, DiegoDj DiToro, Geocax, PlayStationGeneration.it, +ONS- CHANNEL, PlayStation 3 and iiSU with links and clip timings.

## Fonts

| Font | License or source |
| --- | --- |
| [Aurek Fonts](https://github.com/AurekFonts/AurekFonts.github.io) — Aurebesh AF, Aurebesh English (Galactic Republic) | free for personal and commercial use. Rodian under MIT |
| [Cinzel](https://github.com/NDISCOVER/Cinzel) and [Cormorant](https://github.com/CatharsisFonts/Cormorant) (Republic titles and text) | SIL OFL 1.1 |
| Share Tech | SIL OFL 1.1 |
| [The League of Moveable Type — Orbitron](https://github.com/theleagueof/orbitron) | SIL OFL 1.1 |
| [South-Paw — typeface-minecraft](https://github.com/South-Paw/typeface-minecraft) (Block Worlds) | see its repository |
| [Kaceydotme’s Convection Font for Xbox 360](https://github.com/Kaceydotme/Convection-Font-for-Xbox-360) | Optional [Blades and NXE font download](docs/X360-CONVECTION-FONT.md). See the upstream distribution for terms. |

## Code and dependencies

| Project | Role in ThemeHub |
| --- | --- |
| [Decky Loader](https://github.com/SteamDeckHomebrew/decky-loader), [Decky API](https://www.npmjs.com/package/@decky/api), [Decky UI](https://www.npmjs.com/package/@decky/ui) and [Decky Rollup](https://www.npmjs.com/package/@decky/rollup) | Plugin host, Steam UI components, backend calls and packaging |
| [React and React DOM](https://github.com/facebook/react), [TypeScript](https://github.com/microsoft/TypeScript) and [tslib](https://github.com/microsoft/tslib) | Dashboard components, rendering, type checks and runtime helpers |
| [three.js](https://github.com/mrdoob/three.js) | 3D scenes, cases and avatars. The avatar renderer uses a separate Three.js version under the package alias `avatar-three`. [MIT notice](third-party/Three-MIT.txt) |
| [bs-community’s skinview3d](https://github.com/bs-community/skinview3d) and skinview-utils | Block Worlds player model and skin utilities. [Bundled licenses](bundle/notices/) |
| [fatal10110’s texture2ddecoder-wasm](https://github.com/fatal10110/texture2ddecoder-wasm) | Texture decoding. [Version and browser adaptations](third-party/texture2ddecoder/SOURCE.json) and [license](third-party/texture2ddecoder/LICENSE.txt) |
| [SGCSam’s XUIHelper](https://github.com/SGCSam/XUIHelper) | Xbox XUI property schema, GPL-3.0. Phoenix AuroraElements was used to cross-check custom properties. [Schema notice](third-party/xui-schema/NOTICE.md) |
| [Simple Icons](https://github.com/simple-icons/simple-icons) | Steam mark. [CC0 notice](third-party/SimpleIcons-Steam.txt) |
| [vgmstream](https://github.com/vgmstream/vgmstream) | Optional Vita ATRAC9 playback and conversion of supplied Battlefront audio |
| [SteamRE’s DepotDownloader](https://github.com/SteamRE/DepotDownloader) | Optional Linux x64 Workshop downloads for [Wallpaper Engine projects](docs/ANIMATED-WALLPAPERS.md) |
| [Node.js](https://nodejs.org/), [npm](https://www.npmjs.com/), [Rollup](https://rollupjs.org/), [esbuild](https://esbuild.github.io/) and [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped) | Build tools, bundles, preview builds and type declarations |
| [Python](https://www.python.org/), [Pillow](https://python-pillow.org/), [Playwright](https://playwright.dev/), [Chromium](https://www.chromium.org/), [FFmpeg](https://ffmpeg.org/) and [imageio-ffmpeg](https://github.com/imageio/imageio-ffmpeg) | Backend, asset preparation, browser checks and gallery recordings |

See [package.json](package.json) for direct packages and [package-lock.json](package-lock.json) for resolved npm dependencies.

## Download sources

| Collection | Providers and maintainers |
| --- | --- |
| Theme packs and console resources | [Kaal31’s deckthemes-assets](https://github.com/Kaal31/deckthemes-assets) and [the ThemeHub console asset repository on GitFlic](https://gitflic.ru/project/spon4ik67/themehubconsoleassets). See [stock and fallback assets](docs/STOCK-AND-FALLBACK-ASSETS.md) and [Mii resource delivery](docs/NATIVE-MII-GITFLIC.md). |
| PlayStation theme files | [PSPunk](https://www.pspunk.com/psp-themes/), [Shenron0’s PSP Themes](https://github.com/Shenron0/PSP-Themes), [PS3-Themes.com](http://www.ps3-themes.com/), [PS3-Pro’s collection](https://github.com/PS3-Pro/Themes), [Red Squirrel’s PSVita Custom Themes](https://psvt.ovh/) and [SuperPSX](https://www.superpsx.com/ps4-themes/) |
| Nintendo and cross-platform collections | [Themezer](https://themezer.net/), [WiiThemer](https://www.wiithemer.org/), the [GBAtemp WiiFlow thread](https://gbatemp.net/threads/wiiflow-themes.180497/) and [Internet Archive](https://archive.org/) contributors |
| Xbox skins, layouts and covers | [StonedModder’s collection of RealModScene Aurora layouts](https://github.com/StonedModder/Aurora-Coverflow-Layouts), [emphatic’s Xbox 360 cabinet collection](https://emphatic.se/360_themes/), [XboxUnity](https://xboxunity.net/) and [GameTDB](https://www.gametdb.com/). [Cover matching](docs/COVER-WRAP-SOURCES.md) |
| Wallpaper libraries | [Wallhaven](https://wallhaven.cc/), [Wallspace](https://wallspace.app/), [Steam Workshop](https://steamcommunity.com/workshop/) contributors, Wallpaper Engine video projects and [Rainmeter](https://www.rainmeter.net/) skin authors |
| LiveShell community backgrounds | [ZiZc3’s LiveShell](https://github.com/ZiZc3/LiveShell), [Kanfium’s Library catalogue](https://github.com/Kanfium/Library), [ZiZc3’s community collection](https://huggingface.co/datasets/ZiZc3/liveshell-community) and [adiambassador’s wallpaper repository](https://github.com/adiambassador/wallpapers). The integration reads catalogue data and downloads selected media. |
| Game and service data | Valve’s Steam client, library artwork and Steam services. [Preview artwork source](preview/art/SOURCE.txt). Floating Castle’s optional weather uses [ipwho.is](https://ipwho.is/) and [Open-Meteo](https://open-meteo.com/). |
| Plugin Spotlight | [safetzahirovic’s Decky Plugins Explorer](https://safetzahirovic.github.io/decky-plugins-explorer/) and individual plugin maintainers. Spotlight lists the author on the plugin page. |

The [VitaShell collection by Acemad](https://github.com/Acemad/VitaShell-Themes) contains file manager skins. ThemeHub’s Vita importer reads home themes with `theme.xml`.

For exact provider names and supported formats, see the [source catalogue](py_modules/theme_source_catalog.py). Availability and coverage vary by provider.

## Optional plugin integrations

Thanks to the maintainers of [ThemeDeck](https://github.com/BrenticusMaximus/ThemeDeck), [DeckScapes](https://github.com/mrkingjaydee/DeckScapes), [Continue?](https://github.com/Alexsander720/continue), Guided, ProtonDB Badges, AudioLoader, CSS Loader, SteamGridDB, HowLongToBeat, Achievement Customizer and Finally Achievement Plugin. ThemeHub detects these separately installed plugins. [Integration list and behavior](src/pluginIntegrationSettings.ts)

## Notices

Third-party notices live in [third-party](third-party/), [bundle/notices](bundle/notices/) and the resource folders. The upstream notices and license terms apply to their respective materials. This repository does not specify a project-wide license.

The Nazarick category wallpapers were generated from a supplied visual reference. Overlord characters and settings belong to their rights holders. Game covers in the previews belong to the respective publishers. ThemeHub is an independent fan project with no affiliation with or endorsement by Valve, Sony, Microsoft, Nintendo or other featured rights holders.
