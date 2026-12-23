import os
import re
import subprocess

from helpers.paths import Finding, descendants, folders, is_file


def check_javascript(path):
    # Avoid executing preloaded modules from the caller's NODE_OPTIONS.
    result = subprocess.run(["node", "--check", str(path)], env={**os.environ, "NODE_OPTIONS": ""},
                            capture_output=True, text=True, errors="replace")
    if result.returncode:
        location = re.search(r":(\d+)$", result.stderr, re.MULTILINE)
        line = int(location[1]) if location else None
        detail = next((s for s in result.stderr.splitlines() if s.startswith("SyntaxError:")), None)
        if not detail:
            raise RuntimeError(f"Node could not check {path.name}. {result.stderr.strip()}")
        yield Finding(path, f"Correct the JavaScript syntax and rerun node --check on this script. {detail}", line)


def check(workspace):
    for tool in folders(workspace / "tooling"):
        for path in descendants(tool / "scripts"):
            if not is_file(path):
                continue
            if path.suffix == ".py":
                try:
                    compile(path.read_bytes(), str(path), "exec", dont_inherit=True)
                except SyntaxError as error:
                    yield Finding(path, f"Correct the Python syntax before running this script. {error.msg}", error.lineno)
            elif path.suffix in {".js", ".mjs", ".cjs"}:
                yield from check_javascript(path)
