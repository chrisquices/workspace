# Packages

## JS

- JavaScript and TypeScript packages live in `js/<package>/`.

### Folders

- `src/` — implementation code.
- `tests/` — package tests.
- `rules/consumer/` — rules for applications using the package.
- `rules/provider/` — rules for the package's own implementation.
- `rules/shared/` — helpers shared by rules.
- Keep all five folders, even when empty.

### Configuration

- JavaScript and TypeScript packages have `package.json` and `tsconfig.json`.
- Order JavaScript manifest keys as `name`, `private`, `type`, then `scripts`. Use `private: true` and `type: "module"`.
- TypeScript configs extend `../../../tsconfig.base.json`; order keys as `extends`, `compilerOptions`, `include`, then `exclude` when needed.
- Keep runtime-specific compiler settings in the package config, such as NodeNext for Node tools or Vue options for components.
- Use valid JSON without trailing commas.

### Scripts

- Keep applicable scripts in this order: `test`, `rules:generate`, `types:check`, `lint:check`, `lint:fix`, `quality:check`, `quality:fix`, then any other scripts.
- `test` runs the package's tests separately from quality checks.
- `rules:generate` generates LLM documentation from rule sources.
- `types:check` uses the package's `tsconfig.json`.
- Lint scripts check the applicable source and rule files; empty rule folders must not cause a failure.
- `quality:check` validates the manifest where configured, then runs lint and applicable type checks.
- `quality:fix` generates rules, runs available lint fixes or checks, then checks types where applicable.
- Register JavaScript packages in the shared npm workspaces. Run shared quality commands from `shared/`.

### Examples

- These examples belong in `js/example-package/`; replace `example-package` with the package directory name.
- Adjust test patterns and compiler settings for the package's runtime. Vue packages use `vue-tsc` and include `src/**/*.vue`.
- This example lints rule files; include implementation files when the package has provider rules for them.

**`package.json`**

```json
{
  "name": "example-package",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test tests/*.test.ts",
    "rules:generate": "node ../../../tooling/eslint/generate-llm-rules.js",
    "types:check": "tsc --noEmit -p tsconfig.json",
    "lint:check": "cd .. && eslint --config ../../tooling/eslint/packages.config.js \"example-package/rules/**/*.js\" --max-warnings 0 --no-error-on-unmatched-pattern",
    "lint:fix": "cd .. && eslint --config ../../tooling/eslint/packages.config.js \"example-package/rules/**/*.js\" --max-warnings 0 --no-error-on-unmatched-pattern --fix",
    "quality:check": "npm run lint:check && npm run types:check",
    "quality:fix": "npm run rules:generate && npm run lint:fix && npm run types:check"
  }
}
```

**`tsconfig.json`**

```json
{
  "extends": "../../../tsconfig.base.json",
  "compilerOptions": {
    "lib": ["ES2022", "DOM", "DOM.Iterable"]
  },
  "include": ["src/**/*.ts"],
  "exclude": ["src/**/tests/**"]
}
```

## PHP
