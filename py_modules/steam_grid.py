"""Read Steam's custom cover files for the current account and a known shortcut."""
from pathlib import Path

MAX_BYTES = 8 * 1024 * 1024


def read_cover(home, account, appid, kind):
    if (type(account) is not int or not 0 < account < 2**32
            or type(appid) is not int or not 0 < appid < 2**32
            or kind not in ("portrait", "landscape")):
        return None

    name = f"{appid}p" if kind == "portrait" else str(appid)
    for root in (".local/share/Steam", ".steam/steam"):
        try:
            userdata = (Path(home) / root / "userdata").resolve(strict=True)
            account_dir = userdata / str(account)
            grid = (account_dir / "config" / "grid").resolve(strict=True)
            if not grid.is_relative_to(account_dir):
                continue
            candidates = []
            for extension in (".png", ".jpg", ".jpeg", ".webp", ".gif"):
                path = grid / (name + extension)
                if path.is_symlink() or not path.is_file():
                    continue
                stat = path.stat()
                if 0 < stat.st_size <= MAX_BYTES:
                    candidates.append((stat.st_mtime_ns, path))
            for _, path in sorted(candidates, reverse=True):
                with path.open("rb") as source:
                    data = source.read(MAX_BYTES + 1)
                if len(data) > MAX_BYTES:
                    continue
                if data.startswith(b"\x89PNG\r\n\x1a\n"):
                    return data, "image/png"
                if data.startswith(b"\xff\xd8\xff"):
                    return data, "image/jpeg"
                if data.startswith((b"GIF87a", b"GIF89a")):
                    return data, "image/gif"
                if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
                    return data, "image/webp"
        except OSError:
            continue
    return None
