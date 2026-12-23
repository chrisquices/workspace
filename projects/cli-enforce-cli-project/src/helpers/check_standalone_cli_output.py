"""Compare a trusted CLI with a copy running alone in a temporary directory."""

from pathlib import Path
import shutil
import tempfile

from helpers.invoke_trusted_cli import invoke, trusted_executable
from helpers.read_cli_json_response import read_response


def check_standalone_output(root, trusted_binary, option):
    binary = trusted_executable(root, trusted_binary)
    if binary is None:
        return
    original = invoke(binary, option)
    try:
        with tempfile.TemporaryDirectory(prefix="cli-project-") as directory:
            copy = Path(directory).resolve() / binary.name
            shutil.copy(binary, copy)
            isolated = invoke(copy, option, cwd=copy.parent)
    except OSError as error:
        raise RuntimeError(f"Cannot stage or clean up the standalone executable ({error}).") from error

    if isolated.returncode or not isolated.stdout.strip():
        raise ValueError(f"{option} must work with only the executable present.")
    if option == "--describe":
        matches = read_response(isolated) == read_response(original)
    else:
        matches = isolated.stdout == original.stdout
    if not matches:
        raise ValueError(f"{option} output changed when run outside the project.")
