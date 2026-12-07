# Setting Up The Workspace

Follow the sections that apply to the project's stack and the resources being maintained.

- Every app’s `AGENTS.md` must start with: `Read and follow: ../../AGENTS.md`.
- Run app commands from the app's root directory under `apps/`; run shared commands from the directories specified below.
- Reuse existing implementations from `shared/` before adding app-local equivalents.
- Merge examples into existing configuration, preserving unrelated entries.
- Examples use npm. Preserve the app’s existing package manager and lockfile.

---

## For Apps Using Shared Packages (JS)

### Packages

#### 1. Add to `package.json` under the `dependencies` section:

Install the required shared workspace-packages. This is not optional.

```json
"workspace-packages": "file:../../shared/packages/js"
```

---

#### 2. Install dependencies

```sh
npm --prefix ../../shared install --ignore-scripts
npm install --install-links=false --ignore-scripts
npm add @lucide/vue
```

`workspace-packages` requires compatible versions of `vue`, `tailwindcss`, and `vue-sonner`, as declared in its `peerDependencies`. `@inertiajs/vue3` is an optional peer for consumers using only UI components or UI engines. Apps consuming `workspace-packages/inertia-helper` must install a compatible version of `@inertiajs/vue3`.

---

#### 3. Add to `vite.config.ts`

Apply this step only when the app uses Vite. Otherwise, configure the existing bundler to consume the shared package source.

```ts
import { fileURLToPath } from 'node:url';
```

Merge into the existing `defineConfig` options, keeping other settings:

```ts
resolve: {
    dedupe: ['vue', '@inertiajs/vue3', '@inertiajs/core'],
},
server: {
    fs: {
        allow: [
            fileURLToPath(new URL('.', import.meta.url)),
            fileURLToPath(new URL('../../shared/packages/js', import.meta.url)),
        ],
    },
},
```

Keep dedupe entries for the libraries the project uses; a Vue project without Inertia needs only `vue` here.

---

#### 4. Add to `app.css` (or whatever your main CSS file is)

When using the shared UI, replace:

```css
@import 'tailwindcss';
```

with:

```css
@import 'workspace-packages/ui/theme.css';
```

Delete everything else in the application's main CSS file, leaving only the shared theme import above.

---

#### 5. Component usage

Use package exports in components, for example:

```ts
import { Button } from 'workspace-packages/ui/button';
```

Exports and dependencies are managed in `shared/packages/js/package.json`.

Use `workspace-packages/inertia-helper` only in Inertia apps; follow [Using Inertia Helper](packages/using-inertia-helper.md).

No TypeScript aliases are needed with bundler module resolution.

## Maintaining Shared Packages and Tooling

For all UI engine work, follow the [UI engine configuration requirements](../../../packages/README.md#ui-engines). Canvas supplies the reference structure for every engine.

Use the Node and npm versions declared under `devEngines` in `shared/package.json`. npm checks these versions before installation and script commands; CI reads the same manifest.

Run shared quality commands from `shared/`: `composer quality:check` or `composer quality:fix`. These wrappers explicitly call the configured package and tooling scripts; the shared root npm manifest has no quality scripts. Target one package with `npm run quality:fix --workspace=ui-engines` (or another workspace name). Keep package-specific scripts in the package's own `package.json`; do not add a root script per package.

Workspaces include the public `workspace-packages` export manifest, individual JavaScript packages, and ESLint tooling. JavaScript dependencies remain declared in `packages/js/package.json`, while installation and the npm lockfile are managed from `shared/`. New JavaScript packages under `packages/js/` must have their own manifest and applicable scripts. Shared PHP development dependencies, the Composer lockfile, and `vendor/` belong to `packages/php/`; run `composer install --no-scripts` there once for all PHP packages. Individual PHP packages retain their runtime requirements, autoload declarations, and scripts.

Keep consumer rules out of provider checks. Use each package's existing type checks and provider lint rules. ESLint tooling runs recommended JavaScript correctness checks. Rule implementations inside packages receive syntax checks. Tests have separate scripts and are never included in these quality aggregates.

Register new JS/PHP packages and tooling targets in `shared/composer.json` for each script they provide: `quality:check`, `quality:fix`, and `test`. npm workspace registration alone does not include a target in these wrappers. Run all registered tests with `composer test` from `shared/`. Individual npm scripts must not invoke the shared Composer aggregate, which would cause recursion. The application setup instructions below retain separate app-level aggregates.

PHP packages use `shared/tooling/phpstan/phpstan.neon` and supply their own analysis paths. Laravel applications use `shared/tooling/phpstan/laravel.neon`, which includes the base configuration. Both discover rules from their respective folders.

`packages/php/composer.json` declares Pest (`pestphp/pest`) and PHPStan (`phpstan/phpstan`) as shared development dependencies. Follow [Packages](../../../packages/README.md#php) for installation and package scripts. Run `composer test` from the individual PHP package directory; JavaScript packages use `npm test`.

## For Laravel

### Tooling

#### 1. Install tooling dependencies

```sh
composer config allow-plugins.pestphp/pest-plugin true
composer require --dev deptrac/deptrac phpstan/phpstan larastan/larastan laravel/pint friendsofphp/php-cs-fixer rector/rector nesbot/carbon pestphp/pest pestphp/pest-plugin-laravel --no-scripts
```

---

#### 2. Add to `composer.json` under the `scripts` section:

```json
"test": "pest",
"architecture:check": "deptrac analyse --config-file=../../shared/tooling/deptrac/deptrac.php",
"lint:check": [
    "pint --test --config=../../shared/tooling/pint/pint.json",
    "php-cs-fixer fix --config=../../shared/tooling/php-cs-fixer/php-cs-fixer.php --dry-run --diff"
],
"lint:fix": [
    "pint --config=../../shared/tooling/pint/pint.json",
    "php-cs-fixer fix --config=../../shared/tooling/php-cs-fixer/php-cs-fixer.php"
],
"types:check": "phpstan analyse --configuration=../../shared/tooling/phpstan/laravel.neon",
"refactor:check": "rector process --dry-run --config=../../shared/tooling/rector/rector.php",
"refactor:fix": "rector process --config=../../shared/tooling/rector/rector.php",

"quality:check": [
    "@lint:check",
    "@types:check",
    "@refactor:check",
    "@architecture:check"
],
"quality:fix": [
    "@refactor:fix",
    "@lint:fix",
    "@types:check",
    "@architecture:check"
]
```

Include the app’s other configured PHP tools in both aggregates. Keep Composer scripts limited to Composer-managed tools.

`quality:check` runs each tool in check mode. `quality:fix` runs each tool once, using fix mode when available and check mode otherwise. Do not append `@quality:check` or repeat a fixer in check mode.

---

#### 3. Usage

Note: `tool` is a placeholder for the relevant script prefix, such as `lint`, `refactor`, or `quality`.

- `tool:check` will run the tooling in read-only mode.
- `tool:fix` will attempt to auto-fix violations.

To run Deptrac:

```sh
composer architecture:check
```

To run Pint and PHP-CS-Fixer:

```sh
composer lint:check
composer lint:fix
```

To run PHPStan:

```sh
composer types:check
```

To run Rector:

```sh
composer refactor:check
composer refactor:fix
```

To run the quality tools:

```sh
composer quality:check
composer quality:fix
```

Run Pest separately with `composer test` or the application's existing test command.

## For Vue

### Tooling

#### 1. Install tooling dependencies

```sh
npm install --save-dev eslint @stylistic/eslint-plugin @vue/eslint-config-typescript eslint-import-resolver-typescript eslint-plugin-import-x eslint-plugin-vue typescript typescript-eslint vue-tsc
```

---

#### 2. Add to `package.json` under the `scripts` section:

```json
"lint:check": "eslint --config ../../shared/tooling/eslint/eslint.config.js .",
"lint:fix": "node ../../shared/tooling/eslint/run-eslint.js --folder .",
"types:check": "vue-tsc --noEmit",

"quality:check": "npm run lint:check && npm run types:check",
"quality:fix": "npm run lint:fix && npm run types:check"
```

Include the app’s other configured JavaScript/TypeScript tools in both aggregates, except Vite Plus `vp check` and `vp check --fix`: remove those commands and any scripts used solely to run them. Keep Vite Plus build and development scripts. Do not invoke Composer, development servers, or watchers.

The shared ESLint runner applies fixes in priority order. The `--folder .` argument scopes it to the application root.

`quality:check` runs each tool in check mode. `quality:fix` runs each tool once, using fix mode when available and check mode otherwise. Do not append `quality:check` or repeat a fixer in check mode.

---

#### 3. Usage

Note: `tool` is a placeholder for the relevant script prefix, such as `lint`, `refactor`, or `quality`.

- `tool:check` will run the tooling in read-only mode.
- `tool:fix` will attempt to auto-fix violations.

To run ESLint:

```sh
npm run lint:check
npm run lint:fix
```

To run Vue TypeScript checking:

```sh
npm run types:check
```

To run all of the above:

```sh
npm run quality:check
npm run quality:fix
```
