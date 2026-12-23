# Enforce CLI Project

Check one CLI project, apply available fixes automatically and report remaining violations.

The rules and command contract are in place. The executable is still in development.

## Usage

Once built, run the executable from this project’s root. Pass the path to a CLI project directly inside `workspace/projects/`.

```sh
./dist/enforce-cli-project --project "../cli-sneakpeek"
```

To check the enforcer itself, pass its own folder.

```sh
./dist/enforce-cli-project --project "../cli-enforce-cli-project"
```

Fixes are always enabled. The command can change files in the selected project.

## Source

- [contract.yaml](contract.yaml) defines the command and its required argument.
- [Rules](src/tools/rules/) each enforce one requirement.
- [Helpers](src/tools/helpers/) provide shared code for the rules.
