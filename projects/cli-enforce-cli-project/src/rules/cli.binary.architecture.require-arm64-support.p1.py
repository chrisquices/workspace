# @description The executable in dist must support Apple Silicon (arm64).

from helpers.read_macho_headers import headers, supports_arm64


def check(root):
    if headers(root) and not supports_arm64(root):
        raise ValueError("The executable must contain an arm64 Mach-O executable slice.")
