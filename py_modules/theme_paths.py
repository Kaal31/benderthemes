"""Adopt Decky's previous per-folder storage before any ThemeHub services start."""
import os
from pathlib import Path


def migrate_plugin_storage(decky):
    home = Path(decky.DECKY_HOME)
    for kind, key in (("settings", "DECKY_PLUGIN_SETTINGS_DIR"), ("data", "DECKY_PLUGIN_RUNTIME_DIR")):
        target = Path(getattr(decky, key))
        if target != home / kind / "ThemeHub":
            continue
        previous = target.with_name("DeckHomeThemes")
        can_adopt = False
        try:
            if target.parent.is_symlink() or target.is_symlink() or previous.is_symlink():
                continue
            if not previous.is_dir() or not any(previous.iterdir()):
                continue
            # Decky creates the destination before loading main.py. Never merge
            # two existing libraries or overwrite an independently configured install.
            if target.exists() and any(target.iterdir()):
                decky.logger.warning(f"Keeping both {kind} folders. Using existing ThemeHub files.")
                continue
            can_adopt = True
            # A same-parent rename keeps multi-GB packs in place. POSIX can
            # atomically replace an empty directory. Windows tests need it absent.
            if os.name == "nt" and target.exists():
                target.rmdir()
            previous.rename(target)
            decky.logger.info(f"Adopted DeckHomeThemes {kind} for ThemeHub")
        except OSError as error:
            decky.logger.warning(f"Could not migrate {kind} to ThemeHub: {error}")
            # A read-only parent can prevent renaming a writable plugin folder.
            # Keep using the previous folder until a later launch can move it.
            if can_adopt and isinstance(error, PermissionError):
                setattr(decky, key, str(previous))
