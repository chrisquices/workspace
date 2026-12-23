"""Read literal dependencies and registration data without loading the tools being checked."""

import ast
from functools import lru_cache
import json
import os
from pathlib import Path
import shlex
import subprocess

from helpers.documents import location
from helpers.manifests import manifest
from helpers.paths import descendants, folders, is_file, kebab


def runner_links(path):
    # Only the runner's own directory is known. Project paths and computed arguments are not.
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        try:
            words = shlex.split(line, comments=True)
        except ValueError:
            continue  # Multiline shell expressions are outside this static check.
        for word in words:
            value = word.partition("=")[2] if word.startswith("--") and "=" in word else word
            for prefix in ("$here/", "${here}/", "$(dirname -- $0)/", "$(dirname $0)/"):
                if value.startswith(prefix) and not any(char in value[len(prefix):] for char in "$*?"):
                    yield number, value[len(prefix):], False


def python_links(path, tool):
    tree = ast.parse(path.read_bytes(), filename=str(path))
    helper_root = tool
    # Recognize a sibling tool's helpers without executing the importing script.
    for statement in tree.body:
        if not isinstance(statement, ast.Assign) or ast.unparse(statement.targets[0]) != "HELPER_ROOT":
            continue
        value = statement.value
        if (isinstance(value, ast.BinOp) and isinstance(value.op, ast.Div)
                and ast.unparse(value.left) == "TOOL.parent" and isinstance(value.right, ast.Constant)
                and isinstance(value.right.value, str) and kebab(value.right.value)):
            helper_root = tool.parent / value.right.value

    for node in ast.walk(tree):
        # TOOL / "config/file" is the Python equivalent of "$here/config/file" in a runner.
        if (isinstance(node, ast.BinOp) and isinstance(node.op, ast.Div)
                and isinstance(node.left, ast.Name) and node.left.id == "TOOL"
                and isinstance(node.right, ast.Constant) and isinstance(node.right.value, str)
                and "/" in node.right.value):
            yield node.lineno, os.path.relpath(tool / node.right.value, path.parent), False
            continue
        if isinstance(node, ast.ImportFrom) and node.module == "helpers":
            modules = ["helpers." + name.name for name in node.names if name.name != "*"]
        elif isinstance(node, ast.ImportFrom) and node.module:
            modules = [node.module]
        elif isinstance(node, ast.Import):
            modules = [item.name for item in node.names]
        else:
            continue
        for module in modules:
            if module.startswith("helpers."):
                target = helper_root.joinpath(*module.split(".")).with_suffix(".py")
                yield node.lineno, os.path.relpath(target, path.parent), False


def inspect_files(command, files):
    if not files:
        return {}
    result = subprocess.run(command, input=json.dumps(files), text=True, capture_output=True,
                            env={**os.environ, "NODE_OPTIONS": ""}, errors="replace")
    if result.returncode:
        raise RuntimeError(f"Could not inspect tooling with {command[0]}. "
                           f"{(result.stderr or result.stdout).strip()[:500]}")
    return {Path(name): data or {} for name, data in json.loads(result.stdout).items()}


@lru_cache(maxsize=1)
def sources(workspace):
    facts = {}
    javascript, php = [], []
    for tool in folders(workspace / "tooling"):
        for path in descendants(tool):
            if not is_file(path) or path.name == ".gitkeep":
                continue
            facts[path] = {}
            if path.suffix in (".js", ".mjs", ".cjs"):
                javascript.append(str(path))
            elif path.suffix in (".php", ".neon"):
                php.append(str(path))
            elif path.suffix == ".py":
                try:
                    facts[path]["links"] = list(python_links(path, tool))
                except SyntaxError as error:
                    facts[path] = {"error": error.msg, "line": error.lineno}
            elif path == tool / "run.sh":
                facts[path]["links"] = list(runner_links(path))
    helpers = Path(__file__).parent
    facts.update(inspect_files(["node", helpers / "javascript-references.js"], javascript))
    # Linux loads the tokenizer and PHAR extensions from the PHP configuration.
    facts.update(inspect_files(["php", "-d", "auto_prepend_file=", "-d", "auto_append_file=",
                                helpers / "php-references.php"], php))
    return facts


def alias_path(imports, name):
    if not isinstance(imports, dict):
        return None
    exact = imports.get(name)
    if isinstance(exact, str) and exact.startswith("./"):
        return Path(exact)
    for key in sorted(imports, key=len, reverse=True):
        value = imports[key]
        if not isinstance(value, str) or not value.startswith("./"):
            continue
        if key.endswith("/*") and name.startswith(key[:-1]):
            return Path(value.replace("*", name.removeprefix(key[:-1])))
    return None


def references(workspace):
    imports = (manifest(workspace, "package.json") or {}).get("imports")
    for source, facts in sources(workspace).items():
        for line, name, allow_directory in facts.get("links", ()):
            if name.startswith("#"):
                relative = alias_path(imports, name)
            else:
                relative = location(workspace, source, Path(name))
            yield source, line, name, relative, allow_directory


def undeclared_packages(workspace, filename, sections, extensions):
    data = manifest(workspace, filename)
    if data is None:
        return  # A separate rule reports missing or invalid manifests.
    declared = {data.get("name")} if isinstance(data.get("name"), str) else set()
    for section in sections:
        packages = data.get(section)
        if isinstance(packages, dict):
            declared.update(name for name, version in packages.items() if isinstance(version, str) and version.strip())

    # Report each missing package once, at its first use.
    reported = set()
    for source, facts in sources(workspace).items():
        if source.suffix not in extensions:
            continue
        for line, package in facts.get("packages", ()):
            if package not in declared and package not in reported:
                reported.add(package)
                yield source, line, package


@lru_cache(maxsize=1)
def reachable(workspace):
    """Follow the runners through their scripts, configuration files and literal includes."""
    edges = {}
    for source, _, _, relative, _ in references(workspace):
        if relative is not None:
            edges.setdefault(source, set()).add(workspace / relative)
    pending = [tool / "run.sh" for tool in folders(workspace / "tooling")]
    reached = set()
    while pending:
        path = pending.pop()
        if path not in reached:
            reached.add(path)
            pending.extend(edges.get(path, ()))
    return reached
