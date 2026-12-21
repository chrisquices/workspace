"""Create tiny local fixtures and decode outputs independently of SneakPeek."""
from dataclasses import dataclass
import struct
import subprocess
import wave
import zlib


RED = (255, 0, 0)
GREEN = (0, 255, 0)
BLUE = (0, 0, 255)
YELLOW = (255, 255, 0)
CYAN = (0, 255, 255)


def ffmpeg(*args, data=b""):
    result = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", *args],
                            input=data, capture_output=True, timeout=30)
    if result.returncode:
        raise AssertionError(result.stderr.decode(errors="replace"))
    return result.stdout


def png(width, height, *stripes):
    """Make a PNG with equal-width vertical RGB or RGBA stripes."""
    def chunk(tag, body):
        return struct.pack(">I", len(body)) + tag + body + struct.pack(">I", zlib.crc32(tag + body))

    assert width % len(stripes) == 0
    color_type = 6 if len(stripes[0]) == 4 else 2
    header = struct.pack(">IIBBBBB", width, height, 8, color_type, 0, 0, 0)
    row = b"\0" + b"".join(bytes(rgb) * (width // len(stripes)) for rgb in stripes)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(row * height))
            + chunk(b"IEND", b""))


def video(path, *, colors=(RED, GREEN, BLUE, YELLOW, CYAN), size=(128, 64), rate=1, filters="null"):
    width, height = size
    pixels = b"".join(bytes(rgb) * (width * height) for rgb in colors)
    ffmpeg("-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{width}x{height}", "-r", str(rate), "-i", "-",
           "-vf", filters, "-c:v", "png", path, data=pixels)
    return path


def wav(path, pcm, *, rate=8000, channels=1):
    with wave.open(str(path), "wb") as audio:
        audio.setparams((channels, 2, rate, 0, "NONE", ""))
        audio.writeframes(pcm)
    return path


@dataclass
class Image:
    size: tuple
    rgba: bytes

    def pixel(self, x, y):
        width, height = self.size
        assert 0 <= x < width and 0 <= y < height
        start = 4 * (width * y + x)
        return tuple(self.rgba[start:start + 4])


def chunks(webp):
    assert webp[:4] == b"RIFF" and webp[8:12] == b"WEBP"
    assert int.from_bytes(webp[4:8], "little") == len(webp) - 8
    offset = 12
    while offset < len(webp):
        tag, length = struct.unpack_from("<4sI", webp, offset)
        offset += 8
        yield tag, webp[offset:offset + length]
        offset += length + (length % 2)
    assert offset == len(webp)


def decode_webp(webp):
    assert all(tag != b"ANIM" for tag, _ in chunks(webp))
    pam = ffmpeg("-i", "-", "-frames:v", "1", "-pix_fmt", "rgba", "-c:v", "pam", "-f", "image2pipe", "-",
                 data=webp)
    header, rgba = pam.split(b"ENDHDR\n", 1)
    fields = dict(line.split() for line in header.splitlines()[1:])
    width, height = int(fields[b"WIDTH"]), int(fields[b"HEIGHT"])
    assert len(rgba) == width * height * 4
    return Image((width, height), rgba)


def animation(path, size):
    """Inspect timing, looping and full-canvas frames, including alpha, in a WebP animation."""
    durations, frames = [], []
    dimensions = b"".join((n - 1).to_bytes(3, "little") for n in size)
    loop = None
    for tag, body in chunks(path.read_bytes()):
        if tag == b"VP8X":
            assert body[0] & 2 and body[4:] == dimensions
        elif tag == b"ANIM":
            loop = int.from_bytes(body[4:6], "little")
        elif tag == b"ANMF":
            assert body[:12] == bytes(6) + dimensions
            durations.append(int.from_bytes(body[12:15], "little"))
            # Older FFmpeg versions only decode still WebP. Wrap each frame in
            # its own RIFF header and signal transparency for ALPH chunks.
            payload = body[16:]
            if payload.startswith(b"ALPH"):
                payload = b"VP8X" + struct.pack("<II", 10, 16) + dimensions + payload
            frames.append(decode_webp(b"RIFF" + struct.pack("<I", 4 + len(payload)) + b"WEBP" + payload))
    assert loop == 0 and len(frames) >= 2
    assert all(frame.size == size for frame in frames)
    return durations, frames
