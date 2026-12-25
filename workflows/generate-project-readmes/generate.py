"""Generate project READMEs from their contracts."""

from html import escape
from pathlib import Path
import argparse
import re
import shlex
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "vendor/pyyaml"))
try:
    import yaml
except ImportError:
    sys.exit("Install PyYAML to generate project READMEs.")


class ContractLoader(yaml.SafeLoader):
    pass


ContractLoader.add_constructor("!jsonata", ContractLoader.construct_scalar)


def format_example(data, sample):
    command = data["commands"][sample["command"]]["command"]
    words = shlex.split(command)
    if sample.get("subcommand"):
        words.append(sample["subcommand"])
    words.extend(sample.get("operands", []))
    lines = [shlex.join(words)]
    for name, value in sample.get("arguments", {}).items():
        if not re.fullmatch("[a-z][a-z0-9-]*", name) or not isinstance(value, (str, bool, int, float)):
            raise ValueError(f"Invalid argument in {sample['title']}: {name}")
        text = str(value).lower() if isinstance(value, bool) else str(value)
        lines.append(f"    --{name} {shlex.quote(text)}")
    return " \\\n".join(lines)


def code(command):
    return f"```bash\n{command}\n```"


def details(title, content):
    return f"<details>\n<summary><strong>{escape(title)}</strong></summary>\n\n{content}\n\n</details>"


def flags(options):
    return "\n".join(f"- `--{o['name']}` ({o['type']}) — {o['description']}" for o in options)


def render_library(data):
    meta = data["metadata"]
    commands = data["commands"]
    return (f'# {meta["title"]}\n\n{meta["description"]}\n\n'
            '## Build\n\nRun from the library directory.\n\n'
            f'```sh\n{commands["install"]["command"]}\n{commands["build"]["command"]}\n```\n\n'
            f'{meta["long_description"]}\n\n## Usage\n\n{data["usage"].strip()}\n')


def render(data):
    meta = data["metadata"]
    commands = data["commands"]
    run = commands["run"]
    samples = data["examples"]
    if not any(sample["command"] == "run" and any(sample.get(key) for key in ("subcommand", "operands", "arguments"))
               for sample in samples):
        raise ValueError("A concrete run example is required.")
    for name in ("build", "run", "help", "describe"):
        if not commands[name]["command"].strip() or not commands[name]["description"].strip():
            raise ValueError(f"Incomplete command: {name}")
    for key in ("title", "description", "long_description", "how-to-install"):
        if not meta[key].strip():
            raise ValueError(f"Empty metadata.{key}")
    title = escape(meta["title"])
    header = [f'<h1 align="center">{title}</h1>', '<br />',
              f'<div align="center">\n    <img src="./src/img/logo.svg" alt="{title}" height="100">\n</div>',
              '<br />']
    intro = ['<p align="center">', '    ' + escape(meta["description"])]
    if not meta["tech_stack"]:
        raise ValueError("At least one technology badge is required.")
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
    current.append(meta["long_description"])
    previews = meta.get("screenshots-and-previews", [])
    if previews:
        def row(values):
            return "| " + " | ".join(values) + " |"
        current.append("\n".join([row(p["label"] for p in previews),
                                      row([":---:"] * len(previews)),
                                      row(f'![{p["alt"]}]({p["image"]})' for p in previews)]))

    requirements = meta["requirements"]
    section("Requirements")
    for key, label in (("run", f"Running {title}"), ("build", "Building from source")):
        if not requirements[key] or not all(item.strip() for item in requirements[key]):
            raise ValueError(f"Missing {key} requirements.")
        subsection(label)
        current.append("\n".join("- " + item for item in requirements[key]))
    section("Installation")
    current.extend([meta["how-to-install"], code("chmod +x " + run["command"] + "\n" + commands["help"]["command"])])

    section("Usage")
    subsection("Commands")
    for spec in commands.values():
        current.extend([spec["description"], code(spec["command"])])
    options = data["options"]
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
    subsection("Examples")
    for sample in samples:
        body = code(format_example(data, sample))
        if sample.get("image"):
            body = f'![{sample["title"]}]({sample["image"]})\n\n' + body
        current.append(details(sample["title"], body))
    section("Building the Binary")
    build = commands["build"]
    current.extend([build["description"], code("\n".join([*meta.get("how-to-build-the-binary", []), build["command"]]))])
    header.extend(['<br />', '<p align="center">\n    ' + ' ·\n    '.join(links) + '\n</p>', '<br />'])
    divider = "\n\n---\n\n"
    return ("\n\n".join(header) + "\n\n" + divider.join("\n\n".join(s) for s in sections)
            + divider + f"[Back to top ↑](#1-{intro_anchor})\n")


def generate(project):
    source = project / "contract.yaml"
    target = project / "README.md"
    if project.is_symlink() or source.is_symlink() or target.is_symlink():
        sys.exit(f"Refusing to follow a symlink in {project}")
    try:
        data = yaml.load(source.read_text(encoding="utf-8"), Loader=ContractLoader)
        content = (render_library(data) if project.name.startswith("lib-") else render(data)).encode()
    except (OSError, ValueError, TypeError, KeyError, AttributeError, yaml.YAMLError) as error:
        raise SystemExit(f"{source}: {error}") from error
    if target.exists() and target.read_bytes() == content:
        return
    with tempfile.NamedTemporaryFile(dir=project, delete=False) as output:
        output.write(content)
    temp = Path(output.name)
    temp.chmod(0o644)
    temp.replace(target)
    print(f"Updated projects/{project.name}/README.md")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workspace", type=Path, default=ROOT)
    projects = parser.parse_args().workspace.resolve() / "projects"
    if projects.is_symlink():
        sys.exit("Refusing to follow a symlink at projects")
    for project in sorted(projects.iterdir()):
        if not project.name.startswith(".") and project.is_dir():
            generate(project)
