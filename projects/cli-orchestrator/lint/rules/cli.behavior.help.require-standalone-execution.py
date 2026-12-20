"""Run --help with only the packaged executable in a fresh working directory."""

from pathlib import Path
import shutil
import tempfile

from helpers.run import check_help, executable, invoke


def check(root):
    binary = executable(root)
    try:
        with tempfile.TemporaryDirectory(prefix="cli-orchestrator-") as directory:
            copy = Path(directory).resolve() / binary.name
            shutil.copy(binary, copy)
            result = invoke(copy, "--help", cwd=copy.parent)
    except OSError as error:
        raise ValueError(f"Cannot stage or clean up the standalone executable ({error}).")
    return check_help("--help", result)
