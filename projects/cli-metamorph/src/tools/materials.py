"""Extract the license and relinking archive without executing the package."""
import argparse
from pathlib import Path
import re
import subprocess
import zipfile


def extract(binary, dest):
    subprocess.run(["codesign", "--verify", "--strict", binary], check=True)
    headers = subprocess.check_output(["otool", "-l", binary], text=True)
    match = re.search(r"sectname __materials\s+segname __METAMORPH\s+addr \S+\s+size (\S+)\s+offset (\d+)", headers)
    if not match:
        raise ValueError("Missing materials")
    size, offset = int(match.group(1), 0), int(match.group(2))
    with binary.open("rb") as src, dest.open("xb") as out:
        src.seek(offset)
        if offset + size > binary.stat().st_size:
            raise ValueError("Truncated package")
        while size:
            part = src.read(min(1024 * 1024, size))
            if not part:
                raise ValueError("Truncated package")
            out.write(part)
            size -= len(part)
    with zipfile.ZipFile(dest) as z:
        if z.testzip():
            raise ValueError("Corrupt source archive")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("binary", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    extract(args.binary, args.output)
