# Enforce CLI Project

Check one CLI project and report violations as JSON. The source runner is read-only. Automatic fixes and the standalone build are still in development.

## Run from source

From the workspace root, install the dependencies once with Python 3.9+ and Node.js 26.

```sh
python3 -m pip install --target vendor/cli-projects -r projects/cli-enforce-cli-project/src/helpers/requirements.txt
npm ci --ignore-scripts
```

From the enforcer project folder, pass the path to a CLI project directly inside `workspace/projects/`.

```sh
./src/enforce-cli-project --project "../cli-sneakpeek"
./src/enforce-cli-project --project "../cli-enforce-cli-project"
```

Use `--help` for usage or `--describe` for the full contract. A clean check exits with 0. Violations or incomplete checks return 1. The report groups skipped rules by reason.

## Built projects

Without `dist/`, the runner skips binary and behavior checks. When a build exists, the runner inspects the file but only launches it if `CLI_TRUSTED_BINARY` matches its absolute path. For a trusted local build, set this variable for one invocation.

```sh
CLI_TRUSTED_BINARY="$(cd ../cli-sneakpeek && pwd -P)/dist/sneakpeek" ./src/enforce-cli-project --project "../cli-sneakpeek"
```

## Source

- [contract.yaml](contract.yaml) defines the command and its required argument.
- [Rules](src/rules/) each enforce one requirement.
- [Helpers](src/helpers/) provide shared code for the rules.
