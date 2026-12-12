# Unified settings

Quick Access has four top-level toggles: Themed home screen, Themed Quick Access, Themed store, and Disable screensavers for all themes. Update checks, update notices and the update action stay visible. A single Settings entry replaces separate Theme settings, Global settings and Audio roots. Advanced settings is off by default and reveals detected supported plugins, downloads/resource management, troubleshooting and the release channel. The install-version picker has been removed; channel changes install the latest available release for that channel.

Settings groups controls into Screen and layout, Games and covers, Sound and music, Startup, and Plugin behavior. Theme-specific controls move into the relevant group instead of a separate Unique settings category. Imported files, restore defaults and uninstall sit directly at the bottom of Settings, visually separated from the regular categories. Restore and uninstall retain confirmation prompts. The automatic-saving note is beneath the customization toggle. Save, rename and delete preset actions are removed from the menus; settings continue to save automatically. Existing saved presets remain selectable for compatibility.

## Shared settings and customization

Customize shared settings for this theme is off for new themes. Shared controls then edit the global defaults. Enabling the switch snapshots the current effective shared values for that exact look (including separate Xbox dashboard eras, imported theme files and registered data themes). Changes then affect only that look. Disabling the switch restores global defaults without deleting the separate copy. Re-enabling restores that copy.

The persisted themeSharedSettings record stores enabled and values by look ID plus the selected imported file when applicable. Existing themeOptions overrides remain effective until the user explicitly changes scope; this avoids silently discarding previous customization on upgrade. Theme-only controls such as artwork sources, layout options and imported files keep their existing separate storage. Plugin behavior (including Hub style, profile and theme rotation) always remains global. Preset changes no longer restore Hub style.

Music shuffle, repeat and crossfade use the same scope as other shared sound settings. Restore this theme clears its customization copy, while preserving the global settings and other looks’ copies.

## Validation

Run node preview/build-qam.mjs, then node tests/verify-quick-access-settings.mjs (the unified-settings regression suite). It checks scope isolation, disabled and re-enabled copies, serialized reload, reset, legacy overrides, Xbox era isolation, music playback, global Hub style, advanced controls, updates, resource management and focused label contrast. Tests capture screenshots and a WebM in out/unified-settings. Dashboard navigation, screensaver, NXE capsule, localization, supported-plugin and native Quick Access tests cover the surrounding flows.
