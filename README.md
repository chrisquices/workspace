# README

## Setting up the workspace

1. Clone the repository.
2. Use the Node and npm versions declared in [`shared/package.json`](shared/package.json) under `devEngines`.
3. Install dependencies

```sh
cd ~/Projects/workspace/shared
npm install --include=dev --ignore-scripts
composer --working-dir=packages/php install --no-scripts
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

For all shared engine work, follow the [UI engine configuration requirements](shared/packages/README.md#ui-engines), based on the Canvas engine's structure.

## Running Quality & Tests

- Packages

```sh

# Apps
cd ~/Projects/workspace/apps/strata && npm run quality:fix

# All shared packages and tooling
cd ~/Projects/workspace/shared && composer quality:fix && composer test

# JS packages
cd ~/Projects/workspace/shared/packages/js/extension-reloader && npm run quality:fix && npm test
cd ~/Projects/workspace/shared/packages/js/inertia-helper && npm run quality:fix && npm test
cd ~/Projects/workspace/shared/packages/js/ui && npm run quality:fix && npm test
cd ~/Projects/workspace/shared/packages/js/ui-engines && npm run quality:fix && npm test

# PHP packages
cd ~/Projects/workspace/shared/packages/php/number-helper && composer quality:fix && composer test

# Tooling
cd ~/Projects/workspace/shared/tooling/eslint && npm run quality:fix && npm test
```


## Notes

1. Regarding Rules: Aria-anything is banned since this workspace is for personal projects, not public or commercial, the creator doesn't benefit from any accessibility features, and aria-things add an incredible amount of noise to the templates.
2. Regarding Rules: Comments in templates are "excessive" by normal standards, mainly because how the creator works is this: most elements/tags are often collapsed, so the only way to identify what this block of code can be is via comments, code regions and the like.
