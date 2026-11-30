"""Local intro library. Steam Deck Repo imports retain source/author credits."""
import hashlib
import html
import json
import re
import shutil
import tempfile
import threading
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request
from theme_network import urlopen

MAX_BYTES = 64 * 1024 * 1024
FILE = re.compile(r"^[a-f0-9]{24}\.(?:webm|mp4|m4v)$")
_default_lock = threading.Lock()


def default_catalog():
    return json.loads(Path(__file__).with_name('intro-video-catalog.json').read_text(encoding='utf-8'))


def default_video(root, theme, download=False):
    """Curated source links, fetched once from the creator's host, never our assets repo."""
    spec = default_catalog().get(theme)
    if not spec:
        return None
    with _default_lock:
        for item in entries(root):
            if item.get('source') == spec['source']:
                return item
        return import_video(root, spec['source']) if download else None


def resolve(root, name):
    if not isinstance(name, str) or not FILE.fullmatch(name):
        raise ValueError("Invalid intro file")
    path = Path(root) / name
    if path.is_symlink() or not path.is_file():
        raise ValueError("Intro file is missing. Import it again.")
    return path


def entries(root):
    result = []
    for meta in sorted(Path(root).glob('*.json')):
        try:
            if meta.is_symlink() or meta.stat().st_size > 16384:
                continue
            item = json.loads(meta.read_text(encoding='utf-8'))
            resolve(root, item['file'])
            result.append(item)
        except (OSError, ValueError, KeyError):
            continue
    return result


def _page(source):
    url = urlparse(source)
    if url.scheme != 'https' or url.netloc != 'steamdeckrepo.com' or not re.fullmatch(r'/post/[A-Za-z0-9]+(?:/[a-zA-Z0-9_-]+)?/?', url.path):
        raise ValueError('Paste a Steam Deck Repo post URL (https://steamdeckrepo.com/post/…).')
    with urlopen(Request(source, headers={'User-Agent': 'ThemeHub/1.0'}), timeout=20) as response:
        raw = response.read(2 * 1024 * 1024 + 1)
    if len(raw) > 2 * 1024 * 1024:
        raise ValueError('Intro page is too large')
    page = re.search(r'data-page="([^"]+)"', raw.decode('utf-8'))
    if not page:
        raise ValueError('Steam Deck Repo did not return an intro page. Download the video there and import the local file instead.')
    data = json.loads(html.unescape(page[1]))
    # Inertia's post may be wrapped in a Laravel resource's "data" property.
    post = data.get('props', {}).get('post', {})
    post = post.get('data', post)
    video = post.get('video', '')
    parsed = urlparse(video)
    if post.get('type') != 'boot_video' or parsed.scheme != 'https' or parsed.netloc != 'cdn.steamdeckrepo.com' or not parsed.path.startswith('/videos/') or Path(parsed.path).suffix.lower() not in ('.webm', '.mp4'):
        raise ValueError('This post does not provide a supported boot video')
    author = post.get('user') or post.get('uploader') or {}
    return video, {'name': str(post.get('title') or post.get('name') or 'Steam Deck Repo intro')[:160], 'author': str(author.get('steam_name') or author.get('name', ''))[:120] if isinstance(author, dict) else '', 'source': source}


def import_video(root, source):
    from animated_wallpapers import media_info
    root = Path(root)
    root.mkdir(parents=True, exist_ok=True)
    remote = source.startswith('https://') or source.startswith('http://')
    if remote:
        video, meta = _page(source)
        suffix = Path(urlparse(video).path).suffix.lower()
    else:
        original = Path(source)
        if original.is_symlink() or not original.is_file():
            raise ValueError('Choose a regular video file')
        suffix = original.suffix.lower()
        meta = {'name': original.stem[:160], 'author': '', 'source': ''}
    if suffix not in ('.webm', '.mp4', '.m4v'):
        raise ValueError('Choose a WebM, MP4 or M4V intro video')
    with tempfile.TemporaryDirectory(dir=root) as scratch:
        target = Path(scratch) / ('intro' + suffix)
        if remote:
            with urlopen(Request(video, headers={'User-Agent': 'ThemeHub/1.0'}), timeout=30) as response, target.open('wb') as output:
                if int(response.headers.get('Content-Length', 0)) > MAX_BYTES:
                    raise ValueError('Intro exceeds 64 MB')
                size = 0
                while chunk := response.read(256 * 1024):
                    size += len(chunk)
                    if size > MAX_BYTES:
                        raise ValueError('Intro exceeds 64 MB')
                    output.write(chunk)
        else:
            if original.stat().st_size > MAX_BYTES:
                raise ValueError('Intro exceeds 64 MB')
            with original.open('rb') as src, target.open('wb') as dest:
                shutil.copyfileobj(src, dest, 256 * 1024)
            if target.stat().st_size > MAX_BYTES:
                raise ValueError('Intro exceeds 64 MB')
        media_info(target)
        ident = hashlib.sha256(target.read_bytes()).hexdigest()[:24]
        name = ident + suffix
        meta.update(file=name)
        target.replace(root / name)
        metadata = Path(scratch) / 'metadata.json'
        metadata.write_text(json.dumps(meta, ensure_ascii=False), encoding='utf-8')
        metadata.replace(root / (ident + '.json'))
    return meta
