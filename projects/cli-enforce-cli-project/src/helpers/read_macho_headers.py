"""Inspect every architecture without invoking Xcode command-line tools."""

from functools import cache
from struct import error as StructError

from macholib.MachO import MachO, lc_str_value
from macholib.mach_o import CPU_TYPE_NAMES, LC_NAMES, MH_EXECUTE

from helpers.locate_dist_executable import executable


@cache
def headers(root):
    binary = executable(root)
    if binary is None:
        return ()
    try:
        parsed = MachO(str(binary), allow_unknown_load_commands=True)
    except (StructError, ValueError, OverflowError) as error:
        raise ValueError(f"Cannot read Mach-O file {binary.name}: {error}") from error
    if not parsed.headers:
        raise ValueError(f"No Mach-O headers in {binary.name}.")
    return parsed.headers


def architecture(header):
    cpu = header.header.cputype
    return CPU_TYPE_NAMES.get(cpu, str(cpu))


def supports_arm64(root):
    return any(architecture(header) == "ARM64" and header.header.filetype == MH_EXECUTE
               for header in headers(root))


def header_flags(root):
    for header in headers(root):
        yield architecture(header), header.header.flags


def slices(root):
    for header in headers(root):
        commands = []
        for entry in header.commands:
            load, fields, _ = entry
            name = LC_NAMES.get(load.cmd)
            if not name:
                continue
            if name == "LC_RPATH" or name in LIBRARY_COMMANDS:
                offset = fields.path if name == "LC_RPATH" else fields.name
                fields = lc_str_value(offset, entry).split(b"\0", 1)[0].decode("utf-8")
                if not fields:
                    raise ValueError(f"Empty path in {name}.")
            commands.append((name, fields))
        yield architecture(header), commands


LIBRARY_COMMANDS = {
    "LC_LOAD_DYLIB", "LC_LOAD_WEAK_DYLIB", "LC_REEXPORT_DYLIB",
    "LC_LAZY_LOAD_DYLIB", "LC_LOAD_UPWARD_DYLIB",
}
