"""Discover local self-contained GLB models for Feisar Home's optional fly-bys."""
import json
from pathlib import Path
import struct


def _self_contained_model(path):
    try:
        size = path.stat().st_size
        if not 20 < size <= 64 * 1024 * 1024:
            return False
        with path.open("rb") as model:
            magic, version, length, json_size, chunk_type = struct.unpack("<4sIII4s", model.read(20))
            if magic != b"glTF" or version != 2 or size != length or chunk_type != b"JSON":
                return False
            if not 0 < json_size <= min(size - 20, 2 * 1024 * 1024):
                return False
            doc = json.loads(model.read(json_size))
        if not doc.get("meshes"):
            return False
        for entry in (*doc.get("buffers", []), *doc.get("images", [])):
            uri = entry.get("uri")
            if uri is not None and (not isinstance(uri, str) or not uri.startswith("data:")):
                return False
        return True
    except (OSError, ValueError, struct.error, AttributeError, TypeError):
        return False


def discover(folder):
    if not isinstance(folder, str) or not folder:
        return []
    pack = Path(folder)
    if not pack.is_absolute():
        return []
    try:
        pack = pack.resolve(strict=True)
        models = pack / "ships"
        if not models.is_dir() or models.is_symlink():
            models = pack
        files = sorted(path for path in models.iterdir() if path.suffix.lower() == ".glb" and not path.is_symlink())
    except (OSError, ValueError):
        return []
    return [path for path in files[:64] if path.is_file() and _self_contained_model(path)]
