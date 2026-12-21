"""Require both discovery commands to work with only the executable present."""

from pathlib import Path
import shutil
import tempfile

from helpers.command import GRAMMAR
from helpers.run import check_discovery, executable, load_contract


def check(root):
    binary = executable(root)
    contract = load_contract(binary)
    try:
        with tempfile.TemporaryDirectory(prefix="cli-orchestrator-") as directory:
            copy = Path(directory).resolve() / binary.name
            shutil.copy(binary, copy)
            for switch in GRAMMAR["switches"]:
                check_discovery(copy, contract, switch, cwd=copy.parent)
    except OSError as error:
        raise ValueError(f"Cannot stage or clean up the standalone executable ({error}).")
