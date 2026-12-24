import asyncio
from pathlib import Path
import sys
import unittest
from unittest.mock import AsyncMock, MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "py_modules"))
import retrovision_volume as meter


class OutputVolumeTests(unittest.IsolatedAsyncioTestCase):
    def test_formats(self):
        self.assertEqual(meter._parse("Volume: 0.30\n"), 30)
        self.assertEqual(meter._parse("Volume: 0.50 [MUTED]"), 0)
        self.assertEqual(meter._parse("Mute: yes"), 0)
        self.assertEqual(meter._parse("Volume: front-left: 19661 / 30% / -31 dB, front-right: 0 / 0%"), 30)
        self.assertEqual(meter._parse("Volume: 1.35"), 100)
        self.assertIsNone(meter._parse("No default sink"))

    async def test_default_sink(self):
        with patch.object(meter, "_query", new=AsyncMock(side_effect=["", "Mute: no", "front-left: 99 / 45% / -12 dB"])) as query:
            self.assertEqual(await meter._read({}, "wpctl", "pactl"), 45)
            self.assertEqual(query.await_args.args[2:], ("get-sink-volume", "@DEFAULT_SINK@"))

    async def test_output_event_only_and_cleanup(self):
        proc = MagicMock(returncode=None)
        proc.stdout.readline = AsyncMock(side_effect=[b"Event 'change' on source #5", b"Event 'change' on sink #2"])
        proc.wait = AsyncMock()
        with patch.object(sys, "platform", "linux"), patch.object(meter.os, "getuid", return_value=1000, create=True), \
                patch.object(meter.shutil, "which", return_value="pactl"), \
                patch.object(meter, "_process", new=AsyncMock(return_value=proc)), \
                patch.object(meter, "_read", new=AsyncMock(side_effect=[21, 30])):
            self.assertEqual(await meter.output_volume(21), 30)
            self.assertEqual(proc.stdout.readline.await_count, 2)
            proc.kill.assert_called_once()
            proc.wait.assert_awaited_once()
