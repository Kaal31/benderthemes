"""Read the SteamOS user's default output when Steam Audio is unavailable."""
import asyncio
import os
import re
import shutil
import sys


def _parse(text):
    if "MUTED" in text or "Mute: yes" in text:
        return 0
    level = re.search(r"Volume:\s*(\d+(?:\.\d+)?)\s*(?:\[|$)", text)
    if level:
        return min(100, round(float(level.group(1)) * 100))
    channels = re.findall(r"/\s*(\d+)%", text)
    return min(100, max(map(int, channels))) if channels else None


async def _process(env, *args):
    return await asyncio.create_subprocess_exec(
        *args, env=env, stdin=asyncio.subprocess.DEVNULL,
        stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.DEVNULL)


async def _finish(proc):
    if proc.returncode is None:
        try:
            proc.kill()
        except ProcessLookupError:
            pass
    await proc.wait()


async def _query(env, *args):
    proc = await _process(env, *args)
    try:
        data, _ = await asyncio.wait_for(proc.communicate(), 1.5)
        return data.decode("utf-8", "replace") if proc.returncode == 0 else ""
    finally:
        await _finish(proc)


async def _read(env, wpctl, pactl):
    if wpctl:
        value = _parse(await _query(env, wpctl, "get-volume", "@DEFAULT_AUDIO_SINK@"))
        if value is not None:
            return value
    if pactl:
        if _parse(await _query(env, pactl, "get-sink-mute", "@DEFAULT_SINK@")) == 0:
            return 0
        return _parse(await _query(env, pactl, "get-sink-volume", "@DEFAULT_SINK@"))
    return None


async def output_volume(previous):
    if not sys.platform.startswith("linux"):
        return None
    env = dict(os.environ, LC_ALL="C")
    env.setdefault("XDG_RUNTIME_DIR", f"/run/user/{os.getuid()}")
    wpctl, pactl = shutil.which("wpctl"), shutil.which("pactl")
    try:
        if previous is None or not pactl:
            return await _read(env, wpctl, pactl)
        # Subscribe before reading to avoid losing a change between requests.
        # Bound each subscription so leaving Home never leaves a monitor running.
        events = await _process(env, pactl, "subscribe")
        try:
            current = await _read(env, wpctl, pactl)
            if current != previous:
                return current
            deadline = asyncio.get_running_loop().time() + 6
            while True:
                remaining = deadline - asyncio.get_running_loop().time()
                if remaining <= 0:
                    break
                try:
                    line = await asyncio.wait_for(events.stdout.readline(), remaining)
                except asyncio.TimeoutError:
                    break
                if not line or b" on sink " in line or b" on server " in line:
                    await asyncio.sleep(.04)
                    return await _read(env, wpctl, pactl)
            return current
        finally:
            await _finish(events)
    except (OSError, asyncio.TimeoutError):
        return None
