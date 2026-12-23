# SneakPeek tests

Run the suite from the SneakPeek project directory after building `dist/sneakpeek` on macOS.

```sh
python3 -B -m unittest discover -s tests -v
```

The suite uses Python 3.9 or newer and the local `ffmpeg` and `ffprobe` commands. FFmpeg creates fixtures and checks decoded media. SneakPeek itself runs with an empty `PATH`, a disposable home and a private temporary directory. No network access is needed.

Document tests launch the embedded headless Chromium and LibreOffice renderers. Run them in a session that allows those child processes. To run one module, append `-p test_audio.py` or another test filename to the command above.
