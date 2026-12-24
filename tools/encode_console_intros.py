"""Build portable VP9/Opus companions; retain MP4 as a secondary encoding."""
import argparse
from pathlib import Path
import shutil
import subprocess


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--ffmpeg', default=shutil.which('ffmpeg'))
    args = parser.parse_args()
    if not args.ffmpeg:
        import imageio_ffmpeg
        args.ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    root = Path(__file__).resolve().parents[1] / 'defaults/assets/console-intros'
    for source in sorted(root.glob('*.mp4')):
        target = source.with_suffix('.webm')
        if target.exists() and target.stat().st_mtime >= source.stat().st_mtime:
            continue
        temporary = target.with_name(target.stem + '.tmp.webm')
        try:
            subprocess.run([args.ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(source),
                            '-map', '0:v:0', '-map', '0:a:0?', '-c:v', 'libvpx-vp9', '-crf', '34',
                            '-b:v', '0', '-deadline', 'realtime', '-cpu-used', '6', '-row-mt', '1',
                            '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '96k', str(temporary)], check=True)
            temporary.replace(target)
            print(target.name, target.stat().st_size, flush=True)
        finally:
            temporary.unlink(missing_ok=True)


if __name__ == '__main__':
    main()
