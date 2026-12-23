#!/usr/bin/env python3
"""Render the GitHub profile in memory and publish one flat commit without a checkout."""

import base64
from html import escape
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import textwrap
from xml.etree import ElementTree


PROFILE = Path(__file__).resolve().with_name("profile.json")
ROOT = PROFILE.parents[2]
ACTIONS = os.environ.get("GITHUB_ACTIONS") == "true"
REMOTE = ("https://github.com/chrisquices/chrisquices.git" if ACTIONS
          else "git@github.com:chrisquices/chrisquices.git")
FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif"


def badge(item):
    label = item["text"]
    # Estimate the width of a 12px semibold label without requiring an installed font.
    width = 42 + sum(4 if c in "iljrtfI -" else 10 if c in "mwMW" else 8 if c.isupper() else 7 for c in label)
    label = escape(label)

    def color(key, default=None):
        value = item.get(key, default)
        if not isinstance(value, str) or not re.fullmatch(r"#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?", value):
            raise ValueError(f"Expected a hex color for {key} on {label}.")
        return value

    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="28" viewBox="0 0 {width} 28" role="img" aria-labelledby="title">
  <title id="title">{label}</title>
  <style>
    text {{ fill: {color("color-text", "#1f2328")}; }}
    @media (prefers-color-scheme: dark) {{
      text {{ fill: {color("color-text-dark", "#f0f6fc")}; }}
    }}
  </style>
  <rect x=".5" y=".5" width="{width - 1}" height="27" rx="13.5" fill="{color("color-background")}" fill-opacity=".11" stroke="{color("color-border")}" stroke-opacity=".4"/>
  <circle cx="15" cy="14" r="3.5" fill="{color("color-dot")}"/>
  <text x="{width / 2 + 6:g}" y="18.2" text-anchor="middle" font-family="{FONT}" font-size="12" font-weight="600">{label}</text>
</svg>
"""


def logo_url(location):
    # GitHub renders SVGs as images, so each card must carry its own logo.
    if location.startswith("https://"):
        data = subprocess.check_output([
            "curl", "-q", "--proto", "=https", "--proto-redir", "=https", "-fsSL",
            "--max-time", "30", "--max-filesize", "2097152", location,
        ])
    else:
        path = (ROOT / location).resolve()
        if not path.is_relative_to(ROOT):
            raise ValueError(f"Logo must be inside the workspace or use HTTPS: {location}")
        data = path.read_bytes()

    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        mime = "image/png"
    elif data.startswith(b"\xff\xd8\xff"):
        mime = "image/jpeg"
    elif ElementTree.fromstring(data).tag == "{http://www.w3.org/2000/svg}svg":
        mime = "image/svg+xml"
    else:
        raise ValueError(f"Expected an SVG, PNG or JPEG logo at {location}.")
    return f"data:{mime};base64,{base64.b64encode(data).decode('ascii')}"


def card(item):
    name = escape(item["name"])
    description = escape(item["description"])
    lines = textwrap.wrap(item["description"], width=36)
    height = 162 + max(0, len(lines) - 2) * 16
    summary = "\n".join(
        f'    <text class="summary" x="138" y="{127 + index * 16}" font-size="13">{escape(line)}</text>'
        for index, line in enumerate(lines)
    )
    return f"""<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="276" height="{height}" viewBox="0 0 276 {height}" role="img" aria-labelledby="title desc">
  <title id="title">{name}</title>
  <desc id="desc">{description}</desc>
  <style>
    .card {{ fill: #f6f8fa; stroke: #d1d9e0; }}
    .name {{ fill: #1f2328; }}
    .summary {{ fill: #59636e; }}
    @media (prefers-color-scheme: dark) {{
      .card {{ fill: #161b22; stroke: #3d444d; }}
      .name {{ fill: #f0f6fc; }}
      .summary {{ fill: #b1bac4; }}
    }}
  </style>
  <rect class="card" x="5.5" y="5.5" width="265" height="{height - 11}" rx="20"/>
  <image x="111" y="27" width="54" height="54" xlink:href="{logo_url(item["logoUrl"])}"/>
  <g text-anchor="middle" font-family="{FONT}">
    <text class="name" x="138" y="105" font-size="17" font-weight="600">{name}</text>
{summary}
  </g>
</svg>
"""


def centered(images, spacing="", before=""):
    return '<p align="center">\n  ' + before + (spacing + "\n  ").join(images) + "\n</p>"


def render(profile):
    files = {}
    badges = []
    for index, item in enumerate(profile["badges"], 1):
        filename = f"badge-{index}.svg"
        files[filename] = badge(item)
        badges.append(f'<img src="./{filename}" height="28" alt="{escape(item["text"])}">')

    icons = []
    for item in profile["technologies"]:
        name = escape(item["name"])
        icons.append(f'<img src="{escape(item["logoUrl"])}" height="32" alt="{name}" title="{name}">')
    sections = [centered(badges, "&nbsp;"), centered(icons, "&nbsp;&nbsp;", before="<br>\n  ")]

    categories = [group for group in profile["categories"] if group["items"]]
    if categories:
        sections.append("---")
    for group in categories:
        sections.append(f'<h3 align="center">{escape(group["category"])}</h3>')
        cards = []
        for item in group["items"]:
            project = item["project"]
            if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", project):
                raise ValueError(f"Expected a GitHub repository name, got {project!r}.")
            filename = f"card-{project}.svg"
            if filename in files:
                raise ValueError(f"Duplicate project: {project}")
            files[filename] = card(item)
            alt = escape(f'{item["name"]} — {item["description"]}')
            cards.append(f'<a href="https://github.com/chrisquices/{project}">'
                         f'<img src="./{filename}" width="276" alt="{alt}"></a>')
        sections.append(centered(cards))

    files["README.md"] = "\n\n".join(sections) + "\n"
    return files


def profile_changed(profile):
    previous = os.environ["BEFORE"]
    if not previous.strip("0"):
        return True
    paths = [str(PROFILE.parent.relative_to(ROOT))]
    for group in profile["categories"]:
        for item in group["items"]:
            logo = item["logoUrl"]
            if not logo.startswith("https://"):
                paths.append(str((ROOT / logo).resolve().relative_to(ROOT)))
    return bool(subprocess.check_output(
        ["git", "--literal-pathspecs", "diff", "--name-only", previous,
         os.environ["GITHUB_SHA"], "--", *paths], cwd=ROOT
    ))


def publish(files):
    # Only Git's objects and refs touch disk. No profile directory or working tree is created.
    with tempfile.TemporaryDirectory(prefix="publish-github-profile-") as directory:
        def git(*args, data=None):
            return subprocess.check_output(["git", *args], cwd=directory, input=data, text=True).strip()

        git("init", "--quiet", "--bare", "--initial-branch=main")
        git("fetch", "--quiet", "--no-tags", "--depth=1", REMOTE, "refs/heads/main")
        parent = git("rev-parse", "FETCH_HEAD")
        for path in git("ls-tree", "-r", "--name-only", parent).splitlines():
            if path != "README.md" and not re.fullmatch(r"(?:badges/|cards/|badge-|card-)[^/]+\.svg", path):
                raise ValueError(f"Refusing to remove an unrelated profile file: {path}")

        entries = []
        for name, content in sorted(files.items()):
            blob = git("hash-object", "-w", "--stdin", data=content)
            entries.append(f"100644 blob {blob}\t{name}\n")
        tree = git("mktree", data="".join(entries))
        if tree == git("rev-parse", f"{parent}^{{tree}}"):
            print("Profile is already up to date.")
            return
        commit = git("-c", "user.name=chrisquices", "-c", "user.email=chrisquices@users.noreply.github.com",
                     "commit-tree", tree, "-p", parent, "-m", "Update GitHub profile")
        git("push", "--no-follow-tags", REMOTE, f"{commit}:refs/heads/main")
        print("Published https://github.com/chrisquices/chrisquices")


if __name__ == "__main__":
    if len(sys.argv) != 1:
        sys.exit("Usage: python3 workflows/publish-github-profile/publish.py")
    try:
        profile = json.loads(PROFILE.read_text(encoding="utf-8"))
        if not ACTIONS or profile_changed(profile):
            publish(render(profile))
    except (KeyError, TypeError, ValueError, OSError, ElementTree.ParseError, subprocess.CalledProcessError) as error:
        sys.exit(f"Profile publication failed: {error}")
