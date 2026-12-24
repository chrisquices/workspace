"""Create the signed read-only helper payload and auditable license materials."""
import hashlib
import io
import json
from pathlib import Path
import re
import shutil
import struct
import subprocess
import zipfile
import zlib

from dependencies import ROOT, source_archive, SOURCES, digest

SRC = ROOT / "src/core"
BIN = ROOT / "src/tools"
CUSTOM = json.loads((BIN / "custom.json").read_text())


def adapter(work, src):
    script = (ROOT / "src/runtimes/perl/adapter.pl").read_bytes().replace(b"__CUSTOM_URI__", CUSTOM["namespace"].encode())
    data = io.BytesIO(script)
    data.seek(0, 2)
    entries = {}
    perl = src["perl"]
    bootstrap = subprocess.check_output(
        [perl / "perl", "-Ilib", "-MCompress::Zlib", "-e", 'print join " ",keys %INC'],
        cwd=perl, text=True, env={"PATH": ""}).split()
    for component in ("perl", "archive-zip", "exiftool"):
        base = src[component] / "lib"
        for path in sorted(base.rglob("*")):
            if path.suffix not in (".pm", ".pl", ".al", ".ix") or not path.is_file():
                continue
            name = path.relative_to(base).as_posix()
            if name.startswith(("CPAN", "Pod/", "Test", "TAP/", "ExtUtils/", "HTTP/", "Net/",
                                "App/", "Module/", "Unicode/Collate/", "buildcustomize.pl", "Image/ExifTool/Lang/")):
                continue
            if name in entries or any(c in name for c in "\t\n") or ".." in name.split("/"):
                raise ValueError("Invalid Perl module " + name)
            content = path.read_bytes()
            if name == "Image/ExifTool/XMP.pm":
                # Never let version or trailing-slash repairs implicitly
                # authorize writes to a different schema version.
                old = b"unless ($stdNS) {"
                if content.count(old) != 1:
                    raise ValueError("Review XMP namespace handling for this ExifTool version")
                uri_prefix = CUSTOM["namespace"].rsplit("/", 2)[0].encode()
                content = content.replace(old, b"unless ($stdNS || $ns eq 'metamorph' || "
                                          b"index($val, '" + uri_prefix + b"') == 0) {")
            if name == "Image/ExifTool/XMPStruct.pl":
                # RestoreStruct assembles nested lists by iterating a Perl
                # hash. Repeated XML elements must instead use file order,
                # independent of the per-process hash randomization.
                old = b"foreach $key (keys %{$$et{TAG_INFO}})"
                if content.count(old) != 1:
                    raise ValueError("Review XMP structure ordering for this ExifTool version")
                content = content.replace(old, b"foreach $key (sort { ($$fileOrder{$a} // 0) <=> "
                                           b"($$fileOrder{$b} // 0) || $a cmp $b } keys %{$$et{TAG_INFO}})")
            if name not in bootstrap:
                content = zlib.compress(content, 6)
            entries[name] = (data.tell(), len(content) if name in bootstrap else -len(content))
            data.write(content)
    index = "".join(f"{name}\t{offset}\t{length}\n" for name, (offset, length) in entries.items()).encode()
    data.write(index + struct.pack(">I", len(index)))
    out = work / "adapter.pl"
    out.write_bytes(data.getvalue())
    return out


def sign(path):
    path.chmod(0o755)
    subprocess.run(["codesign", "--force", "--timestamp=none", "--sign", "-", path], check=True)
    verify(path)


def verify(path):
    subprocess.run(["codesign", "--verify", "--strict", "--all-architectures", path], check=True)
    if subprocess.check_output(["lipo", "-archs", path], text=True).strip() != "arm64":
        raise ValueError(f"Expected arm64 executable: {path.name}")
    commands = subprocess.check_output(["otool", "-l", path], text=True)
    if not re.search(r"\bminos 14\.0(?:\.0)?\s", commands) or "LC_RPATH" in commands or "LC_DYLD_ENVIRONMENT" in commands:
        raise ValueError(f"Unexpected deployment target or loader commands: {path.name}")
    for entry in subprocess.check_output(["otool", "-L", path], text=True).splitlines()[1:]:
        if not entry.strip().startswith(("/usr/lib/", "/System/Library/")):
            raise ValueError("External dependency " + entry)


def generate(path, content):
    if not path.is_file() or path.read_bytes() != content:
        path.write_bytes(content)


def bundle(work, src, resources):
    payload = work / "helpers"
    manifest = {}
    with payload.open("wb") as out:
        for name, path in resources.items():
            if not re.fullmatch(r"[a-z][a-z0-9.]*", name) or not path.is_file() or path.is_symlink():
                raise ValueError("Invalid helper file")
            if name != "adapter.pl":
                outpath = work / ("signed-" + name)
                shutil.copyfile(path, outpath)
                sign(outpath)
                path = outpath
            manifest[name] = dict(offset=out.tell(), length=path.stat().st_size,
                                  mode="0400" if name.endswith(".pl") else "0500", sha256=digest(path))
            with path.open("rb") as f:
                shutil.copyfileobj(f, out)
    entries = [f'    {{"{name}",{m["offset"]},{m["length"]},{m["mode"]},"{m["sha256"]}"}},'
               for name, m in manifest.items()]
    generate(work / "payload.inc", ("constexpr Asset assets[] = {\n" + "\n".join(entries) + "\n};\n").encode())
    versions = {k: v["version"] for k, v in SOURCES.items()}
    support = (src["exiftool"] / "README").read_text().split("Meta Information", 1)[0]
    formats = sorted(set(re.findall(r"(?:^|\|)\s*(\S+)\s+r(?:/w)?(?:/c)?\s", support, re.M)))
    meta = {"components": versions, "custom": CUSTOM, "exiftool_formats": formats}
    # Capture identity follows extractor source, helper builds and policy,
    # independent of normalization and CLI changes.
    stamp = hashlib.sha256(json.dumps(manifest, sort_keys=True).encode())
    for source in ("capture.cpp", "png.cpp", "io.cpp", "runtime.cpp", "../tools/sources.json"):
        stamp.update((SRC / source).read_bytes())
    meta["extraction_id"] = "metamorph-capture/1-" + stamp.hexdigest()[:16]
    mappings = hashlib.sha256()
    for source in ("common.cpp", "normalize.cpp", "generation.cpp", "streams.cpp", "music.hpp"):
        mappings.update((SRC / source).read_bytes())
    meta["normalizer_id"] = "metamorph-normalizer/1-" + mappings.hexdigest()[:16]
    generate(work / "components.inc", ('R"meta(' + json.dumps(meta) + ')meta"').encode())
    generate(work / "manifest.json", (json.dumps(manifest, indent=2) + "\n").encode())
    return payload


def materials(work, src):
    path = work / "materials.zip"
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as z:
        for pattern in ("README.md", "build.sh", "contract.yaml", ".gitignore", "src/tools/*.py",
                        "src/tools/NOTICE.txt", "src/tools/requirements.txt", "src/core/*.cpp", "src/core/*.hpp",
                        "src/main.mm", "src/img/logo.svg", "src/helpers/taglib.mm", "src/runtimes/perl/adapter.pl",
                        "src/tools/custom.json", "src/tools/sources.json"):
            for file in sorted(ROOT.glob(pattern)):
                if file.is_symlink() or not file.is_file():
                    raise ValueError("Unexpected entry in build materials")
                z.write(file, str(file.relative_to(ROOT)))
        z.write(work / "manifest.json", "manifest.json")
        for name in SOURCES:
            archive = source_archive(name)
            z.write(archive, ".build/downloads/" + archive.name, compress_type=zipfile.ZIP_STORED)
        for component, names in {
            "perl": ["Artistic", "Copying", "README"],
            "archive-zip": ["LICENSE"], "exiftool": ["README"],
            "taglib": ["COPYING.LGPL", "AUTHORS"], "utf8cpp": ["LICENSE"],
            "ffmpeg": ["COPYING.LGPLv2.1", "LICENSE.md"],
            "nlohmann-json": ["LICENSE.MIT"]
        }.items():
            for name in names:
                z.write(src[component] / name, "licenses/" + component + "/" + name)
    return path
