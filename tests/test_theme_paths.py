import logging
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))
from theme_paths import migrate_plugin_storage


class ThemePathsTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.home = Path(temp.name)
        self.settings = self.home / "settings/ThemeHub"
        self.data = self.home / "data/ThemeHub"
        self.decky = SimpleNamespace(DECKY_HOME=temp.name, logger=logging.getLogger("paths"),
                                     DECKY_PLUGIN_SETTINGS_DIR=str(self.settings),
                                     DECKY_PLUGIN_RUNTIME_DIR=str(self.data))
        for folder in (self.settings, self.data):
            folder.mkdir(parents=True)

    def test_upgrade_preserves_preferences_packs_and_wallpapers(self):
        for folder, name in ((self.settings, "settings.json"), (self.settings, "theme-packs/test/installed.json"),
                             (self.data, "wallpapers/test.jpg")):
            old = folder.with_name("DeckHomeThemes") / name
            old.parent.mkdir(parents=True, exist_ok=True)
            old.write_text(name)
        migrate_plugin_storage(self.decky)
        migrate_plugin_storage(self.decky)
        self.assertEqual((self.settings / "settings.json").read_text(), "settings.json")
        self.assertTrue((self.settings / "theme-packs/test/installed.json").is_file())
        self.assertTrue((self.data / "wallpapers/test.jpg").is_file())
        self.assertFalse(self.settings.with_name("DeckHomeThemes").exists())

    def test_existing_install_is_never_overwritten(self):
        old = self.settings.with_name("DeckHomeThemes")
        old.mkdir()
        (old / "settings.json").write_text("previous")
        (self.settings / "settings.json").write_text("current")
        migrate_plugin_storage(self.decky)
        self.assertEqual((self.settings / "settings.json").read_text(), "current")
        self.assertEqual((old / "settings.json").read_text(), "previous")

    def test_rename_permission_error_keeps_old_path_available(self):
        old = self.data.with_name("DeckHomeThemes")
        old.mkdir()
        (old / "file").touch()
        with patch.object(Path, "rename", side_effect=PermissionError()):
            migrate_plugin_storage(self.decky)
        self.assertEqual(Path(self.decky.DECKY_PLUGIN_RUNTIME_DIR), old)
        self.assertTrue((old / "file").exists())

    def test_symlinked_source_is_skipped(self):
        old = self.settings.with_name("DeckHomeThemes")
        try:
            old.symlink_to(self.data, target_is_directory=True)
        except OSError:
            self.skipTest("Directory symlinks unavailable")
        (self.data / "other").touch()
        migrate_plugin_storage(self.decky)
        self.assertTrue(old.is_symlink())
        self.assertFalse((self.settings / "other").exists())
