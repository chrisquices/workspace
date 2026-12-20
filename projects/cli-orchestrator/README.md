# CLI Orchestrator

Orchestrator checks one CLI project per run. Its [global schema](cli-contract.schema.yaml) defines the structure of a project's `contract.yaml`. The [command grammar](command-line.json) defines flag spelling, value syntax and command formatting. Both files load locally.

## Running the linter

Use Python 3.9 or newer with the packages in [requirements.txt](requirements.txt). Git inspects tracked files. Ruby Psych checks YAML comments. Binary checks use the macOS command line tools. A full run invokes the project's built executable for help and invalid options, so run it on trusted builds.

From `cli-orchestrator/`, check a built CLI in the current Projects layout.

```bash
python3 run-lint.py \
  --project "../../../cli-supermotion"
```

To check just the contract and its examples before a binary exists, select the rule by name.

```bash
python3 run-lint.py \
  --project "../../../cli-sneakpeek" \
  --rule "cli.source.contract.require-valid-schema"
```

Use `--describe` to list the discovered rules and their descriptions. A full run checks every CLI rule once and exits with a nonzero status if any fail.

## Writing rules

Keep one check per file in [rules/](rules/). The filename is `scope.domain.subject.action.py`. Use lowercase kebab-case segments and an action starting with `require-` or `ban-`. The filename without `.py` is the rule ID. There are no priority suffixes or registration lists.

Each rule has a module description and a `check` function. A CLI rule receives the project root as a path. It can return a short success message or raise `ValueError` to report a violation. Orchestrator checks its own rule filenames during discovery. Shared code belongs in [helpers/](helpers/).

## Command formatting

Every flag has one long spelling of at least two characters after the double dash. Only `--help` and `--describe` take no value. Put one flag on each line, indent two spaces and end each continued line with a space and backslash. Double-quote strings and paths. Leave numbers and booleans unquoted.

To check one written command without running it, pass the original text in a file.

```bash
python3 run-lint.py \
  --project "../../../cli-sneakpeek" \
  --command-file "command.txt"
```

For arguments the shell has already parsed, append `--` and the arguments after the project path. This checks values and flag combinations. Only the original text retains quotes and line breaks.
