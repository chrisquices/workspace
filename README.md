# Workspace

Workspace is a monorepo containing applications, browser extensions, editor integrations, and shared code and tooling.

Application code lives in `apps/`. Reusable packages, development conventions, and agent instructions live in `shared/`. Apps should reuse compatible shared implementations before adding their own.

## Repository layout

```text
workspace/
├── AGENTS.md
├── README.md
├── .gitignore
├── apps/
│   ├── escode/
│   ├── extension-template/
│   ├── strata-ide-plugin/
│   └── ...
└── shared/
    ├── docs/
    ├── skills/
    ├── tooling/
    ├── packages/
    │   ├── js/
    │   └── php/
    └── tsconfig.base.json
```

| Location | Purpose |
| --- | --- |
| [apps/](apps/) | Applications and integrations, each with its own source and applicable manifests. |
| [shared/packages/js/](shared/packages/js/) | Shared Vue components, styles, interaction engines, and Inertia helpers exported by `workspace-packages`. |
| [shared/packages/php/](shared/packages/php/) | Shared PHP packages. |
| [shared/tooling/](shared/tooling/) | Common linting, formatting, static analysis, and architecture configuration. |
| [shared/skills/](shared/skills/) | Reusable agent workflows and task-specific references. |
| [shared/docs/](shared/docs/) | Shared development guidelines and integration documentation. |
| [shared/tsconfig.base.json](shared/tsconfig.base.json) | Base TypeScript compiler options for the shared JavaScript packages. |

## Working on an app

Run installation, development, and build commands from the app's directory. Use its existing package manager, manifests, and runtime requirements.

For example, escode's frontend commands run from:

```sh
cd apps/escode
npm run dev
```

The apps use different stacks. Apply Laravel guidance to Laravel applications, Vue tooling to Vue applications, and Inertia helpers to applications using Inertia. Shared code does not require every app to adopt the same framework.

Each app's `AGENTS.md` must begin with this exact line, without exceptions:

```md
Read and follow: ../../AGENTS.md
```

App-specific instructions follow that line. Read the [root instructions](AGENTS.md) and the [using-the-workspace skill](shared/skills/using-the-workspace/SKILL.md) for shared conventions.

## Shared JavaScript packages

| Package area | Purpose |
| --- | --- |
| [ui/](shared/packages/js/ui/) | Vue components and shared theme styles. |
| [ui-engines/](shared/packages/js/ui-engines/) | Framework-independent interaction engines. |
| [inertia-helper/](shared/packages/js/inertia-helper/) | Vue/Inertia form, loading, and feedback helpers. |
| [extension-reloader/](shared/packages/js/extension-reloader/) | Development reloading support for browser extensions. |

Apps under `apps/<app>/` consume the local package through their `package.json`:

```json
{
  "dependencies": {
    "workspace-packages": "file:../../shared/packages/js"
  }
}
```

Use the package's public exports:

```ts
import { Button } from 'workspace-packages/ui/button';
import { useInertiaHelperForm } from 'workspace-packages/inertia-helper';
```

The shared theme is available as:

```css
@import 'workspace-packages/ui/theme.css';
```

The package exports source directly, which the consuming app compiles. Its dependencies and peer requirements are declared in [shared/packages/js/package.json](shared/packages/js/package.json).

For Vite apps, allow access to `../../shared/packages/js` and deduplicate the framework libraries used by the app, such as Vue and Inertia. Keep package links, lockfiles, and build configuration consistent when moving or renaming packages.

## Shared tooling

| Tool | Purpose |
| --- | --- |
| [ESLint](shared/tooling/eslint/) | Vue/TypeScript rules for scripts, templates, components, and Inertia Helper. |
| [PHPStan](shared/tooling/phpstan/) | Laravel static analysis with rules grouped by application responsibility. |
| [Deptrac](shared/tooling/deptrac/) | Allowed dependencies between application layers. |
| [Pint](shared/tooling/pint/) | Shared PHP formatting configuration. |
| [PHP-CS-Fixer](shared/tooling/php-cs-fixer/) | Additional formatting for comment spacing and query chains. |
| [Rector](shared/tooling/rector/) | Shared configuration with no transformations currently enabled. |

Run shared tools from the consuming app, where their dependencies are installed. App scripts reference configurations under `../../shared/tooling/`, for example:

```text
eslint . --config=../../shared/tooling/eslint/eslint.config.js
phpstan analyse --configuration=../../shared/tooling/phpstan/phpstan.neon
```

Shared ESLint rules live under `rules/js/`, `rules/vue/`, and `rules/html/`. Consumer rules live under `shared/packages/js/ui/rules/consumer/` and `shared/packages/js/inertia-helper/rules/consumer/`. Provider rules live under `shared/packages/js/ui-engines/rules/provider/`. Rule IDs use `no-` for prohibitions and `require-` for requirements; component definition files use their family names.

### Shared quality commands

Run from `shared/`:

```sh
composer quality:check
composer quality:fix

# One JavaScript package only:
npm run quality:fix --workspace=ui-engines
```

Composer is the shared quality entry point. It runs PHP checks and invokes each JavaScript workspace's quality script through `npm run quality:check --workspaces --if-present` or its fix equivalent, including ESLint tooling. The shared root npm manifest has no quality scripts. The existing `workspace-packages` manifest remains the public export and dependency entry point; package-specific scripts live in each package's manifest. Install shared dependencies with `npm --prefix shared install --ignore-scripts` from the workspace root. The npm lockfile lives in `shared/package-lock.json`.

Each package’s `quality:fix` starts with `rules:generate`, overwriting `rules/consumer/README.md` and `rules/provider/README.md` from its `llm-*.js` exports. Empty rule sets overwrite old content too. Edit the source rule files, not generated READMEs.

UI, Inertia Helper, and Extension Reloader source currently receive type checks. UI Engines additionally runs its provider lint rules. Rule implementations and ESLint tooling receive JavaScript syntax checks; consumer rules are not applied to library source or tooling. Fix commands use autofix where configured and check-only tools otherwise.

Composer checks shared PHP tooling syntax and dispatches the PHP packages' own quality scripts before running the JavaScript workspaces. No shell dispatcher is used. Tests are opt-in, for example `npm test --workspace=ui-engines`; quality commands do not execute them.

### Intentional ARIA policy

The ban on authored `aria-*` attributes is an explicit repository-owner decision. Preserve [no-aria-attributes.js](shared/tooling/eslint/rules/html/no-aria-attributes.js), its default enforcement, and its autofix behavior.

- Do not add `aria-*` attributes to native elements or Vue components.
- Do not recommend removing, weakening, or adding exceptions to this rule during unrelated work.
- Do not report this deliberate policy as an accidental defect or unfinished cleanup.
- Revisit it only when the user explicitly asks to change or discuss the policy.

## Editor integration

The editor integrations live in [apps/strata-ide-plugin/](apps/strata-ide-plugin/). See the [JetBrains instructions](apps/strata-ide-plugin/jetbrains/README.md) for its features, build, and installation. The VS Code directory is reserved for a future integration.

## Shared instructions and documentation

- [Agent protocol](shared/skills/load-agent-protocol/SKILL.md)
- [Using the workspace](shared/skills/using-the-workspace/SKILL.md)
- [Laravel best practices](shared/skills/laravel-best-practices/SKILL.md)
- [Resolve pending items](shared/skills/resolve-pending-items/SKILL.md)
- [Laravel Boost guidelines](shared/docs/laravel-boost-guidelines.md)
- [Laravel post-install guide](shared/docs/laravel-new-post-install.md)
- [Editor integration conventions](shared/docs/strata-ide-integration.md)

The root [.gitignore](.gitignore) covers dependencies, generated output, local environment files, runtime files, and editor artifacts across the monorepo. App-level ignore files provide additional rules.




#
#
#
#
#
#
#
#
#
#
#
#
#
#
#
#
#
#
#
#
#
#
#

## Setting up the workspace

1. Clone the repository.
2. Install dependencies

Run this from inside the /workspace/shared folder.

```sh
npm install ---include=dev --ignore-scripts
```

## Running Quality Tools

This does this and that, runs this and that, and does this and that.

Run this from inside the /workspace/shared folder.

```sh
composer quality:fix
```