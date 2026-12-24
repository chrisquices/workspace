"""Build the static, offline media libraries once per build configuration."""

import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from dependencies import REQUIREMENTS
from download import download


MACOS_MIN = "26.0"
FFMPEG = "ffmpeg-9.1"
DAV1D = "dav1d-1.5.3"
LAME = "lame-3.100"
WEBP = "libwebp-1.6.0"
PKGCONF = "pkgconf-3.0.11"
ARCHIVES = {
    PKGCONF + ".tar.xz": (
        "https://distfiles.ariadne.space/pkgconf/",
        "d0cd841bc8e55b9da888106c00dc256d05b7d1d8e5a46f4be4eb4c5125bd2dc4"),
    FFMPEG + ".tar.xz": (
        "https://ffmpeg.org/releases/",
        "1a4d394ae63d190a526cd052eb4415c156b5c5e2df37efab41a7de0b8fde2433"),
    DAV1D + ".tar.xz": (
        "https://download.videolan.org/pub/videolan/dav1d/1.5.3/",
        "732010aa5ef461fa93355ed2c6c5fedb48ddc4b74e697eaabe8907eaeb943011"),
    "lame_3.100.orig.tar.gz": (
        "https://deb.debian.org/debian/pool/main/l/lame/",
        "ddfe36cab873794038ae2c1210557ad34857a4b6bdc515785d1da9e175b1da1e"),
    WEBP + ".tar.gz": (
        "https://storage.googleapis.com/downloads.webmproject.org/releases/webp/",
        "e4ab7009bf0629fd11982d4c2aa83964cf244cffba7347ecd39019a9e38c4564"),
}


def unpack(cache, work):
    for name, (base, expected) in ARCHIVES.items():
        path = download(cache, base + name, expected)
        subprocess.run(["tar", "-xf", path, "-C", work], check=True)


def libraries(cache, packages):
    key = hashlib.sha256(Path(__file__).read_bytes() + REQUIREMENTS.read_bytes()).hexdigest()[:16]
    prefix = cache / ("arm64-" + key)
    if (prefix / "notices").is_file():
        return prefix

    cache.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=cache) as directory:
        work = Path(directory)
        unpack(cache, work)
        stage = work / "install"
        jobs = str(min(os.cpu_count() or 4, 8))
        tools = work / "tools"
        env = dict(os.environ, PATH=f"{tools}/bin:{packages}/bin:/usr/bin:/bin:/usr/sbin:/sbin",
                   PYTHONPATH=str(packages), MACOSX_DEPLOYMENT_TARGET=MACOS_MIN, PKG_CONFIG_PATH="",
                   PKG_CONFIG_LIBDIR=str(stage / "lib/pkgconfig"))

        def run(*args, cwd=work):
            subprocess.run(args, cwd=cwd, env=env, check=True)

        run("./configure", f"--prefix={tools}", "--disable-shared", "--enable-static", cwd=work / PKGCONF)
        run("make", "-j" + jobs, "install", cwd=work / PKGCONF)
        (tools / "bin/pkg-config").symlink_to("pkgconf")

        # A release archive has no Git metadata. Use the packaged release number.
        version = work / DAV1D / "include/meson.build"
        version.write_text(version.read_text().split("dav1d_git_dir =")[0]
                           + "rev_target = configure_file(input: 'vcs_version.h.in', output: 'vcs_version.h', "
                             "configuration: {'VCS_TAG': meson.project_version()})\nsubdir('dav1d')\n")
        run("meson", "setup", "av1", DAV1D, "--prefix", stage, "--libdir=lib",
            "--default-library=static", "--buildtype=release", "-Denable_tools=false",
            "-Denable_tests=false", "--wrap-mode=nodownload")
        run("meson", "install", "-C", "av1")
        run("./configure", "--build=aarch64-apple-darwin", "--disable-shared", "--enable-static",
            "--disable-frontend", "--disable-decoder", "--disable-gtktest", "--disable-dependency-tracking",
            cwd=work / LAME)
        run("make", "-j" + jobs, "-C", "libmp3lame", cwd=work / LAME)
        (stage / "include/lame").mkdir()
        shutil.copyfile(work / LAME / "include/lame.h", stage / "include/lame/lame.h")
        shutil.copyfile(work / LAME / "libmp3lame/.libs/libmp3lame.a", stage / "lib/libmp3lame.a")

        run("./configure", "--prefix=/", "--disable-programs", "--disable-doc", "--disable-debug",
            "--disable-version-tracking", "--disable-shared", "--enable-static", "--disable-autodetect",
            "--disable-network", "--disable-protocols", "--disable-devices", "--disable-avdevice",
            "--disable-encoders", "--disable-muxers", "--disable-avfilter", "--disable-demuxers",
            "--enable-libmp3lame", "--enable-encoder=libmp3lame", "--enable-muxer=mp3",
            "--extra-cflags=-I" + str(stage / "include"), "--extra-ldflags=-L" + str(stage / "lib"),
            "--enable-demuxer=mov,matroska,avi,mpegps,mpegts,mpegvideo,asf,flv,ogg,mxf,dv,rm,gxf,"
            "nut,ivf,wtv,rawvideo,h264,hevc,vvc,av1,m4v,vc1,yuv4mpegpipe,"
            "aac,ac3,aiff,amr,ape,au,caf,dsf,dts,eac3,flac,loas,mp3,mpc,mpc8,tak,truehd,tta,w64,wav,wv",
            "--enable-libdav1d", "--enable-zlib", "--enable-bzlib", cwd=work / FFMPEG)
        run("make", "-j" + jobs, "DESTDIR=" + str(stage), "install-libs", "install-headers",
            cwd=work / FFMPEG)

        run("cmake", "-S", WEBP, "-B", "webp", "-DCMAKE_BUILD_TYPE=Release",
            "-DBUILD_SHARED_LIBS=OFF", "-DCMAKE_OSX_DEPLOYMENT_TARGET=" + MACOS_MIN)
        run("cmake", "--build", "webp", "--parallel", jobs, "--target", "libwebpmux", "webp", "sharpyuv")
        for lib in ("libwebpmux.a", "libwebp.a", "libsharpyuv.a"):
            (work / "webp" / lib).replace(stage / "lib" / lib)
        (work / WEBP / "src/webp").replace(stage / "include/webp")
        (stage / "notices").write_bytes(
            f"{FFMPEG} (https://ffmpeg.org/)\n".encode()
            + (work / FFMPEG / "LICENSE.md").read_bytes()
            + (work / FFMPEG / "COPYING.LGPLv2.1").read_bytes()
            + b"\nThis software is based in part on the work of the Independent JPEG Group.\n"
            + (work / DAV1D / "COPYING").read_bytes()
            + f"\n{LAME} MP3 encoder (https://lame.sourceforge.io/)\n".encode()
            + (work / LAME / "README").read_bytes()
            + (work / LAME / "COPYING").read_bytes())
        try:
            stage.rename(prefix)
        except OSError:
            if not (prefix / "notices").is_file():
                raise
    return prefix
