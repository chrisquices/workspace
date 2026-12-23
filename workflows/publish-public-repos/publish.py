#!/usr/bin/env python3
"""Publish selected project trees from origin/main as independent, single-commit snapshots."""

import json
import os
from pathlib import Path
import re
import subprocess
import sys


CONFIG = Path(__file__).resolve().with_name("public-repos.json")
ROOT = CONFIG.parents[2]
OWNER = "chrisquices"
ORIGIN = f"git@github.com:{OWNER}/workspace.git"
MAIN = "refs/heads/main"
FETCH = ("fetch", "--quiet", "--no-tags", "--no-recurse-submodules", "--no-write-fetch-head")


def git(*args):
    return subprocess.check_output(
        ["git", *args], cwd=ROOT, env={**os.environ, "LC_ALL": "C"},
        text=True, stderr=subprocess.PIPE,
    ).strip()


def selected_projects():
    names = json.loads(CONFIG.read_text(encoding="utf-8"))
    if not isinstance(names, list):
        raise ValueError("Expected an array of project names in public-repos.json.")
    projects = ROOT / "projects"
    if projects.is_symlink():
        raise ValueError("The projects directory cannot be a symbolic link.")
    seen = set()
    for name in names:
        if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", name):
            raise ValueError(f"Invalid project name: {name!r}")
        if name.lower() == "workspace" or name.lower() in seen:
            raise ValueError(f"Reserved or duplicate destination: {name}")
        seen.add(name.lower())
        folder = projects / name
        if folder.is_symlink() or not folder.is_dir() or name not in os.listdir(projects):
            raise ValueError(f"No matching project folder: {name}")
    return names


def publish(name, source):
    destination = f"git@github.com:{OWNER}/{name}.git"
    try:
        tree = git("rev-parse", "--verify", "--quiet", f"{source}:projects/{name}")
    except subprocess.CalledProcessError as error:
        if error.returncode != 1:
            raise
        print(f"Skipping {name}. Push projects/{name} to workspace origin/main first.")
        return
    if git("cat-file", "-t", tree) != "tree":
        raise ValueError(f"projects/{name} must be a tracked directory.")

    try:
        listing = git("ls-remote", "--refs", destination, MAIN)
    except subprocess.CalledProcessError as error:
        if not re.search(r"repository(?: .*?)? not found|does not appear to be a git repository",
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
        summary = git("show", "-s", "--format=%T:%P:%B", previous)
        if re.fullmatch(f"{tree}::Update .+ from the Workspace monorepo", summary):
            print(f"{name} is already up to date.")
            return

    # Omit parents so workspace history stays private. The lease rejects concurrent updates.
    snapshot = git("-c", f"user.name={OWNER}", "-c", f"user.email={OWNER}@users.noreply.github.com",
                   "commit-tree", tree, "-m", f"Update {name} from the Workspace monorepo")
    git("push", "--no-follow-tags", f"--force-with-lease={MAIN}:{previous}",
        destination, f"{snapshot}:{MAIN}")
    print(f"Published https://github.com/{OWNER}/{name}")


def main():
    names = selected_projects()
    if not names:
        print("No projects selected. Edit public-repos.json.")
        return
    if Path(git("rev-parse", "--show-toplevel")) != ROOT or git("remote", "get-url", "origin") != ORIGIN:
        raise ValueError("Run this workflow from the workspace repository.")
    git(*FETCH, "origin", f"{MAIN}:refs/remotes/origin/main")
    source = git("rev-parse", "--verify", "refs/remotes/origin/main")
    for name in names:
        publish(name, source)


if __name__ == "__main__":
    if len(sys.argv) != 1:
        sys.exit("Usage: composer publish:public-repos")
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(error.stderr.strip() or str(error))
    except (OSError, ValueError) as error:
        sys.exit(f"Publication failed: {error}")
