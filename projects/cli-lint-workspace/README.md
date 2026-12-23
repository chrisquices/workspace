# Lint Workspace

Check workspace Markdown and skill structure. The linter applies available formatting fixes automatically and reports remaining violations.

From the workspace root, run

```bash
./projects/cli-lint-workspace/build.sh
./projects/cli-lint-workspace/dist/lint-workspace --workspace "/path/to/workspace"
```

Use `--help` for usage or `--describe` for the JSON contract. A clean check exits with 0. Remaining violations return 1.
