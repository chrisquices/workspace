# Laravel New Post-Install

This guide applies after a brand new Laravel installation, when the user asks the agent to complete setup for an application under `apps/` in the workspace monorepo.

Apply the setup below to the existing application. Preserve the user’s installer choices.

Do not create or recreate the application or run the Laravel installer.

namespace Database\Seeders;
```

## Workspace Setup

Invoke the [using-the-workspace](../skills/using-the-workspace/SKILL.md) skill and follow this reference specifically [setting-up-the-workspace](../skills/using-the-workspace/references/setting-up-the-workspace.md)

## Vite SSR with Shared UI Packages

When the application imports Vue components from `workspace-packages`, configure `vite.config.ts` so SSR uses the application's Vue and Reka UI instances:

```ts
resolve: {
    dedupe: ['vue', '@inertiajs/vue3', '@inertiajs/core', 'reka-ui'],
},

ssr: {
    noExternal: ['workspace-packages'],
},
```

Restart the Vite development server after changing this configuration.

## Laravel Boost

If Laravel Boost is not already installed, install it in the application:

```sh
composer require --dev laravel/boost
```

Keep MCP configuration and skills application-local.

Then run:

```sh
php artisan boost:install
```

After installation, delete the application-local file containing only generated Boost guidelines. If Boost added a `<laravel-boost-guidelines>` block to a file containing other instructions, remove only that block. Preserve all other documentation, skills, MCP configuration, and agent instructions.

Set `"guidelines": false` in the application's `boost.json`, preserving all other settings, so `boost:update` does not recreate the generated guidelines. For subsequent installations, use `php artisan boost:install --mcp --skills`.

Make this the first line of the application's `AGENTS.md`, preserving app-specific instructions below it:

```md
Read and follow: ../../AGENTS.md
```

For other selected agents, reference the same workspace root instructions from their application-local instruction files, adjusting relative paths as needed. The root instructions load the shared [Laravel Boost guidelines](laravel-boost-guidelines.md); read and apply them during setup as well.

The shared Laravel Boost guidelines are permanently frozen. Never modify, regenerate, or replace them, or merge generated Boost guidelines into them. Always use the shared guidelines instead of generated application guidelines.

## Final Quality Fix

After completing setup, run `composer quality:fix` once from the application root and manually fix all remaining violations.
