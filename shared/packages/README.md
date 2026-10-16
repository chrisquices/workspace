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

- An engine should have a tests folder, regardless of whether they have tests or not.
- An engine should have a main ts file that's the entry point for the engine. it should be named `index.ts`
- Types must go into a `types.ts` file, never inside the `index.ts`.
- Every engine accepts one options object with the keys `element` and `config`. Apply this shape when migrating each engine.
- 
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
