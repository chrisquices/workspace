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
    # GitHub renders the diagram as an image, so it must carry its own logos.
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


def row(items, columns, padding):
    cards = [(item, textwrap.wrap(item["description"], columns)) for item in items]
    return cards, padding + 19 * max(len(lines) for _, lines in cards)


def summary(lines, x, y):
    return "\n".join(f'<text class="summary" x="{x}" y="{y + 19 * i}">{escape(line)}</text>'
                     for i, line in enumerate(lines))


def section_label(label, top):
    return f'<text class="section" x="-410" y="{top - 16}" text-anchor="start">{escape(label)}</text>'


def app_card(item, lines, x, y, height):
    placeholder = item.get("placeholder", False)
    size = 38 if placeholder else 68
    return f"""<g transform="translate({x} {y})">
  <rect class="{'placeholder' if placeholder else 'app'}" x="-142" width="284" height="{height}" rx="24"/>
  <rect class="{'card' if placeholder else 'backplate'}" x="-34" y="18" width="68" height="68" rx="17"/>
  <image x="{-size//2}" y="{52 - size//2}" width="{size}" height="{size}" xlink:href="{logo_url(item['logoUrl'])}"/>
  <text class="name" y="115" font-size="20">{escape(item['name'])}</text>
  {summary(lines, 0, 142)}
</g>"""


def infrastructure_card(item, lines, x, y, height):
    style = "hub" if item.get("highlight") else "card"
    return f"""<g transform="translate({x} {y})">
  <rect class="{style}" x="-124" width="248" height="{height}" rx="19"/>
  <image x="{-35 - 4 * len(item['name'])}" y="21" width="48" height="48" xlink:href="{logo_url(item['logoUrl'])}"/>
  <text class="name" x="29" y="51" font-size="18">{escape(item['name'])}</text>
  {summary(lines, 0, 93)}
</g>"""


def tool_card(item, lines, x, y, height):
    return f"""<g transform="translate({x} {y})" text-anchor="start">
  <rect class="tool" width="376" height="{height}" rx="16"/>
  <image x="18" y="{height/2 - 21:g}" width="42" height="42" xlink:href="{logo_url(item['logoUrl'])}"/>
  <text class="name" x="75" y="34">{escape(item['name'])}</text>
  {summary(lines, 75, 58)}
</g>"""


def connector(path, arrow=False):
    marker = ' marker-end="url(#arrow)"' if arrow else ""
    return f'<path class="wire" d="{path}"{marker}/>'


def diagram(profile):
    # The vertical centerline is x=0. Each tool pair adds one branch and one row.
    margin = 10
    gap = 16
    labels = profile["labels"]
    apps, app_height = row(profile["apps"], 25, 142)
    middle, middle_height = row(profile["infrastructure"], 28, 103)
    if len(middle) != 3:
        raise ValueError("Expected a central workspace and one infrastructure card on each side.")
    width = max(840, len(apps) * 332)
    app_top = margin + 30
    fork = app_top + app_height + 32
    top = fork + 28
    bottom = top + middle_height
    parts = [section_label(labels["apps"], app_top), connector(f"M0 {top}V{fork}")]
    for i, (item, lines) in enumerate(apps):
        x = (2 * i + 1 - len(apps)) * 166
        parts.append(app_card(item, lines, x, app_top, app_height))
        end = x - 14 if x > 0 else x + 14
        bend = f"H{end}Q{x} {fork} {x} {fork-14}" if x else ""
        parts.append(connector(f"M0 {fork}{bend}V{fork-24}", arrow=True))
    parts.append(f'<circle class="joint" cy="{fork}" r="4"/>')

    parts.append(section_label(labels["infrastructure"], top))
    for x, (item, lines) in zip((-286, 0, 286), middle):
        parts.append(infrastructure_card(item, lines, x, top, middle_height))
    for side in (-1, 1):
        parts.append(connector(f"M{155*side} {top + middle_height/2:g}H{131*side}", arrow=True))

    y = bottom
    tools = profile["tools"]
    if tools:
        y += 52
        parts.append(section_label(labels["tools"], y))
    for i in range(0, len(tools), 2):
        if i:
            y += gap
        pair, height = row(tools[i:i+2], 38, 62)
        center = y + height/2
        for x, (item, lines) in zip((-410, 34), pair):
            parts.append(tool_card(item, lines, x, y, height))
        parts.append(connector(f"M-34 {center:g}H{34 if len(pair) == 2 else 0}"))
        parts.append(f'<circle class="joint" cy="{center:g}" r="4"/>')
        y += height
    if tools:
        parts.insert(0, connector(f"M0 {center:g}V{bottom+10}", arrow=True))
    height = y + margin
    description = " ".join(f"{item['name']}: {item['description']}" for item in projects(profile))
    drawing = "\n".join(parts)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
    width="{width}" height="{height}" viewBox="{-width//2} 0 {width} {height}" role="img" aria-labelledby="title desc"
    font-family="{FONT}" font-size="17" text-anchor="middle">
  <title id="title">Apps, development, automation and agent tools</title>
  <desc id="desc">{escape(description)}</desc>
  <style>
    .app, .tool, .placeholder {{ fill: #fff; stroke: #d1d9e0; }}
    .app {{ stroke: #abc9ee; }}
    .placeholder {{ stroke-dasharray: 5 5; stroke: #8c959f; }}
    .backplate {{ fill: #1a3049; }}
    .card {{ fill: #f6f8fa; stroke: #d1d9e0; }}
    .hub {{ fill: #eaf4ff; stroke: #54a3f7; stroke-width: 1.5; }}
    .section {{ fill: #0969da; font-size: 13px; font-weight: 600; letter-spacing: .5px; }}
    .name {{ fill: #1f2328; font-weight: 600; }}
    .summary {{ fill: #505c69; font-size: 14px; }}
    .wire, .head {{ fill: none; stroke: #5799d7; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }}
    .joint {{ fill: #fff; stroke: #2679cc; stroke-width: 2; }}
    @media (prefers-color-scheme: dark) {{
      .app, .tool, .placeholder {{ fill: #0d1117; stroke: #3d444d; }}
      .app {{ stroke: #375575; }}
      .placeholder {{ stroke: #656c76; }}
      .card {{ fill: #161b22; stroke: #3d444d; }}
      .hub {{ fill: #11253c; stroke: #58a6ff; }}
      .section {{ fill: #79c0ff; }}
      .name {{ fill: #f0f6fc; }}
      .summary {{ fill: #b1bac4; }}
      .joint {{ fill: #0d1117; stroke: #79c0ff; }}
    }}
  </style>
  <defs>
    <marker id="arrow" orient="auto" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" refX="10" refY="6">
      <path class="head" d="M5 1L10 6 5 11"/>
    </marker>
  </defs>
{drawing}
</svg>
"""


def projects(profile):
    return profile["apps"] + profile["infrastructure"] + profile["tools"]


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

    files["workspace.svg"] = diagram(profile)
    sections.append("---")
    sections.append(centered(['<img src="./workspace.svg" alt="Workspace connects Paragon, a personal automation toolkit, to agent and CLI tools.">']))

    # GitHub does not expose individual links inside an embedded SVG.
    links = {}
    for item in projects(profile):
        if "project" not in item:
            continue
        project = item["project"]
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", project):
            raise ValueError(f"Expected a GitHub repository name, got {project!r}.")
        if project in links:
            raise ValueError(f"Duplicate project: {project}")
        links[project] = (f'<a href="https://github.com/chrisquices/{project}" title="{escape(item["description"])}">'
                          f'{escape(item["name"])}</a>')
    if links:
        ordered = [links[key] for key in sorted(links)]
        sections.append(centered([" · ".join(ordered[i:i+5]) for i in range(0, len(ordered), 5)], "<br>"))

    files["README.md"] = "\n\n".join(sections) + "\n"
    return files


def profile_changed(profile):
    previous = os.environ["BEFORE"]
    if not previous.strip("0"):
        return True
    paths = [str(PROFILE.parent.relative_to(ROOT))]
    for item in projects(profile):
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
            if path not in files and not re.fullmatch(r"(?:badge-\d+|card-[A-Za-z0-9._-]+)\.svg", path):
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
