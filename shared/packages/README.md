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

### Scripts

- Keep applicable scripts in this order: `test`, `rules:generate`, `types:check`, `lint:check`, `lint:fix`, `quality:check`, `quality:fix`, then any other scripts.
- Run tests separately from quality checks.
- `rules:generate` generates LLM documentation from rule sources.
- Lint scripts check the applicable source and rule files; empty rule folders must not cause a failure.
- Register JavaScript packages in the shared npm workspaces. Run shared quality commands from `shared/`.

### Examples

- Adjust test patterns and compiler settings for the package's runtime. Vue packages use `vue-tsc` and include `src/**/*.vue`.
- General JS rules apply to TypeScript files and Vue script blocks; package provider rules apply within their configured scope.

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
    "lint:check": "cd .. && eslint --config ../../tooling/eslint/packages.config.js example-package/src \"example-package/rules/**/*.js\" --max-warnings 0 --no-error-on-unmatched-pattern",
    "lint:fix": "cd .. && eslint --config ../../tooling/eslint/packages.config.js example-package/src \"example-package/rules/**/*.js\" --max-warnings 0 --no-error-on-unmatched-pattern --fix",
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

## UI Engines

Canvas defines the configuration standard for every UI engine. Apply the following requirements to all engine work. Existing implementations do not create exceptions to this standard. Passing lint alone does not establish compliance.

### Files and entry point

- Every engine has an `index.ts` entry point, a separate `types.ts`, and a `tests/` folder, even when empty.
- Declare types in `types.ts`, not `index.ts`.
- Every engine accepts one options object containing `element` followed by `config`.
- Keep engines framework-independent and application-specific workflows outside them.

### Configuration groups and events

- Group related settings by responsibility, such as Canvas's `viewport`, `tools`, `history`, and `limits`. Keep simple independent settings at the top level; do not introduce groups with no meaningful purpose.
- Place notification and interaction callbacks under `config.events`, including `onChange` and `onError`. Do not expose flat aliases for these callbacks. Data providers and other callable inputs remain with the feature they configure.
- Keep `events` last in configuration examples and consumer option objects, following the settings groups.
- Use an `enabled` property inside a feature group rather than a flat feature-prefixed boolean. A disabled parent gates its nested behavior while preserving child settings and owned data, so re-enabling it restores those settings.
- Separate document or content data from behavior and presentation settings. Canvas's `document` and `shapes` settings illustrate this distinction; engines without documents do not need a document group.

### Defaults and reactive updates

- Resolve omitted optional settings from documented defaults at initialization. Required inputs remain required.
- Expose changes through the engine's reactive `config`. Nested settings-object assignments merge partial values into current settings, preserving omitted siblings. Assigning an empty settings object does not reset it.
- Accept nested partial settings in input and assignment types, while reads expose resolved settings. Preserve valid optional values in those read types.
- Omitted values and explicit `undefined` for required settings retain their current values during settings updates. Explicit `undefined` or deletion clears an optional setting, including an event callback. Reject deletion of required settings.
- Own supplied mutable settings rather than relying on callers to mutate the original input. Retained nested config views must continue reading current values after updates.
- Define separate replacement and validation semantics for document data, collections, or resource handles; the settings-object merge contract does not imply merging those values. Canvas replaces whole documents and defers document writes during active interactions or transactions.
- Reuse the shared reactive-configuration helpers, but implement the engine's merge and validation contract explicitly. Using the shared proxy alone does not provide Canvas's partial-settings merge behavior.

For example, with an existing Canvas instance:

```ts
canvas.config.viewport = {zoom: {max: 8}};
canvas.config.viewport.camera = {x: 100};
canvas.config.events = {onChange: handleCanvasChange};
canvas.config.events.onChange = undefined;
```

The first two writes preserve other viewport and camera settings. Updating one event callback preserves the others; the last write clears only that callback.

### Validation and ownership

- Reject unknown configuration keys both at the top level and within settings groups. Removed flat keys have no compatibility aliases.
- Validate configuration shapes, values, and cross-setting constraints before applying updates. Invalid settings must leave the applied configuration unchanged.
- Reject malformed values rather than silently coercing them. Any intentional clamping or fallback must be part of the documented contract, as with Canvas's zoom limits and unavailable tools.
- Return defensive snapshots of engine-owned settings and state. Preserve resource identities only where the API explicitly requires them.

### Events and state

- Expose complete operational state through `getState()`, subscriptions, and `events.onChange`.
- Include `state.config` containing resolved settings, excluding `events` and document/content payloads. Expose operational state and content separately; document serialization and settings persistence are separate responsibilities.
- Event callbacks can be replaced or cleared reactively and must remain exception-isolated through the shared callback helpers.
- Report runtime errors through the shared reporter and `events.onError`; do not retain error payloads in state. Persistent failure conditions may still be state fields.
- Suppress unchanged-state notifications. The shared notifier tracks revisions, so each engine must establish meaningful state-change detection itself.
- Preserve the existing lifecycle requirements: track owned resources and listeners, make destruction idempotent, and prevent late asynchronous work or configuration writes from reviving a destroyed engine.

See the [Canvas engine documentation](js/ui-engines/src/canvas/README.md) for the implemented reference and its domain-specific behavior. Its drawing tools, geometry, and document features are not requirements for unrelated engines.

The generated provider and consumer `MORE_RULES.md` files describe their rule sources. Read them alongside this standard; their abbreviated examples illustrate individual rules, not complete engine schemas. Keep generated files synchronized through their source workflow rather than editing them directly.

## PHP

- PHP packages live in `php/<package>/` and declare runtime requirements, autoloading, and scripts in `composer.json`.
- Shared development dependencies live in `php/composer.json`: Pest (`pestphp/pest`) for tests and PHPStan (`phpstan/phpstan`) for static analysis. Keep the Composer lockfile and `vendor/` in `php/`, not in individual packages.
- Restore dependencies once from `shared/packages/php/`:

```sh
composer install --no-scripts
```

- Keep tests in each package's `tests/` directory and use the shared runner and autoloader:

```json
"test": "@php ../vendor/bin/pest --test-directory=example-package/tests --bootstrap ../vendor/autoload.php tests"
```

- The shared development autoloader discovers classes in `*/src/`. Run `composer dump-autoload --no-scripts` from `php/` after adding or moving classes.
- Point `types:check` at the shared binary, autoloader, and configuration, supplying the package's source paths. Analysis level and general rules belong to the shared config:

```json
"types:check": "@php ../vendor/bin/phpstan analyse --configuration=../../../tooling/phpstan/phpstan.neon --autoload-file=../vendor/autoload.php --no-progress src"
```

- Keep tests separate from `quality:check` and `quality:fix`. Quality scripts validate the manifest and run the package's configured syntax, lint, and analysis tools; fix mode also generates rule documentation and applies fixes where a fixer is configured.
- Run package commands from that package's directory:

```sh
composer quality:check
composer quality:fix
composer test
```
