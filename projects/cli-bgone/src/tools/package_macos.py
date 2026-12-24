"""Insert aligned LC_NOTE payloads before __LINKEDIT, then sign the whole file."""
import hashlib
import shutil
import struct
import subprocess

LIMIT = 4_000_000_000
PAGE = 16384
# (command size, file offset fields and bytes per entry) on arm64.
# Segment vmaddrs, LC_MAIN and section data stay in place.
LINK_OFFSETS = {
    0x02: (24, {8: 16, 16: 1}),                               # SYMTAB
    0x0B: (80, {32: 8, 40: 56, 48: 4, 56: 4, 64: 8, 72: 8}),  # DYSYMTAB
    0x80000022: (48, {8: 1, 16: 1, 24: 1, 32: 1, 40: 1}),     # DYLD_INFO_ONLY
    0x80000034: (16, {8: 1}),                                  # DYLD_CHAINED_FIXUPS
    0x80000033: (16, {8: 1}),                                  # DYLD_EXPORTS_TRIE
    0x26: (16, {8: 1}),                                        # FUNCTION_STARTS
    0x29: (16, {8: 1}),                                        # DATA_IN_CODE
}
# DYLINKER, DYLIB, WEAK_DYLIB, UUID, BUILD_VERSION, SOURCE_VERSION, MAIN
UNCHANGED = {0x0E: 12, 0x0C: 24, 0x80000018: 24, 0x1B: 24, 0x32: 24, 0x2A: 16, 0x80000028: 24}


def layout(image, resources):
    if len(image) < 32:
        raise ValueError("Truncated Mach-O header")
    magic, cpu, _, kind, count, size, flags, _ = struct.unpack_from("<8I", image)
    if (magic, cpu, kind) != (0xFEEDFACF, 0x100000C, 2) or not flags & 0x200000:
        raise ValueError("Expected a thin arm64 PIE executable")
    end = 32 + size
    if end > len(image) or count > size // 8:
        raise ValueError("Invalid load command table")
    link, fields, segments = None, [], []
    first_section = len(image)
    pos = 32
    for _ in range(count):
        if pos + 8 > end:
            raise ValueError("Truncated load command")
        cmd, length = struct.unpack_from("<II", image, pos)
        if length < 8 or length % 8 or pos + length > end:
            raise ValueError("Invalid load command size")
        if cmd == 0x19 and length >= 72:
            name = image[pos+8:pos+24].rstrip(b"\0")
            offset, extent = struct.unpack_from("<QQ", image, pos + 40)
            sections, = struct.unpack_from("<I", image, pos + 64)
            if 72 + sections * 80 != length or offset + extent > len(image):
                raise ValueError("Invalid Mach-O segment")
            if name == b"__LINKEDIT":
                if link or sections or not extent or offset % PAGE or offset + extent != len(image):
                    raise ValueError("Expected a unique, aligned, final __LINKEDIT")
                link, base = pos, offset
            elif extent:
                segments.append((offset, offset + extent))
            for i in range(sections):
                size, section, _, reloc, nreloc, flags = struct.unpack_from("<Q5I", image, pos + 72 + 80*i + 40)
                zero_fill = flags & 0xff in (1, 12, 18)
                if (reloc or nreloc or (zero_fill and section)
                        or (not zero_fill and not offset <= section <= section + size <= offset + extent)):
                    raise ValueError("Unsupported section location or relocation table")
                if section:
                    first_section = min(section, first_section)
        elif cmd in LINK_OFFSETS and length == LINK_OFFSETS[cmd][0]:
            fields.extend((pos + field, width) for field, width in LINK_OFFSETS[cmd][1].items())
        elif cmd not in UNCHANGED or length < UNCHANGED[cmd]:
            raise ValueError(f"Unsupported or malformed load command {cmd:#x} (sign only after packing)")
        elif cmd in (0x1B, 0x2A, 0x80000028) and length != UNCHANGED[cmd]:
            raise ValueError("Invalid fixed-size load command")
        elif cmd == 0x32 and length != 24 + 8 * struct.unpack_from("<I", image, pos + 20)[0]:
            raise ValueError("Invalid build version")
        elif cmd in (0x0E, 0x0C, 0x80000018):
            start, = struct.unpack_from("<I", image, pos + 8)
            if not UNCHANGED[cmd] <= start < length or 0 not in image[pos+start:pos+length]:
                raise ValueError("Invalid load command string")
        pos += length
    new_end = end + 40 * len(resources)
    segments.sort()
    if (not link or pos != end or not segments or segments[0][0] != 0
            or any(b > c for (_, b), (c, _) in zip(segments, segments[1:]))
            or (segments[-1][1] + PAGE - 1) & -PAGE != base
            or new_end > first_section or any(image[end:new_end])):
        raise ValueError("Missing header space or invalid __LINKEDIT placement")

    cursor, entries = base, []
    for name, path in resources.items():
        n = path.stat().st_size
        if not n or not 0 < len(name.encode("ascii")) < 16 or "\0" in name:
            raise ValueError("Invalid note")
        struct.pack_into("<II16sQQ", image, pos, 0x31, 40, name.encode(), cursor, n)
        entries.append((cursor, n, path))
        pos += 40
        cursor = (cursor + n + PAGE - 1) & -PAGE

    shift = cursor - base
    if len(image) + shift > LIMIT:
        raise ValueError("Unsigned package exceeds the Mach-O product limit")
    struct.pack_into("<II", image, 16, count + len(entries), new_end - 32)
    struct.pack_into("<Q", image, link + 40, cursor)
    for at, width in fields:
        old, quantity = struct.unpack_from("<II", image, at)
        if not old and not quantity:
            continue
        if not base <= old <= len(image) or quantity * width > len(image) - old:
            raise ValueError("Invalid link-edit reference")
        struct.pack_into("<I", image, at, old + shift)
    return base, cursor, entries


def package(host, dest, resources):
    image = bytearray(host.read_bytes())
    base, cursor, entries = layout(image, resources)
    with dest.open("xb") as out:
        out.write(image[:base])
        for offset, size, source in entries:
            out.seek(offset)
            with source.open("rb") as stream:
                shutil.copyfileobj(stream, out, 4 << 20)
            if out.tell() != offset + size:
                raise ValueError("Payload size changed while packing")
        out.seek(cursor)
        out.write(image[base:])
    dest.chmod(0o755)
    subprocess.run(["codesign", "--sign", "-", "--timestamp=none", dest], check=True)
    subprocess.run(["codesign", "--verify", "--strict", dest], check=True)
    if dest.stat().st_size > LIMIT:
        raise ValueError("Signed package exceeds 4,000,000,000 bytes")
    # Audit the bytes at the final offsets after codesign has rewritten the header.
    with dest.open("rb") as binary:
        for offset, size, source in entries:
            digest = hashlib.sha256()
            binary.seek(offset)
            with source.open("rb") as original:
                while size:
                    block = binary.read(min(size, 4 << 20))
                    if not block or block != original.read(len(block)):
                        raise ValueError(f"Invalid signed payload: {source.name}")
                    digest.update(block)
                    size -= len(block)
            print(f"{source.name} {digest.hexdigest()}")
