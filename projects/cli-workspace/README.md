# Workspace

From the workspace root, build with `./projects/cli-workspace/build.sh`.
Requires Clang, Homebrew libyaml and the workspace's nlohmann JSON headers.

Run `./workspace` to list items and refresh the generated `workspace.yaml`.
Use `./workspace <group> <item>` to see commands. Append a command and its arguments to run it.

CLI projects declare build, run and custom commands in `contract.yaml`.
Each entry has a description and a command pointing to an executable relative to the project root.
Arguments are forwarded unchanged from the workspace root.

Items without a contract use `metadata.yaml` with a description and optional commands.
Each command has a description and an argv list relative to the workspace root.
