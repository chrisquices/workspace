# Workspace

- [Projects](projects/) — standalone macOS command-line tools
- [Skills](skills/) — agent instructions
- [Workflows](workflows/) — documentation, indexing and publishing scripts

See [workspace.yaml](workspace.yaml) for the command list.

Run commands from the workspace root.

## Build the CLIs

On Apple silicon macOS, install Xcode Command Line Tools, Homebrew and Python 3.9+ with pip. Install the native dependencies for all three builds with

```bash
brew install llvm@21 libyaml pcre2 zstd libarchive meson ninja pkgconf cmake
```

The CLI project linter requires exact Homebrew versions. Check its [build script](projects/cli-lint-cli-project/build.sh) if the installed versions differ.

Each build downloads its own dependencies and writes an executable to its project's `dist/` directory. Run any build independently.

```bash
./projects/cli-sneakpeek/build.sh
./projects/cli-lint-cli-project/build.sh
./projects/cli-lint-workspace/build.sh
```

[SneakPeek](projects/cli-sneakpeek/) creates offline file previews and targets macOS 26.0+. Run `./projects/cli-sneakpeek/dist/sneakpeek --help` for usage.

## Run the linters

Both linters apply available fixes automatically and report remaining violations. **Use only trusted project builds.** The CLI project linter runs the selected project's executable when present in `dist/`.

```bash
./projects/cli-lint-cli-project/dist/lint-cli-project --project "$PWD/projects/cli-sneakpeek"
./projects/cli-lint-workspace/dist/lint-workspace --workspace "$PWD"
```

## Refresh project READMEs and the workspace index

Install PyYAML once. Edit each project’s `contract.yaml` to change its generated README. Refresh the index after changing a contract, skill (`SKILL.md`) or workflow declaration (`metadata.yaml`).

```bash
python3 -m pip install --target vendor/pyyaml PyYAML==6.0.3
python3 workflows/generate-project-readmes/generate.py
python3 workflows/generate-workspace-index/generate.py
```

To enable the [pre-commit hook](.githooks/pre-commit), run `git config core.hooksPath .githooks`. It regenerates and stages project READMEs and `workspace.yaml` from staged declarations and stops the commit if generation fails.

## Publish to GitHub

On every push to `main`, [Publish](.github/workflows/publish.yaml) uses the `WORKSPACE_TOKEN` Actions secret to compare every project in `public-repos.json` with its public repository’s `main` branch. Matching file trees are skipped regardless of commit history or message. It refreshes the profile when its workflow, configuration or a referenced local logo changes. Manual publishing uses SSH.

- Before pushing to `origin/main`, the [pre-push hook](.githooks/pre-push) runs the two locally built linters on a temporary copy of the outgoing commit. It checks the whole workspace and changed CLI projects. Untracked binaries are absent, so binary checks are skipped.
- Errors, violations or automatic fixes stop the push before publication. Run the relevant linter locally and commit the corrections.
- `python3 workflows/publish-github-profile/publish.py` generates and publishes the profile from [profile.json](workflows/publish-github-profile/profile.json).
- `python3 workflows/publish-public-repos/publish.py` publishes a single-commit snapshot from `origin/main` only when the destination branch is missing or its file tree differs. Review [public-repos.json](workflows/publish-public-repos/public-repos.json) first.
