# @description No memory segment of the dist executable may start with both write and execute permissions.

import re

from helpers.read_macho_headers import slices


VM_PROT_WRITE = 0x02
VM_PROT_EXECUTE = 0x04


def check(root):
    for label, commands in slices(root):
        for command, block in commands:
            if command not in ("LC_SEGMENT", "LC_SEGMENT_64"):
                continue
            match = re.search(r"^[ \t]*initprot[ \t]+(0x[0-9a-fA-F]+)[ \t]*$", block, re.M)
            if not match:
                raise RuntimeError(f"Cannot read initial segment permissions for {label}.")
            protection = int(match.group(1), 16)
            if protection & VM_PROT_WRITE and protection & VM_PROT_EXECUTE:
                name = re.search(r"^[ \t]*segname[ \t]+(.+)$", block, re.M)
                segment = name.group(1) if name else "(unnamed)"
                raise ValueError(f"{label} maps {segment} as writable and executable (initprot {protection:#x}).")
    return "No segment starts with both write and execute permissions"
