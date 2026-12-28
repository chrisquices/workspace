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
    lines = [command]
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


def flags(options, indent=""):
    lines = []
    for entry in options:
        if "name" in entry:
            lines.append(f"{indent}- `--{entry['name']}` ({entry['type']}) — {entry['description']}")
        else:
            lines.append(f"{indent}- When `{condition(entry)}`, also supply")
            lines.append(flags(entry["options"], indent + "  "))
    return "\n".join(lines)


def condition(group):
    key = next(k for k in group if k.startswith("when-"))
    value = group[key]
    return "--" + key[5:] + " " + (str(value).lower() if isinstance(value, bool) else value)


def render(data):
    meta = data["metadata"]
    cli = meta["id"].startswith("urn:cli-")
    commands = data.get("commands", {})
    samples = data.get("examples", [])
    options = data.get("options", [])
    usage = data.get("usage", "").strip()
    for key in ("title", "description", "long-description", "how-to-install"):
        if not meta[key].strip():
            raise ValueError(f"Empty metadata.{key}")
    title = escape(meta["title"])
    header = [f'<h1 align="center">{title}</h1>', '<br />']
    if cli:
        header.extend([f'<div align="center">\n    <img src="./src/img/logo.svg" alt="{title}" height="100">\n</div>',
                       '<br />'])
    intro = ['<p align="center">', '    ' + escape(meta["description"])]
    if meta["tech-stack"]:
        intro.extend(['    <br />'] * 3)
    for badge in meta["tech-stack"]:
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
    current.append(meta["long-description"])
    previews = meta["screenshots-and-previews"]
    if previews:
        def row(values):
            return "| " + " | ".join(values) + " |"
        current.append("\n".join([row(p["label"] for p in previews),
                                      row([":---:"] * len(previews)),
                                      row(f'![{p["alt"]}]({p["image"]})' for p in previews)]))

    requirements = meta["requirements"]
    if requirements["run"] or requirements["build"]:
        section("Requirements")
    for key, label in (("run", f"Running {title}"), ("build", "Building from source")):
        if not requirements[key]:
            continue
        subsection(label)
        current.append("\n".join("- " + item for item in requirements[key]))
    section("Installation")
    current.append(meta["how-to-install"])
    if cli and "run" in commands and "help" in commands:
        current.append(code("chmod +x " + commands["run"]["command"] + "\n" + commands["help"]["command"]))

    if usage or commands or options or samples:
        section("Usage")
    if usage:
        current.append(usage)
    if commands:
        subsection("Commands")
    for command, spec in commands.items():
        if spec.get("description"):
            current.append(spec["description"])
        current.append(code(spec["command"]))
        if spec.get("options"):
            current.append(details(f"{command} parameters", flags(spec["options"])))
    common = [o for o in options if "name" in o]
    groups = [o for o in options if "options" in o and any(k.startswith("when-") for k in o)]
    if common or groups:
        subsection("Parameters")
    if common:
        label = "Shared parameters" if groups else "Parameters"
        current.append(details(label, flags(common)))
    for group in groups:
        label = condition(group)
        if group.get("allowed-output-formats"):
            label += " → " + ", ".join(group["allowed-output-formats"])
        current.append(details(label, flags(group["options"])) if group["options"]
                       else f"`{label}` takes no additional parameters.")
    if samples:
        subsection("Examples")
    for sample in samples:
        body = code(format_example(data, sample))
        if sample.get("image"):
            body = f'![{sample["title"]}]({sample["image"]})\n\n' + body
        current.append(details(sample["title"], body))
    if cli and "build" in commands:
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
        content = render(data).encode()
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
