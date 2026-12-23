"""Render the project README from contract data without reading the previous README."""

from html import escape
import shlex
import sys


def code(command):
    return f"```bash\n{command}\n```"


def details(title, content):
    return f"<details>\n<summary><strong>{escape(title)}</strong></summary>\n\n{content}\n\n</details>"


def example(command, sample):
    line = shlex.quote(command)
    for token in shlex.split(sample["arguments"]):
        word = shlex.quote(token)
        if token.startswith("--") and len(line.rsplit("\n", 1)[-1]) > 55:
            line += " \\\n   "
        line += " " + word
    return code(line)


def flags(options):
    return "\n".join(f"- `--{o['name']}` ({o['type']}) — {o['description']}" for o in options)


def render(data):
    meta = data["metadata"]
    docs = data.get("documentation", {})
    commands = data["commands"]
    run = commands["run"]
    samples = run.get("examples", [])
    title = escape(meta["title"])
    header = [f'<h1 align="center">{title}</h1>', '<br />',
              f'<div align="center">\n    <img src="./src/img/logo.svg" alt="{title}" height="100">\n</div>',
              '<br />']
    intro = ['<p align="center">', '    ' + escape(meta["description"])]
    if docs.get("badges"):
        intro.extend(['    <br />'] * 3)
        icons = [
            f'<a href="{escape(b["link"])}"><img height="24" align="absmiddle" '
            f'src="{escape(b["image"])}" alt="" /> {escape(b["label"])}</a>'
            for b in docs["badges"]
        ]
        intro.append("    " + " &emsp; ".join(icons))
    header.append("\n".join(intro + ["</p>"]))

    sections = []
    current = []
    links = []

    def section(name):
        nonlocal current
        links.append(f'<a href="#{len(sections)+1}-{name.lower().replace(" ", "-")}">{name}</a>')
        current = [f"## {len(sections)+1}. {name}"]
        sections.append(current)

    def subsection(name):
        number = 1 + sum(line.startswith("### ") for line in current)
        current.append(f"### {len(sections)}.{number} {name}")

    section("Overview")
    if docs.get("overview"):
        current.append(docs["overview"])
    previews = docs.get("previews", [])
    if previews:
        def row(values):
            return "| " + " | ".join(values) + " |"
        current.append("\n".join([row(p["label"] for p in previews),
                                      row([":---:"] * len(previews)),
                                      row(f'![{p["alt"]}]({p["image"]})' for p in previews)]))
    if samples:
        subsection("Quick start")
        current.extend([samples[0]["title"], example(run["command"], samples[0])])

    requirements = docs.get("requirements", {})
    if requirements:
        section("Requirements")
        for key, label in (("run", f"Running {title}"), ("build", "Building from source")):
            if requirements.get(key):
                subsection(label)
                current.append("\n".join("- " + item for item in requirements[key]))
    if docs.get("installation"):
        section("Installation")
        current.extend([docs["installation"], code("chmod +x " + run["command"] + "\n" + run["command"] + " --help")])

    section("Usage")
    current.append(run["description"])
    if len(samples) > 1:
        subsection("Examples")
        for sample in samples[1:]:
            body = example(run["command"], sample)
            if sample.get("image"):
                body = f'![{sample["title"]}]({sample["image"]})\n\n' + body
            current.append(details(sample["title"], body))
    subsection("Parameters")
    common = [o for o in data["options"] if "name" in o]
    if common:
        current.append(flags(common))
    for group in data["options"]:
        if "when-type" in group:
            label = "--type " + group["when-type"]
            if group.get("allowed-output-formats"):
                label += " → " + ", ".join(group["allowed-output-formats"])
            current.append(details(label, flags(group["options"])))
    subsection("Commands")
    current.append(code(run["command"] + " --help\n" + run["command"] + " --describe"))
    for name, spec in commands.items():
        if name not in ("run", "build"):
            current.extend([spec["description"], code(spec["command"])])
            for item in spec.get("examples", []):
                current.append(details(item["title"], example(spec["command"], item)))
    if docs.get("output"):
        subsection("Output")
        current.append(docs["output"])
    if docs.get("updating"):
        section("Updating")
        current.append(docs["updating"])
    section("Building the Binary")
    build = commands["build"]
    current.extend([build["description"], code("\n".join([*docs.get("build-setup", []), build["command"]]))])
    for item in build.get("examples", []):
        current.append(details(item["title"], example(build["command"], item)))

    header.extend(['<br />', '<p align="center">\n    ' + ' ·\n    '.join(links) + '\n</p>', '<br />'])
    divider = "\n\n---\n\n<br>\n<br>\n\n"
    return ("\n\n".join(header) + "\n\n" + divider.join("\n\n".join(s) for s in sections)
            + divider + "[Back to overview ↑](#1-overview)\n")


def generate(data, project):
    (project / "README.md").write_text(render(data), encoding="utf-8")


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    from generate_contract import Contract, PROJECT
    generate(Contract().document, PROJECT)
