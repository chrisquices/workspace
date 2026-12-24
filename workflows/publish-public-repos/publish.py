#!/usr/bin/env python3
"""Publish selected project trees as independent, single-commit snapshots."""

import os
from pathlib import Path
import re
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "vendor/pyyaml"))
try:
    import yaml
except ImportError:
    sys.exit("Install PyYAML to read project contracts.")

OWNER = "chrisquices"
ACTIONS = os.environ.get("GITHUB_ACTIONS") == "true"
BASE = f"https://github.com/{OWNER}" if ACTIONS else f"git@github.com:{OWNER}"
MAIN = "refs/heads/main"
FETCH = ("fetch", "--quiet", "--no-tags", "--no-recurse-submodules", "--no-write-fetch-head")


def git(*args):
    return subprocess.check_output(
        ["git", *args], cwd=ROOT, env={**os.environ, "LC_ALL": "C"},
        text=True, stderr=subprocess.PIPE,
    ).strip()


class ContractLoader(yaml.BaseLoader):
    pass


# Only resolve plain true/false. PyYAML also treats "on" and "yes" as opt-ins by default.
ContractLoader.add_implicit_resolver("!boolean", re.compile(r"^(true|True|TRUE|false|False|FALSE)$"), list("tTfF"))
ContractLoader.add_constructor("!boolean", lambda loader, node: loader.construct_scalar(node).lower() == "true")


def selected_projects(source):
    names = []
    seen = set()
    for entry in git("ls-tree", "-rz", source, "--", "projects/").split("\0"):
        if not entry:
            continue
        info, path = entry.split("\t", 1)
        match = re.fullmatch(r"projects/([^/]+)/contract[.]yaml", path)
        if not match:
            continue
        if not info.startswith("100"):
            raise ValueError(f"{path} must be a regular file.")
        contract = yaml.load(git("show", f"{source}:{path}"), Loader=ContractLoader)
        metadata = contract.get("metadata") if isinstance(contract, dict) else None
        public = metadata.get("is_public_repo") if isinstance(metadata, dict) else None
        if not isinstance(public, bool):
            raise ValueError(f"{path}: metadata.is_public_repo must be a boolean.")
        if not public:
            continue
        name = match.group(1)
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", name):
            raise ValueError(f"Invalid project name: {name!r}")
        if name.lower() == "workspace" or name.lower() in seen:
            raise ValueError(f"Reserved or duplicate destination: {name}")
        seen.add(name.lower())
        names.append(name)
    return names


def publish(name, source):
    destination = f"{BASE}/{name}.git"
    tree = git("rev-parse", "--verify", f"{source}:projects/{name}")

    try:
        listing = git("ls-remote", "--refs", destination, MAIN)
    except subprocess.CalledProcessError as error:
        if ACTIONS or not re.search(r"repository(?: .*?)? not found|does not appear to be a git repository",
                         error.stderr, re.IGNORECASE):
            raise
        print(f"Skipping {OWNER}/{name}. Repository not found or inaccessible.")
        return

    previous = ""
    if listing:
        previous, ref = listing.split()
        if ref != MAIN or not re.fullmatch(r"[0-9a-f]{40}|[0-9a-f]{64}", previous):
            raise ValueError(f"Unexpected remote reference for {name}.")
        git(*FETCH, destination, previous)
        if git("rev-parse", "--verify", f"{previous}^{{tree}}") == tree:
            print(f"{name} is already up to date.")
            return

    # Omit parents so workspace history stays private. The lease rejects concurrent updates.
    snapshot = git("-c", f"user.name={OWNER}", "-c", f"user.email={OWNER}@users.noreply.github.com",
                   "commit-tree", tree, "-m", f"Update {name} from the Workspace monorepo")
    if git("lfs", "ls-files", snapshot):
        git("lfs", "fetch", "--include", f"projects/{name}/**", "origin", source)
        git("lfs", "push", "--all", destination, snapshot)
    git("push", "--no-follow-tags", f"--force-with-lease={MAIN}:{previous}",
        destination, f"{snapshot}:{MAIN}")
    print(f"Published https://github.com/{OWNER}/{name}")


def main():
    origin = git("remote", "get-url", "origin").removesuffix(".git")
    if Path(git("rev-parse", "--show-toplevel")) != ROOT or origin != f"{BASE}/workspace":
        raise ValueError("Run this workflow from the workspace repository.")
    if ACTIONS:
        source = os.environ["GITHUB_SHA"]
    else:
        git(*FETCH, "origin", f"{MAIN}:refs/remotes/origin/main")
        source = git("rev-parse", "--verify", "refs/remotes/origin/main")
    for name in selected_projects(source):
        publish(name, source)


if __name__ == "__main__":
    if len(sys.argv) != 1:
        sys.exit("Usage: python3 workflows/publish-public-repos/publish.py")
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(error.stderr.strip() or str(error))
    except (OSError, ValueError, yaml.YAMLError) as error:
        sys.exit(f"Publication failed: {error}")
