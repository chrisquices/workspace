"""Build stock FFmpeg libraries and the dav1d software AV1 decoder for static linking."""

import os
from pathlib import Path
import shlex
import subprocess
import sys
import tempfile

FFMPEG = "ffmpeg-9.1"
DAV1D = "dav1d-1.5.3"


def prepare_pkgconf(build):
    version = 'pkgconf-2.3.0'
    prefix = build / version
    tool = prefix / 'bin/pkgconf'
    if not tool.is_file():
        archive = build / 'inputs' / (version + '.tar.xz')
        with tempfile.TemporaryDirectory(dir=build) as tmp:
            subprocess.run(['tar', '-xf', archive], cwd=tmp, check=True)
            source = Path(tmp) / version
            subprocess.run(['./configure', '--disable-shared', '--prefix=' + str(prefix)], cwd=source, check=True)
            subprocess.run(['make', '-j4', 'install'], cwd=source, check=True)
    return tool


def prepare_ffmpeg(build):
    pkgconf_path = prepare_pkgconf(build)
    prefix = build / "media"
    notices = prefix / "notices"
    env = dict(
        os.environ,
        PKG_CONFIG=str(pkgconf_path),
        MACOSX_DEPLOYMENT_TARGET="14.0",
        PKG_CONFIG_PATH="",
        PKG_CONFIG_LIBDIR=str(prefix / "lib/pkgconfig"),
        PATH=str(Path(sys.executable).parent) + os.pathsep + os.environ["PATH"],
    )
    if not notices.is_file():
        ff = build / "inputs" / (FFMPEG + ".tar.xz")
        av1 = build / "inputs" / (DAV1D + ".tar.xz")
        with tempfile.TemporaryDirectory(dir=build) as tmp:
            work = Path(tmp)

            def run(*args, cwd=work):
                subprocess.run(args, env=env, cwd=cwd, check=True)

            run("tar", "-xf", av1)
            run("tar", "-xf", ff)
            # Stamp the release tarball's version directly, without repository discovery.
            version = work / DAV1D / "include/meson.build"
            source = version.read_text()
            version.write_text(
                source[: source.index("dav1d_git_dir =")]
                + "rev_target = configure_file(input: 'vcs_version.h.in', output: 'vcs_version.h', "
                "configuration: {'VCS_TAG': meson.project_version()})\nsubdir('dav1d')\n"
            )
            run(
                "meson",
                "setup",
                "decoder",
                DAV1D,
                "--prefix",
                prefix,
                "--libdir=lib",
                "--default-library=static",
                "-Denable_tools=false",
                "-Denable_tests=false",
            )
            run("meson", "install", "-C", "decoder")
            run(
                "./configure",
                "--pkg-config=" + str(pkgconf_path),
                "--prefix=" + str(prefix),
                "--enable-static",
                "--disable-shared",
                "--disable-programs",
                "--disable-version-tracking",
                "--enable-libdav1d",
                "--disable-doc",
                "--disable-network",
                "--disable-autodetect",
                "--disable-devices",
                "--disable-encoders",
                "--disable-muxers",
                "--disable-avfilter",
                "--disable-avdevice",
                "--disable-protocols",
                "--enable-protocol=file",
                "--enable-zlib",
                "--enable-bzlib",
                "--disable-demuxer=concat,hls,dash,image2,live_flv,webm_dash_manifest,imf",
                "--disable-debug",
                cwd=work / FFMPEG,
            )
            run(
                "make",
                "-j" + str(min(os.cpu_count() or 4, 6)),
                "install-libs",
                "install-headers",
                cwd=work / FFMPEG,
            )
            notices.write_bytes(
                b"FFmpeg 9.1 (https://ffmpeg.org/)\n"
                + (work / FFMPEG / "LICENSE.md").read_bytes()
                + (work / FFMPEG / "COPYING.LGPLv2.1").read_bytes()
                + b"\nThis software is based in part on the work of the Independent JPEG Group.\n"
                + (work / DAV1D / "COPYING").read_bytes()
            )
    flags = subprocess.check_output(
        [
            pkgconf_path,
            "--static",
            "--libs",
            "libavformat",
            "libavcodec",
            "libswscale",
            "libswresample",
            "libavutil",
        ],
        env=env,
        text=True,
    )
    # Several codecs require the same system libraries. Keep each -l option
    # once without losing the repeated -framework argument pairs.
    libs = shlex.split(flags)
    return (
        prefix / "include",
        [
            arg
            for i, arg in enumerate(libs)
            if not arg.startswith("-l") or arg not in libs[:i]
        ],
        notices,
    )
