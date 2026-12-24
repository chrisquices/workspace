"""Prepare pinned, locally cached source trees. Never run this from the CLI."""
import hashlib
import json
import os
from pathlib import Path
import sys
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
CACHE = Path.home() / "Library/Caches/cli-metamorph"
DOWNLOADS = CACHE / "downloads"
REQUIREMENTS = Path(__file__).with_name("requirements.txt")
SOURCES = json.loads((ROOT / "src/tools/sources.json").read_text())
ENV = dict(os.environ, MACOSX_DEPLOYMENT_TARGET="14.0", LC_ALL="C",
           PKG_CONFIG_LIBDIR="/dev/null", PKG_CONFIG_PATH="")
JOBS = str(min(os.cpu_count() or 4, 10))


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as f:
        for part in iter(lambda: f.read(1024 * 1024), b""):
            h.update(part)
    return h.hexdigest()


def packages():
    key = hashlib.sha256(REQUIREMENTS.read_bytes()).hexdigest()[:16]
    target = CACHE / f"{sys.implementation.cache_tag}-{key}"
    if not target.is_dir():
        with tempfile.TemporaryDirectory(dir=CACHE) as tmp:
            stage = Path(tmp) / "packages"
            subprocess.run([sys.executable, "-m", "pip", "install", "--disable-pip-version-check",
                            "--require-hashes", "--only-binary=:all:", "--no-deps",
                            "--target", stage, "-r", REQUIREMENTS], check=True)
            stage.rename(target)
    sys.path.insert(0, str(target))
    return target / "cmake/data/bin/cmake"


def native_cache():
    key = hashlib.sha256()
    for path in (Path(__file__), REQUIREMENTS, ROOT / "src/tools/sources.json"):
        key.update(path.read_bytes())
    for tool in (["clang++", "--version"], ["xcrun", "--show-sdk-version"]):
        key.update(subprocess.check_output(tool))
    folder = CACHE / key.hexdigest()[:24]
    folder.mkdir(exist_ok=True)
    return folder


def source_archive(name):
    source = SOURCES[name]
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    archive = DOWNLOADS / source["url"].split("/")[-1]
    bundled = ROOT / ".build/downloads" / archive.name
    if bundled.is_file():
        archive = bundled
    if not archive.is_file():
        with tempfile.TemporaryDirectory(dir=DOWNLOADS) as tmp:
            dst = Path(tmp) / archive.name
            subprocess.run(["curl", "-L", "--proto", "=https", "--fail", "--silent",
                            "--show-error", "--retry", "3", "-o", dst, source["url"]], check=True)
            if digest(dst) != source["sha256"]:
                raise ValueError("Checksum mismatch for " + name)
            dst.replace(archive)
    if digest(archive) != source["sha256"]:
        raise ValueError("Checksum mismatch for " + name)
    return archive


def prepare(name, folder):
    source = SOURCES[name]
    archive = source_archive(name)
    dst = folder / (name + "-" + source["version"])
    if not dst.exists():
        with tempfile.TemporaryDirectory(dir=folder) as tmp:
            subprocess.run(["tar", "-xf", archive, "--strip-components=1", "-C", tmp], check=True)
            Path(tmp).rename(dst)
    return dst


def command(folder, *args, env=ENV):
    subprocess.run(args, cwd=folder, env=env, check=True)


def perl_runtime(src):
    # Build the interpreter and XS extensions together. The adapter replaces
    # @INC at compile time and reads the module archive through a private handle.
    perl = src / "perl"
    if not (src / ".ready").is_file():
        env = dict(ENV, PATH="/usr/bin:/bin:/usr/sbin:/sbin")
        command(src, "sh", "Configure", "-des", "-Dprefix=/metamorph",
                "-Uuseshrplib", "-Uusedl", "-Duse64bitall", "-Dcc=clang",
                "-Dnoextensions=DB_File GDBM_File NDBM_File ODBM_File",
                "-Dman1dir=none", "-Dman3dir=none", "-Dlocincpth=", "-Dloclibpth=", env=env)
        command(src, "make", "-j" + JOBS, env=env)
        command(src, perl, "-Ilib", "-MJSON::PP", "-MCompress::Zlib", "-MEncode",
                "-MDigest::SHA", "-MConfig", "-e", 'die if $Config{usedl} eq "define"', env=env)
        (src / ".ready").touch()
    return perl


def ffprobe(src):
    binary = src / "ffprobe"
    flags = ["--disable-ffmpeg", "--disable-ffplay", "--disable-doc",
                "--disable-version-tracking", "--disable-network", "--disable-autodetect",
                "--disable-everything", "--enable-static", "--disable-shared", "--disable-debug",
                "--disable-avdevice", "--disable-avfilter", "--disable-swscale", "--enable-zlib",
                "--enable-protocol=fd", "--enable-ffprobe",
                "--enable-demuxer=mov,matroska,wav,flac,mp3,ogg,aac,aiff,avi,mpegts,mpegvideo,"
                "mpegps,ac3,eac3,asf,ape,caf,wv,dsf,flv,h264,hevc,mxf,dts,amr,tta",
                "--enable-parser=aac,aac_latm,ac3,av1,dca,flac,h264,hevc,mjpeg,mpeg4video,"
                "mpegaudio,mpegvideo,opus,vorbis,vp8,vp9",
                "--enable-decoder=aac,aac_latm,ac3,alac,av1,dca,eac3,flac,h264,hevc,mjpeg,mp3,"
                "mp2,mpeg4,mpeg2video,opus,png,prores,vorbis,vp8,vp9,webp,pcm_*,movtext,ass,subrip"]
    expected = json.dumps([SOURCES["ffmpeg"]["sha256"], ENV["MACOSX_DEPLOYMENT_TARGET"], flags])
    state = src / ".ready"
    if not binary.is_file() or not state.is_file() or state.read_text() != expected:
        command(src, "./configure", *flags)
        command(src, "make", "-j" + JOBS, "ffprobe")
        state.write_text(expected)
    protocols = subprocess.check_output([binary, "-v", "error", "-protocols"], text=True)
    if protocols.split() != "Supported file protocols: Input: fd Output: fd".split():
        raise ValueError("Unexpected FFprobe protocols: " + protocols)
    return binary


def taglib(src, utf8, cmake):
    prefix = src / "prefix"
    if not (prefix / "lib/libtag.a").is_file():
        command(src, cmake, "-B", "build", "-DCMAKE_BUILD_TYPE=Release",
                "-DCMAKE_INSTALL_PREFIX=" + str(prefix), "-DCMAKE_OSX_DEPLOYMENT_TARGET=14.0",
                "-DCMAKE_DISABLE_FIND_PACKAGE_utf8cpp=TRUE", "-Dutf8cpp_INCLUDE_DIR=" + str(utf8 / "source"),
                "-DBUILD_BINDINGS=OFF", "-DBUILD_SHARED_LIBS=OFF", "-DBUILD_TESTING=OFF",
                "-DWITH_MATROSKA=OFF", "-DWITH_ASF=OFF", "-DWITH_MOD=OFF", "-DWITH_DSF=OFF",
                "-DWITH_SHORTEN=OFF", "-DWITH_TRUEAUDIO=OFF")
        command(src, cmake, "--build", "build", "-j", JOBS, "--target", "install")
    return prefix
