"""Render the project README from contract data without reading the previous README."""

from html import escape
import sys


def code(command):
    return f"```bash\n{command}\n```"


def details(title, content):
    return f"<details>\n<summary><strong>{escape(title)}</strong></summary>\n\n{content}\n\n</details>"


def flags(options):
    return "\n".join(f"- `--{o['name']}` ({o['type']}) — {o['description']}" for o in options)


def render(data):
    meta = data["metadata"]
    commands = data["commands"]
    run = commands["run"]
    from generate_contract import format_example
    samples = data.get("examples", [])
    title = escape(meta["title"])
    header = [f'<h1 align="center">{title}</h1>', '<br />',
              f'<div align="center">\n    <img src="./src/img/logo.svg" alt="{title}" height="100">\n</div>',
              '<br />']
    intro = ['<p align="center">', '    ' + escape(meta["description"])]
    if meta.get("tech_stack"):
        intro.extend(['    <br />'] * 3)
        for badge in meta["tech_stack"]:
            intro.append(f'    <img height="32" src="{escape(badge["image"])}" alt="{escape(badge["label"])}" />')
    header.append("\n".join(intro + ["</p>"]))

    sections = []
    current = []
    links = []

    def section(name):
        nonlocal current
        links.append(f'<a href="#{len(sections)+1}-{name.lower().rstrip("?").replace(" ", "-")}">{name}</a>')
        current = [f"## {len(sections)+1}. {name}"]
        sections.append(current)

    def subsection(name):
        number = 1 + sum(line.startswith("### ") for line in current)
        current.append(f"### {len(sections)}.{number} {name}")

    introduction = f"What is {title[:1].upper()}{title[1:]}?"
    section(introduction)
    intro_anchor = introduction.lower().rstrip("?").replace(" ", "-")
    if meta.get("long_description"):
        current.append(meta["long_description"])
    previews = meta.get("screenshots-and-previews", [])
    if previews:
        def row(values):
            return "| " + " | ".join(values) + " |"
        current.append("\n".join([row(p["label"] for p in previews),
                                      row([":---:"] * len(previews)),
                                      row(f'![{p["alt"]}]({p["image"]})' for p in previews)]))

    requirements = meta.get("requirements", {})
    if requirements:
        section("Requirements")
        for key, label in (("run", f"Running {title}"), ("build", "Building from source")):
            if requirements.get(key):
                subsection(label)
                current.append("\n".join("- " + item for item in requirements[key]))
    if meta.get("how-to-install"):
        section("Installation")
        current.extend([meta["how-to-install"], code("chmod +x " + run["command"] + "\n" + commands["help"]["command"])])

    section("Usage")
    current.append("Run the examples from the project folder. Replace the sample paths with your own.")
    subsection("Commands")
    for spec in commands.values():
        current.extend([spec["description"], code(spec["command"])])
    options = data.get("options", [])
    common = [o for o in options if "name" in o]
    groups = [o for o in options if "when-type" in o]
    if common or groups:
        subsection("Parameters")
    if common:
        label = "Shared parameters" if groups else "Parameters"
        current.append(details(label, flags(common)))
    for group in groups:
        label = "--type " + group["when-type"]
        if group.get("allowed-output-formats"):
            label += " → " + ", ".join(group["allowed-output-formats"])
        current.append(details(label, flags(group["options"])))
    if samples:
        subsection("Examples")
        for sample in samples:
            body = code(format_example(data, sample))
            if sample.get("image"):
                body = f'![{sample["title"]}]({sample["image"]})\n\n' + body
            current.append(details(sample["title"], body))
    section("Building the Binary")
    build = commands["build"]
    current.extend([build["description"], code("\n".join([*meta.get("how-to-build-the-binary", []), build["command"]]))])
    if meta.get("how-to-build-the-binary"):
        current.insert(1, "Start in the workspace root and install the dependencies before building.")

    header.extend(['<br />', '<p align="center">\n    ' + ' ·\n    '.join(links) + '\n</p>', '<br />'])
    divider = "\n\n---\n\n"
    return ("\n\n".join(header) + "\n\n" + divider.join("\n\n".join(s) for s in sections)
            + divider + f"[Back to top ↑](#1-{intro_anchor})\n")


def generate(data, project):
    (project / "README.md").write_text(render(data), encoding="utf-8")


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    from generate_contract import Contract, PROJECT
    generate(Contract().document, PROJECT)
