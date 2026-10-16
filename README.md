# README

## Setting up the workspace

1. Clone the repository.
2. Install dependencies

```sh
cd ~/Projects/workspace/shared
npm install --include=dev --ignore-scripts
```

## Adding new projects to the workspace

1. create your project's folder inside /workspace/apps.

```sh
cd ~/Projects/workspace/apps
mkdir my-new-project
```

2. Every project (new or otherwise) should have an AGENTS.md and its first line should be:

```md
Read and follow: ../../AGENTS.md
```

App-specific instructions follow that line. Read the [root instructions](AGENTS.md) and the [using-the-workspace skill](shared/skills/using-the-workspace/SKILL.md) for shared conventions.

## Using the workspace

For more information, see the [using-the-workspace skill](shared/skills/using-the-workspace/SKILL.md).

## Running Quality & Tests in Projects

- Packages

```sh

# JS Packages (/workspace/shared/packages/js)

cd ~/Projects/workspace/shared/packages/js/extension-reloader && npm run quality:fix && npm test
cd ~/Projects/workspace/shared/packages/js/inertia-helper && npm run quality:fix && npm test
cd ~/Projects/workspace/shared/packages/js/ui && npm run quality:fix && npm test
cd ~/Projects/workspace/shared/packages/js/ui-engines && npm run quality:fix && npm test
```
