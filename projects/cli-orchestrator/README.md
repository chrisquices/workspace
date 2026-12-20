# CLI Orchestrator

Orchestrator scans the immediate directories in `workspace/projects/` whose names start with `cli-`. It skips its own directory and symbolic links. The scan starts beside Orchestrator regardless of the working directory. An empty scan succeeds.

## Running the linter

Use Python 3.9 or newer with the packages in [lint/requirements.txt](lint/requirements.txt). Git inspects tracked files. Ruby Psych checks YAML comments. Binary checks use the macOS command line tools. A full run invokes the project's built executable for help and invalid options, so run it on trusted builds.

Run `python3 lint/run-lint.py` from this directory with no arguments. Each discovered project gets one run of each CLI rule. A failed check sets a nonzero exit status after all projects have been checked.

Use `--describe` to list the discovered rules and `--rule` with a full dotted name to apply a single rule across the same projects.

## Writing rules

Keep one check per file in [lint/rules/](lint/rules/). The filename is `scope.domain.subject.action.py`. Use lowercase kebab-case segments and an action starting with `require-` or `ban-`. The filename without `.py` is the rule ID. There are no priority suffixes or registration lists.

Each rule has a module description and a `check` function. A CLI rule receives the project root as a path. It can return a short success message or raise `ValueError` to report a violation. Orchestrator checks its own rule filenames during discovery. Shared lint code belongs in [lint/helpers/](lint/helpers/).

## Command formatting

Every flag has one long spelling of at least two characters after the double dash. Only `--help` and `--describe` take no value. Put one flag on each line, indent two spaces and end each continued line with a space and backslash. Double-quote strings and paths. Leave numbers and booleans unquoted.

The [global schema](cli-contract.schema.yaml) defines the structure of each project's `contract.yaml`. The [command grammar](command-line.json) defines flag spelling, value syntax and formatting. Both files load locally.

To validate a single command separately, invoke the runner from the directory containing its `contract.yaml`. Supply the original text via `--command-file` to check formatting, or pass already parsed arguments after `--` to check values and flag combinations. Neither form scans for projects or launches the command.
