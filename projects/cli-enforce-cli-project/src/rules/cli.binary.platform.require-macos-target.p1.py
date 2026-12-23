# @description Every architecture in the dist executable must target macOS.

from helpers.read_macho_headers import slices


def check(root):
    for label, commands in slices(root):
        found = False
        for command, block in commands:
            if command == "LC_BUILD_VERSION":
                if block.platform != 1:
                    raise ValueError(f"{label} targets platform {block.platform}. Expected macOS.")
                found = True
            elif command.startswith("LC_VERSION_MIN_"):
                if command != "LC_VERSION_MIN_MACOSX":
                    raise ValueError(f"{label} declares {command}. Expected macOS.")
                found = True
        if not found:
            raise ValueError(f"{label} has no explicit macOS platform declaration.")
    return "All architectures target macOS"
