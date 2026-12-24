# Unified settings

Quick Access has four top-level toggles: Themed home screen, Themed Quick Access, Themed store, and Disable screensavers for all themes. Update checks, update notices and the update action stay visible. Settings is an inline category on the main Quick Access page, with customization, subcategories and management controls directly beneath its heading. Opening a subcategory and pressing Back returns to that main page. Advanced settings is off by default and reveals detected supported plugins, downloads/resource management, troubleshooting and the release channel. The install-version picker has been removed; channel changes install the latest available release for that channel.

Settings groups controls into Screen and layout, Games and covers, Sound and music, Startup, and Plugin behavior. Theme-specific controls move into the relevant group instead of a separate Unique settings category. Imported files, restore defaults and uninstall sit directly at the bottom of Settings, visually separated from the regular categories. Restore and uninstall retain confirmation prompts. The automatic-saving note is beneath the customization toggle. Save, rename and delete preset actions are removed from the menus; settings continue to save automatically. Existing saved presets remain selectable for compatibility.

## Shared settings and customization

Customize shared settings for this theme is off for new themes. Shared controls then edit the global defaults. Enabling the switch snapshots the current effective shared values for that exact look (including separate Xbox dashboard eras, imported theme files and registered data themes). Changes then affect only that look. Disabling the switch restores global defaults without deleting the separate copy. Re-enabling restores that copy.

The persisted themeSharedSettings record stores enabled and values by look ID plus the selected imported file when applicable. Existing themeOptions overrides remain effective until the user explicitly changes scope; this avoids silently discarding previous customization on upgrade. Theme-only controls such as artwork sources, layout options and imported files keep their existing separate storage. Plugin behavior (including Hub style, profile and theme rotation) always remains global. Preset changes no longer restore Hub style.

Music shuffle, repeat and crossfade use the same scope as other shared sound settings. Restore this theme clears its customization copy, while preserving the global settings and other looks’ copies.

## Validation

Run node preview/build-qam.mjs, then node tests/verify-quick-access-settings.mjs (the unified-settings regression suite). It checks scope isolation, disabled and re-enabled copies, serialized reload, reset, legacy overrides, Xbox era isolation, music playback, global Hub style, advanced controls, updates, resource management and focused label contrast. Tests capture screenshots and a WebM in out/unified-settings. Dashboard navigation, screensaver, NXE capsule, localization, supported-plugin and native Quick Access tests cover the surrounding flows.

## Connection audit

Run `node tests/verify-settings-connections.mjs` for an inventory of every registered settings tree, all 19 shared controls in both scopes, assigned page overrides, save-call/reload behavior with a persistent browser fixture, XMB trailer controls, resource submenus, channel selection and selected-theme uninstall. The audit writes screenshots, a recording and the traversed menu paths under `out/settings-connection-audit`. Reset keeps Xbox/Vita variants and selected files, resets the selected startup controls, and preserves unrelated themes.

Menu reads do not rescan installed resources; panel initialization and import/rescan actions refresh those lists. Category entry skips disabled scope notes when placing focus. Startup always identifies its controls as theme-specific. Restore also returns that theme's screensaver behavior to Steam defaults while retaining its imported media and labels, other themes' screensavers, and the global screensaver switch.

Changing the active look or imported file returns Quick Access to its Settings root and dismisses themed context menus, so old submenu callbacks cannot edit the previous target. Themed submenu entry prefers a checked enabled row, then the first enabled row. Legacy `themeOptions` values use the same validation as new customization copies.
