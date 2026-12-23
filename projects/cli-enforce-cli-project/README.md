# Enforce CLI Project

Check one CLI project, apply available fixes automatically and report the changes and remaining violations as JSON.

## Standalone executable

Run the Apple Silicon macOS executable from this folder.

```sh
./dist/enforce-cli-project --project "../cli-sneakpeek"
```

Only the executable needs to travel. Python, Node.js, JSONata, the contract and the rules are bundled. Startup extracts the runtime into a private temporary directory. The executable uses macOS codesign for signature checks. The local build is ad hoc signed.

## Source languages

Use `src/main.mm` for the entry point, `.cpp` for ordinary C++ code, `.mm` for Objective-C++ implementations, `.hpp` for C++ headers and `.metal` for shaders. Keep Apple framework imports in Objective-C++ implementations.

The bundled Clang parser inspects syntax in each file. It checks direct Apple framework includes in C++ implementations against the frameworks installed on this Mac. It does not compile the project or require an SDK. Missing headers and conditional code can affect detection.

Build scripts under `src/tools/`, bundled assets under `src/img/`, `src/models/` and `src/runtimes/`, and JSON, YAML, Markdown and text files are outside the application language checks. The current Python enforcer reports its own language violations until it is migrated.

## Automatic fixes

The runner edits only project folders named `cli-*` directly inside this workspace’s `projects/` folder. It applies fixes before running the checks.

- Create missing `src/` and `src/img/` folders.
- Create a missing `.gitignore` and add `/dist/` when the folder is not already ignored.
- In simple two-section contracts, put `metadata:` first and `options:` last, order the single-line metadata fields and leave one blank line between sections. Write the result only if the parsed values are unchanged.

These repairs cover eight rules. The remaining rules only report violations. The runner leaves unexpected files, permissions and project-specific content alone. Each run returns three lists under `result`.

- `fixed` lists original findings that passed after repair.
- `violations` lists unresolved findings, one per location.
- `errors` lists checks or repairs that could not run.

Each entry includes `rule`, `priority`, `path`, `line`, `message`, `suggestion` and `fixed`. Paths are project-relative. Lines start at 1 and are null when unavailable. Fixed entries refer to the original location. Runner errors without a specific rule have a null rule and priority. The passed count excludes repaired rules. One rule can report several findings.

## Run from source

From the workspace root, install the dependencies once with Python 3.9+ and Node.js 26.

```sh
python3 -m pip install --target vendor/cli-projects -r projects/cli-enforce-cli-project/src/helpers/requirements.txt
npm ci --ignore-scripts
```

From the enforcer project folder, pass the path to a CLI project directly inside `workspace/projects/`.

```sh
./src/main.py --project "../cli-sneakpeek"
./src/main.py --project "../cli-enforce-cli-project"
```

Use `--help` for usage or `--describe` for the full contract. A clean check exits with 0. Violations or incomplete checks return 1. The report groups skipped rules by reason.

## Rebuild on Apple Silicon

Install the workspace Node dependencies as above. Use the official standalone Node.js 26 distribution with its license, Python 3.12 and the macOS Command Line Tools. Run these commands from the enforcer project folder.

```sh
build_env=$(mktemp -d)
python3.12 -m venv "$build_env"
source "$build_env/bin/activate"
python3 -m pip install pyinstaller==6.19.0 -r src/helpers/requirements.txt
./src/tools/build.sh
deactivate
```

The build replaces `dist/enforce-cli-project` only after verifying the signature.

## Built projects

Without `dist/`, the runner skips binary and behavior checks. When a build exists, the runner inspects the file but only launches it if `CLI_TRUSTED_BINARY` matches its absolute path. For a trusted local build, set this variable for one invocation.

```sh
CLI_TRUSTED_BINARY="$(cd ../cli-sneakpeek && pwd -P)/dist/sneakpeek" ./src/main.py --project "../cli-sneakpeek"
```

## Source

- [contract.yaml](contract.yaml) defines the command and its required argument.
- [Rules](src/rules/) each enforce one requirement.
- [Helpers](src/helpers/) provide shared code for the rules.
