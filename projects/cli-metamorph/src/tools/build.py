"""Compile the standalone Apple silicon CLI and sign the host last."""
from concurrent.futures import ThreadPoolExecutor
import fcntl
import json
import shlex
import tempfile
import os
from pathlib import Path
import platform
import subprocess
import sys

from dependencies import CACHE, packages, native_cache, ENV, ROOT, SOURCES, prepare, perl_runtime, ffprobe, taglib
from package import adapter, bundle, materials, sign

SRC = ROOT / "src/core"


def example_lines(contract):
    flags = {opt["name"] for opt in contract["options"] if opt["type"] == "flag"}
    for sample in contract["examples"]:
        args = [Path(contract["commands"][sample["command"]]["command"]).name]
        if sample.get("subcommand"):
            args.append(sample["subcommand"])
        args.extend(sample.get("operands", []))
        for key, value in sample.get("arguments", {}).items():
            args.append("--" + key)
            if key not in flags:
                args.append(str(value))
        yield "  " + shlex.join(args)


def render_help(contract):
    meta = contract["metadata"]
    commands = contract["commands"]
    names = ["--" + opt["name"] for opt in contract["options"]]
    lines = [meta["title"] + " — " + meta["description"], "", "Usage:",
             "  metamorph [options] FILE|DIR ...", "  Available options: " + " ".join(names)]
    for form in contract["forms"]:
        args = form.get("operands", []).copy()
        if form.get("subcommand"):
            args.insert(0, form["subcommand"])
        if form.get("variadic"):
            args.append("...")
        for key in form.get("required-options", []):
            args.append("--" + key)
            opt = next(o for o in contract["options"] if o["name"] == key)
            if opt["type"] != "flag":
                args.append(opt["type"].upper())
        lines.append("  metamorph " + " ".join(args))
    lines.extend(["", "Options:"])
    for name, opt in zip(names, contract["options"]):
        if opt["type"] != "flag":
            name += " " + opt["type"].upper()
        lines.append(f"  {name:24} {opt['description']}")
    for key in ("help", "describe"):
        lines.append(f"  {'--' + key:24} {commands[key]['description']}")
    lines.extend(["  --                       Treat remaining arguments as literals.",
                  "", "Examples:", *example_lines(contract), "",
                  "Edits replace the target in place unless you use --dry-run or --output.",
                  "Existing outputs are never overwritten.", ""])
    return "\n".join(lines)


def build(work):
    if platform.system() != "Darwin" or platform.machine() != "arm64":
        sys.exit("Build on Apple silicon macOS.")
    cmake = packages()
    import yaml
    cache = native_cache()
    src = {key: prepare(key, cache) for key in SOURCES}
    contract = yaml.safe_load((ROOT / "contract.yaml").read_text())
    (work / "contract.inc").write_text(json.dumps(json.dumps(contract, ensure_ascii=False), ensure_ascii=False))
    (work / "help.inc").write_text(json.dumps(render_help(contract)))
    tag = taglib(src["taglib"], src["utf8cpp"], cmake)
    perl = perl_runtime(src["perl"])
    probe = ffprobe(src["ffmpeg"])
    flags = ["clang++", "-arch", "arm64", "-std=c++20", "-mmacosx-version-min=14.0",
             "-O2", "-DNDEBUG", "-Wall", "-Wextra", "-Werror=unguarded-availability-new",
             "-I", SRC, "-I", work, "-I", src["nlohmann-json"] / "single_include",
             "-I", tag / "include/taglib"]

    def compile_cpp(path):
        out = work / (path.stem + ".o")
        subprocess.run([*flags, "-c", path, "-o", out], env=ENV, check=True)
        return out

    def link(out, args):
        subprocess.run([*flags, *args, "-Wl,-dead_strip", "-framework", "Foundation", "-lz", "-o", out], env=ENV, check=True)
        return out

    with ThreadPoolExecutor(max_workers=min(os.cpu_count() or 2, 6)) as executor:
        objects = list(executor.map(compile_cpp, [SRC / "common.cpp", SRC / "io.cpp", ROOT / "src/helpers/taglib.mm"]))
        tags = link(work / "tags", [*objects, tag / "lib/libtag.a", "-framework", "ImageIO",
                                   "-framework", "CoreGraphics", "-framework", "CoreFoundation"])
        assets = bundle(work, src, {"perl": perl, "adapter.pl": adapter(work, src), "ffprobe": probe, "tags": tags})
        host = list(executor.map(compile_cpp, [ROOT / "src/main.mm", *sorted(SRC.glob("*.cpp"))]))
    out = link(work / "metamorph", [*host,
               "-Wl,-sectcreate,__METAMORPH,__helpers," + str(assets),
               "-Wl,-sectcreate,__METAMORPH,__materials," + str(materials(work, src)),
               "-Wl,-segprot,__METAMORPH,r--,r--"])
    sign(out)
    size = out.stat().st_size
    if size > 4_000_000_000:
        sys.exit("Signed executable exceeds 4,000,000,000 bytes")
    (ROOT / "dist").mkdir(exist_ok=True)
    out.replace(ROOT / "dist/metamorph")
    print(f"Signed dist/metamorph ({size:,} bytes)")


if __name__ == "__main__":
    CACHE.mkdir(parents=True, exist_ok=True)
    with (CACHE / "build.lock").open("a") as lock, tempfile.TemporaryDirectory(dir=CACHE) as tmp:
        fcntl.flock(lock, fcntl.LOCK_EX)
        build(Path(tmp))
