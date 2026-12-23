# Enforce CLI Project

Check one CLI project, apply available fixes automatically and report the changes and remaining violations as JSON.

## Standalone executable

Run the Apple Silicon macOS executable from this folder.

```sh
./dist/enforce-cli-project --project "../cli-sneakpeek"
```

Only the executable needs to travel. The native binary includes the rules, contract, schema, Clang parser and JSONata library. It uses macOS JavaScriptCore for contract expressions and Security for signature checks. It runs without Python, Node.js or runtime extraction. The local build is ad hoc signed.

## Source languages

Use `src/main.mm` for the entry point, `.cpp` for ordinary C++ code, `.mm` for Objective-C++ implementations, `.hpp` for C++ headers and `.metal` for shaders. Keep Apple framework imports in Objective-C++ implementations.

The bundled Clang parser inspects syntax in each file. It checks direct Apple framework includes in C++ implementations against the frameworks installed on this Mac. It does not compile the project or require an SDK. Missing headers and conditional code can affect detection.

Build scripts under `src/tools/`, bundled assets under `src/img/`, `src/models/` and `src/runtimes/`, and JSON, YAML, Markdown and text files are outside the application language checks.

## Automatic fixes

The runner edits only project folders named `cli-*` directly inside this workspace’s `projects/` folder. It applies fixes before running the checks.

- Create missing `src/` and `src/img/` folders.
- Create a missing `.gitignore` and add `/dist/` when the folder is not already ignored.
- In simple two-section contracts, put `metadata:` first and `options:` last, order the single-line metadata fields and leave one blank line between sections. Write the result only if the parsed values are unchanged.
- Convert folded YAML blocks to literal blocks only when the complete parsed contract stays identical. If any block would change a value, leave all folded blocks for manual review.

These repairs cover nine rules. The remaining rules only report violations. The runner leaves unexpected files, permissions and project-specific content alone. Each run returns three lists under `result`.

- `fixed` lists original findings that passed after repair.
- `violations` lists unresolved findings, one per location.
- `errors` lists checks or repairs that could not run.

Each entry includes `rule`, `priority`, `path`, `line`, `message`, `suggestion` and `fixed`. Paths are project-relative. Lines start at 1 and are null when unavailable. Fixed entries refer to the original location. Runner errors without a specific rule have a null rule and priority. The passed count excludes repaired rules. One rule can report several findings.

Use `--help` for usage or `--describe` for the full contract. A clean check exits with 0. Violations or incomplete checks return 1. Invalid options return 2 and unreadable input returns 3.

## Rebuild on Apple Silicon

Install the macOS Command Line Tools and Homebrew dependencies. The build uses LLVM 21 and the workspace copy of JSONata. From the workspace root run

```sh
brew install llvm@21 nlohmann-json libyaml pcre2 zstd
npm ci --ignore-scripts
cd projects/cli-enforce-cli-project
./src/tools/build.sh
```

The build generates the rule registry from filenames and first-line `@description` comments. It replaces `dist/enforce-cli-project` only after verifying the signature.

## Built projects

Without `dist/`, the runner skips binary and behavior checks. When a build exists, the runner inspects the file but only launches it if `CLI_TRUSTED_BINARY` matches its absolute path. For a trusted local build, set this variable for one invocation.

```sh
CLI_TRUSTED_BINARY="$(cd ../cli-sneakpeek && pwd -P)/dist/sneakpeek" ./dist/enforce-cli-project --project "../cli-sneakpeek"
```

## Source

- [contract.yaml](contract.yaml) defines the command and its required argument.
- [Rules](src/rules/) each enforce one requirement.
- [Helpers](src/helpers/) provide shared code for the rules.
