# Laravel New Post-Install

This guide applies after a brand new Laravel installation, when the user asks the agent to complete setup for an application under `apps/` in the workspace monorepo.

Apply the setup below to the existing application. Preserve the user’s installer choices.

Do not create or recreate the application or run the Laravel installer.

## Workspace Setup

Invoke the [using-the-workspace](../skills/using-the-workspace/SKILL.md) skill to complete the applicable setup sections for this application. Configure Laravel tooling, Vue tooling when Vue is installed, and shared packages when consumed.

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
