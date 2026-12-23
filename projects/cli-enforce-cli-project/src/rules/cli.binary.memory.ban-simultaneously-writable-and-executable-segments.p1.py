# @description No memory segment of the dist executable may start with both write and execute permissions.

from helpers.read_macho_headers import slices


VM_PROT_WRITE = 0x02
VM_PROT_EXECUTE = 0x04


def check(root):
    for label, commands in slices(root):
        for command, block in commands:
            if command not in ("LC_SEGMENT", "LC_SEGMENT_64"):
                continue
            protection = block.initprot
            if protection & VM_PROT_WRITE and protection & VM_PROT_EXECUTE:
                segment = block.segname.rstrip(b"\0").decode(errors="replace")
                raise ValueError(f"{label} maps {segment} as writable and executable.")
