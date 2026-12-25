<h1 align="center">Workspace</h1>

<div align="center">
    <img src="./.github/profile/workspace.png" alt="Workspace" height="100">
</div>

- [Projects](projects/) — macOS command-line tools and libraries
- [Skills](skills/) — agent instructions
- [Workflows](workflows/) — documentation, indexing and publishing scripts

See [workspace.yaml](workspace.yaml) for the command list.

Run commands from the workspace root.

## Build the CLIs

On Apple silicon with macOS 26 or later, install Xcode Command Line Tools and Python 3.9+ with pip. Superlint downloads checksum-verified static libraries and bundles its analysis tools.

Each build downloads its own dependencies and writes an executable to its project's `dist/` directory. Run any build independently.

```bash
./projects/cli-sneakpeek/build.sh
./projects/cli-superlint/build.sh
```

[SneakPeek](projects/cli-sneakpeek/) creates offline file previews and targets macOS 26.0+. Run `./projects/cli-sneakpeek/dist/sneakpeek --help` for usage.

## Run Superlint

Superlint checks the workspace root, one project or one skill at a time, applies available fixes and reports remaining violations. Rebuild after adding, removing or renaming a project or skill. Redirect stdout for JSON. Only check trusted builds because Superlint runs project executables when present in `dist/`.

```bash
./projects/cli-superlint/dist/superlint --path .
./projects/cli-superlint/dist/superlint --path ./projects/cli-sneakpeek
./projects/cli-superlint/dist/superlint --path ./projects/lib-strata
./projects/cli-superlint/dist/superlint --path ./skills/load-agent-protocol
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

Publication runs one job at a time and skips superseded commits. On every push to `main`, [Publish](.github/workflows/publish.yaml) uses the `WORKSPACE_TOKEN` Actions secret to compare every project with `metadata.is_public_repo: true` in its `contract.yaml` with its public repository’s `main` branch. Matching file trees are skipped regardless of commit history or message. It refreshes the profile when its workflow, configuration or a referenced local logo changes. Manual publishing uses SSH.

- Before pushing to `origin/main`, the [pre-push hook](.githooks/pre-push) always checks the workspace root, then checks changed projects and skills in a temporary copy of the outgoing commit. It rebuilds Superlint when missing, when its build inputs change or when the target list changes. Changes to Superlint’s source, build script or contract trigger a full recheck. Untracked binaries are absent, so binary checks are skipped.
- Errors, violations or automatic fixes stop the push before publication. Run the relevant linter locally and commit the corrections.
- `python3 workflows/publish-github-profile/publish.py` generates and publishes the profile from [profile.json](workflows/publish-github-profile/profile.json).
- `python3 workflows/publish-public-repos/publish.py` publishes a single-commit snapshot from `origin/main` only when the destination branch is missing or its file tree differs. The workflow reads the contracts from that same commit. Create the public destination repository before opting in. Setting the flag to `false` stops future updates and leaves the existing repository intact.
