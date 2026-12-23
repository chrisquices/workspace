# @description Every architecture in the dist executable must target macOS.

import re

from helpers.read_macho_headers import slices


def check(root):
    for label, commands in slices(root):
        found = False
        for command, block in commands:
            if command == "LC_BUILD_VERSION":
                platform = re.search(r"^[ \t]*platform[ \t]+(\S+)", block, re.M)
                if not platform:
                    raise ValueError(f"Missing platform in LC_BUILD_VERSION for {label}.")
                # Apple's numeric PLATFORM_MACOS is 1. Some otool versions print its name.
                if platform.group(1).lower() not in ("1", "macos"):
                    raise ValueError(f"{label} targets platform {platform.group(1)}. Expected macOS.")
                found = True
            elif command.startswith("LC_VERSION_MIN_"):
                if command != "LC_VERSION_MIN_MACOSX":
                    raise ValueError(f"{label} declares {command}. Expected macOS.")
                found = True
        if not found:
            raise ValueError(f"{label} has no explicit macOS platform declaration.")
    return "All architectures target macOS"
