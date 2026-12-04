"""Read Continue's existing cached media; never download or modify its files."""
import hashlib
import json
from pathlib import Path


def _json(path):
    try:
        if path.stat().st_size > 4 * 1024 * 1024:
            return {}
        value = json.loads(path.read_text(encoding="utf-8"))
        return value if isinstance(value, dict) else {}
    except (OSError, ValueError, TypeError):
        return {}


def background(runtime_dir, appid):
    if type(appid) is not int or not 0 < appid < 2**32:
        return None
    root = (Path(runtime_dir).parent / "Continue").resolve()
    settings = _json(root / "settings.json")
    modes = settings.get("game_bg") if isinstance(settings.get("game_bg"), dict) else {}
    sources_by_game = settings.get("game_source") if isinstance(settings.get("game_source"), dict) else {}
    mode = modes.get(str(appid), "auto")
    if mode == "steam":
        return None
    source = sources_by_game.get(str(appid))
    # Recording is the focused-game default; a deliberate source/mode wins.
    sources = ["recording", "steam", "youtube"]
    if source in sources:
        sources = [source] + [x for x in sources if x != source]
    if mode == "gameplay": sources = ["recording"]
    if mode == "trailer": sources = [x for x in sources if x != "recording"]
    candidates = [] if mode == "image" else [root / "media" / f"{appid}_{kind}{ext}" for kind in sources for ext in (".mp4", ".webm", ".mov", ".mkv")]
    candidates += [root / "media" / f"{appid}_wall{ext}" for ext in (".jpg", ".jpeg", ".png", ".webp")]
    for candidate in candidates:
        try:
            path = candidate.resolve()
            if not path.is_relative_to(root / "media") or not path.is_file(): continue
            stat = path.stat()
            if stat.st_size <= 0 or stat.st_size > 2 * 1024**3: continue
            video = path.suffix.lower() in (".mp4", ".webm", ".mov", ".mkv")
            # Reject truncated/foreign files before exposing them as media.
            with path.open("rb") as handle: head = handle.read(32)
            valid = (head[:4] == bytes.fromhex("1a45dfa3") or head[4:8] == b"ftyp") if video else (head.startswith(b"\x89PNG\r\n\x1a\n") or head.startswith(b"\xff\xd8\xff") or head[:4] == b"RIFF" and head[8:12] == b"WEBP")
            if not valid: continue
            signature = hashlib.sha256(f"{path}:{stat.st_size}:{stat.st_mtime_ns}".encode()).hexdigest()[:24]
            return {"path": str(path), "signature": signature, "kind": "video" if video else "image", "policy": "always" if settings.get("preset") == "maximum" or settings.get("live_bg") == "always" else "ac", "file": path.name}
        except (OSError, ValueError):
            continue
    return None


def resolve(runtime_dir, appid, signature):
    media = background(runtime_dir, appid)
    return media["path"] if media and media["signature"] == signature else None
