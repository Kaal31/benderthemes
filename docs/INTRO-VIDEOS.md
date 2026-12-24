# Startup videos

Open a theme's settings → Look options → Startup video for this skin.

Normal use requires no manual import. `py_modules/intro-video-catalog.json` preassigns matching Steam Deck Repo posts to existing themes. Theme preparation downloads these directly from Steam Deck Repo's CDN within the Hub's existing download-button progress. They are cached locally with title, author and source credits and reused offline. No intro store category or ThemeHub-hosted copy is involved. First-open playback also attempts preparation for installations predating this feature. If the source is unavailable, existing local/generated startup fallbacks keep the theme usable.

- Optionally override the assigned default: import a WebM, MP4 or M4V file from Downloads, or paste a boot-video post URL from Steam Deck Repo.
- An import is copied into ThemeHub's local intro library, then assigned to the current look and its specific imported skin file. Switching to another skin does not inherit that assignment.
- Pick another library video to change the assignment, or choose **Theme / skin default** to remove the override. Assigning an existing library video to a second skin is explicit.
- The existing **Startup intro** switch disables automatic intros. The global startup-screen override retains priority when selected.
- Theme packages may declare `"slots": {"bootVideo": "intro.webm"}` in `theme.json`. This plays only while that package supplies the active boot-video slot. Console skin formats that contain no boot video do not acquire one automatically. PSP theme-file boot sequences keep their existing support.

Steam Deck Repo imports retain the post link, title and author. Videos are stored locally, so subsequent playback does not depend on the website. Imports are limited to 64 MB. WebM is recommended for Steam CEF compatibility; MP4 support depends on the client codec build.

Bundled console intros prefer VP9/Opus WebM, with MP4 as a second encoding. Regenerate WebM companions with `python tools/encode_console_intros.py` (FFmpeg required, or `imageio-ffmpeg` on the development machine). These are encodings of the existing credited clips, not new source videos.

The player retries blocked autoplay muted, detects missing frames and stalled playback, logs failures to Decky's frontend log, and tries an alternative encoding where one exists. Bundled clips fall back to a drawn startup only after loading/playback fails. A failed imported intro closes so it cannot block the theme. Videos can be skipped and have a two-minute safety limit.
